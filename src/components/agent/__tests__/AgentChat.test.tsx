import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AGENT_EXAMPLES, AGENT_GREETING, AUTO_OPENED_KEY, AgentChat } from '../AgentChat'
import { AgentError, type AgentChange, type AgentChatResponse } from '@/lib/api/agent'
import { ApiError } from '@/lib/api/client'

const mockUseAuth = jest.fn()
jest.mock('@/lib/auth', () => ({
  useAuth: () => mockUseAuth(),
}))

const mockPathname = jest.fn()
jest.mock('next/navigation', () => ({
  usePathname: () => mockPathname(),
}))

const mockParticipants = jest.fn()
jest.mock('@/lib/hooks/useAttendance', () => ({
  useTodayParticipants: (enabled: boolean) => ({ data: enabled ? mockParticipants() : undefined }),
}))

const mockAdd = jest.fn()
const mockUpdate = jest.fn()
const mockRemove = jest.fn()
const mockDisableAlert = jest.fn()
const mockRefresh = jest.fn()
jest.mock('@/lib/hooks/useWatchlist', () => ({
  useWatchlist: () => ({
    add: mockAdd,
    update: mockUpdate,
    remove: mockRemove,
    disableAlert: mockDisableAlert,
    refresh: mockRefresh,
  }),
}))

const mockChat = jest.fn()
jest.mock('@/lib/api/agent', () => ({
  ...jest.requireActual('@/lib/api/agent'),
  agentApi: { chat: (...args: unknown[]) => mockChat(...args) },
}))

function response(overrides: Partial<AgentChatResponse> = {}): AgentChatResponse {
  return {
    reply: '레이크사이드CC 1억 원 이하 알림을 제안드립니다.',
    proposal: {
      courseId: 10,
      courseName: '레이크사이드CC',
      targetPrice: 100_000_000,
      currentPrice: 120_000_000,
      watchlistId: null,
      subscriber: false,
    },
    remaining: 29,
    ...overrides,
  }
}

function changeResponse(overrides: Partial<AgentChange> = {}): AgentChatResponse {
  return response({
    reply: '화면의 버튼을 눌러 주세요.',
    proposal: null,
    change: {
      kind: 'DISABLE_ALERT',
      watchlistId: 55,
      courseId: 10,
      courseName: '레이크사이드CC',
      targetPrice: 950_000_000,
      alertEnabled: true,
      ...overrides,
    },
  })
}

function openChat() {
  fireEvent.click(screen.getByRole('button', { name: '가격 알림 도우미 열기' }))
}

async function say(text: string) {
  fireEvent.change(screen.getByRole('textbox', { name: '메시지' }), { target: { value: text } })
  fireEvent.click(screen.getByRole('button', { name: '보내기' }))
  await waitFor(() => expect(screen.queryByText('답변을 준비하고 있습니다…')).not.toBeInTheDocument())
}

class FakeRecognition {
  static last: FakeRecognition | null = null
  lang = ''
  interimResults = true
  continuous = true
  maxAlternatives = 0
  onresult: ((event: { results: { transcript: string }[][] }) => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  start = jest.fn()
  stop = jest.fn(() => this.onend?.())
  abort = jest.fn()

  constructor() {
    FakeRecognition.last = this
  }
}

const mockScrollIntoView = jest.fn()

beforeEach(() => {
  jest.clearAllMocks()
  Element.prototype.scrollIntoView = mockScrollIntoView
  sessionStorage.clear()
  mockUseAuth.mockReturnValue({ isAuthenticated: true, isLoading: false })
  mockPathname.mockReturnValue('/ranking')
  mockParticipants.mockReturnValue({ count: 0, inPeriod: false })
})

afterEach(() => {
  delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
})

describe('AgentChat', () => {
  it('로그인하지 않으면 채팅 버튼을 보여 주지 않는다', () => {
    mockUseAuth.mockReturnValue({ isAuthenticated: false, isLoading: false })

    render(<AgentChat />)

    expect(screen.queryByRole('button', { name: '가격 알림 도우미 열기' })).not.toBeInTheDocument()
  })

  it('질문을 보내면 답변과 알림 등록 확인 카드를 보여 준다', async () => {
    mockChat.mockResolvedValue(response())
    render(<AgentChat />)
    openChat()

    expect(screen.getByText(AGENT_GREETING)).toBeInTheDocument()
    await say('레이크사이드 1억 아래면 알려줘')

    expect(mockChat).toHaveBeenCalledWith([{ role: 'user', content: '레이크사이드 1억 아래면 알려줘' }])
    expect(screen.getByText('레이크사이드CC 1억 원 이하 알림을 제안드립니다.')).toBeInTheDocument()
    expect(screen.getByText('목표가 1억 이하일 때 알림')).toBeInTheDocument()
    expect(screen.getByText('현재가 1억 2,000만원')).toBeInTheDocument()
    expect(screen.getByText('메일 알림은 구독 회원에게 발송됩니다')).toBeInTheDocument()
    expect(screen.getByText('오늘 남은 횟수 29회')).toBeInTheDocument()
  })

  it('다음 질문에는 앞선 대화를 함께 보내고 안내 문구는 빼고 보낸다', async () => {
    mockChat
      .mockResolvedValueOnce(response({ reply: '어느 골프장인가요?', proposal: null }))
      .mockResolvedValueOnce(response())
    render(<AgentChat />)
    openChat()

    await say('1억 아래면 알려줘')
    await say('레이크사이드')

    expect(mockChat).toHaveBeenLastCalledWith([
      { role: 'user', content: '1억 아래면 알려줘' },
      { role: 'assistant', content: '어느 골프장인가요?' },
      { role: 'user', content: '레이크사이드' },
    ])
  })

  it('알림 등록을 누르면 관심 종목에 목표가와 알림을 켜서 저장한다', async () => {
    mockChat.mockResolvedValue(response())
    mockAdd.mockResolvedValue({})
    render(<AgentChat />)
    openChat()
    await say('레이크사이드 1억 아래면 알려줘')

    fireEvent.click(screen.getByRole('button', { name: '알림 등록' }))

    expect(await screen.findByText(/등록했습니다/)).toBeInTheDocument()
    expect(mockAdd).toHaveBeenCalledWith({ courseId: 10, targetPrice: 100_000_000, alertYn: true })
    expect(screen.getByRole('link', { name: '관심 종목 보기' })).toHaveAttribute('href', '/watchlist')
  })

  it('이미 관심 종목이면 목표가를 수정한다', async () => {
    const base = response()
    mockChat.mockResolvedValue(response({ proposal: { ...base.proposal!, watchlistId: 55, subscriber: true } }))
    mockUpdate.mockResolvedValue({})
    render(<AgentChat />)
    openChat()
    await say('레이크사이드 1억으로 바꿔줘')

    expect(screen.queryByText('메일 알림은 구독 회원에게 발송됩니다')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '목표가 변경' }))

    await waitFor(() => expect(mockUpdate).toHaveBeenCalledWith(55, { targetPrice: 100_000_000, alertYn: true }))
    expect(mockAdd).not.toHaveBeenCalled()
  })

  it('무료 회원 관심 종목 한도를 넘으면 안내한다', async () => {
    mockChat.mockResolvedValue(response())
    mockAdd.mockRejectedValue(new ApiError(403, 'WATCHLIST_LIMIT_EXCEEDED', '비구독자 찜 한도를 초과했습니다.'))
    render(<AgentChat />)
    openChat()
    await say('레이크사이드 1억 아래면 알려줘')

    fireEvent.click(screen.getByRole('button', { name: '알림 등록' }))

    expect(await screen.findByText(/5개까지 등록할 수 있습니다/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '알림 등록' })).toBeEnabled()
  })

  describe('알림 끄기와 삭제 카드', () => {
    async function showCard(overrides: Partial<AgentChange> = {}) {
      mockChat.mockResolvedValue(changeResponse(overrides))
      render(<AgentChat />)
      openChat()
      await say('레이크사이드 알림 꺼 줘')
    }

    it('알림 끄기 카드는 버튼을 눌러야 알림을 끄고 목표가가 남는다고 알린다', async () => {
      mockDisableAlert.mockResolvedValue({})
      await showCard()

      const card = screen.getByRole('group', { name: '레이크사이드CC 알림 끄기' })
      expect(card).toHaveTextContent('관심 종목과 목표가 9억 5,000만원은 그대로 남습니다')
      expect(mockDisableAlert).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('button', { name: '알림 끄기' }))

      expect(await screen.findByText(/알림을 껐습니다/)).toBeInTheDocument()
      expect(mockDisableAlert).toHaveBeenCalledWith(55)
      expect(mockRemove).not.toHaveBeenCalled()
      expect(screen.queryByRole('button', { name: '알림 끄기' })).not.toBeInTheDocument()
    })

    it('삭제 카드는 되돌릴 수 없다고 알리고 버튼을 눌러야 삭제한다', async () => {
      mockRemove.mockResolvedValue(undefined)
      await showCard({ kind: 'REMOVE_WATCHLIST', targetPrice: null, alertEnabled: false })

      const card = screen.getByRole('group', { name: '레이크사이드CC 관심 종목에서 삭제' })
      expect(card).toHaveTextContent('삭제하면 되돌릴 수 없습니다. 목표가와 받은 알림 기록도 함께 삭제됩니다.')
      expect(card).toHaveTextContent('목표가 없음, 알림 꺼짐')
      expect(mockRemove).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('button', { name: '관심 종목에서 삭제' }))

      expect(await screen.findByText(/관심 종목에서 삭제했습니다/)).toBeInTheDocument()
      expect(mockRemove).toHaveBeenCalledWith(55)
      expect(mockDisableAlert).not.toHaveBeenCalled()
      expect(screen.getByRole('link', { name: '관심 종목 보기' })).toHaveAttribute('href', '/watchlist')
    })

    it('이름이 같은 종목을 구분하도록 등급을 함께 보여 준다', async () => {
      await showCard({ kind: 'REMOVE_WATCHLIST', courseName: '코리아', membershipType: 'SHAREHOLDER' })

      expect(screen.getByRole('group', { name: '코리아 주주 관심 종목에서 삭제' })).toHaveTextContent('코리아 주주')
    })

    it('연달아 눌러도 한 번만 요청하고 처리하는 동안 버튼을 잠근다', async () => {
      let finish = () => {}
      mockRemove.mockImplementation(() => new Promise<void>((resolve) => { finish = resolve }))
      await showCard({ kind: 'REMOVE_WATCHLIST' })
      const button = screen.getByRole('button', { name: '관심 종목에서 삭제' })

      act(() => {
        button.click()
        button.click()
      })

      expect(mockRemove).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('button', { name: '삭제 중…' })).toBeDisabled()
      await act(async () => finish())
      expect(screen.getByText(/관심 종목에서 삭제했습니다/)).toBeInTheDocument()
    })

    it.each([
      ['DISABLE_ALERT', '알림 끄기', mockDisableAlert],
      ['REMOVE_WATCHLIST', '관심 종목에서 삭제', mockRemove],
    ] as const)('%s 대상이 이미 삭제됐으면 알리고 목록을 새로 고친다', async (kind, action, request) => {
      request.mockRejectedValue(new ApiError(404, 'WATCHLIST_NOT_FOUND', '관심 종목을 찾을 수 없습니다.'))
      await showCard({ kind })

      fireEvent.click(screen.getByRole('button', { name: action }))

      expect(await screen.findByText(/관심 종목에서 이미 삭제된 종목입니다/)).toBeInTheDocument()
      expect(mockRefresh).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('button', { name: action })).not.toBeInTheDocument()
    })

    it.each([
      ['DISABLE_ALERT', '알림 끄기', mockDisableAlert, new ApiError(500, 'INTERNAL_ERROR', '오류'), /알림을 끄지 못했습니다/],
      ['REMOVE_WATCHLIST', '관심 종목에서 삭제', mockRemove, new TypeError('Failed to fetch'), /삭제하지 못했습니다/],
      ['REMOVE_WATCHLIST', '관심 종목에서 삭제', mockRemove, new ApiError(401, 'UNAUTHORIZED', '만료'), /로그인이 필요합니다/],
    ] as const)('%s 요청이 실패하면 안내하고 다시 누를 수 있다', async (kind, action, request, error, message) => {
      request.mockRejectedValueOnce(error).mockResolvedValueOnce(undefined)
      await showCard({ kind })

      fireEvent.click(screen.getByRole('button', { name: action }))
      expect(await screen.findByRole('alert')).toHaveTextContent(message)
      expect(mockScrollIntoView).toHaveBeenCalledWith({ block: 'nearest' })
      expect(mockRefresh).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('button', { name: action }))
      expect(await screen.findByRole('link', { name: '관심 종목 보기' })).toBeInTheDocument()
      expect(request).toHaveBeenCalledTimes(2)
    })

    it('버튼을 누르면 카드에 포커스가 남아 결과로 이어서 이동할 수 있다', async () => {
      mockDisableAlert.mockResolvedValue({})
      await showCard()

      fireEvent.click(screen.getByRole('button', { name: '알림 끄기' }))
      await screen.findByText(/알림을 껐습니다/)

      expect(screen.getByRole('group', { name: '레이크사이드CC 알림 끄기' })).toHaveFocus()
    })
  })

  it('답변에 실패하면 안내하고 실패한 질문은 다음 대화 기록에서 뺀다', async () => {
    mockChat
      .mockRejectedValueOnce(new AgentError(429, '오늘 사용할 수 있는 횟수를 모두 사용했습니다'))
      .mockResolvedValueOnce(response({ proposal: null, reply: '안녕하세요' }))
    render(<AgentChat />)
    openChat()

    await say('레이크사이드')
    expect(screen.getByRole('alert')).toHaveTextContent('오늘 사용할 수 있는 횟수를 모두 사용했습니다')

    await say('안녕')
    expect(mockChat).toHaveBeenLastCalledWith([{ role: 'user', content: '안녕' }])
  })

  it('음성 인식을 지원하지 않는 브라우저에서는 마이크 버튼을 숨긴다', () => {
    render(<AgentChat />)
    openChat()

    expect(screen.queryByRole('button', { name: '음성으로 입력' })).not.toBeInTheDocument()
  })

  it('마이크로 말한 내용을 입력창에 채운다', () => {
    ;(window as unknown as { webkitSpeechRecognition: unknown }).webkitSpeechRecognition = FakeRecognition
    render(<AgentChat />)
    openChat()

    fireEvent.click(screen.getByRole('button', { name: '음성으로 입력' }))
    const recognition = FakeRecognition.last!
    expect(recognition.start).toHaveBeenCalled()
    expect(recognition.lang).toBe('ko-KR')
    expect(screen.getByRole('button', { name: '음성 입력 중지' })).toBeInTheDocument()

    act(() => {
      recognition.onresult?.({ results: [[{ transcript: '레이크사이드 1억 아래면 알려줘' }]] })
      recognition.onend?.()
    })

    expect(screen.getByRole('textbox', { name: '메시지' })).toHaveValue('레이크사이드 1억 아래면 알려줘')
    expect(screen.getByRole('button', { name: '음성으로 입력' })).toBeInTheDocument()
  })

  it('마이크 권한이 없으면 안내한다', () => {
    ;(window as unknown as { webkitSpeechRecognition: unknown }).webkitSpeechRecognition = FakeRecognition
    render(<AgentChat />)
    openChat()

    fireEvent.click(screen.getByRole('button', { name: '음성으로 입력' }))
    act(() => {
      FakeRecognition.last!.onerror?.({ error: 'not-allowed' })
      FakeRecognition.last!.onend?.()
    })

    expect(screen.getByRole('alert')).toHaveTextContent('마이크 권한을 허용해 주세요.')
  })

  it('예시 질문을 누르면 바로 보내고 예시를 숨긴다', async () => {
    mockChat.mockResolvedValue(response({ proposal: null }))
    render(<AgentChat />)
    openChat()

    fireEvent.click(screen.getByRole('button', { name: AGENT_EXAMPLES[0] }))

    await waitFor(() => expect(mockChat).toHaveBeenCalledWith([{ role: 'user', content: AGENT_EXAMPLES[0] }]))
    expect(await screen.findByText('레이크사이드CC 1억 원 이하 알림을 제안드립니다.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: AGENT_EXAMPLES[1] })).not.toBeInTheDocument()
  })

  it('창 바깥을 누르면 닫고 창 안쪽을 누르면 유지한다', () => {
    render(<AgentChat />)
    openChat()

    fireEvent.mouseDown(screen.getByRole('dialog', { name: '가격 알림 도우미' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    fireEvent.mouseDown(screen.getByTestId('agent-chat-backdrop'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('Esc를 누르면 닫는다', () => {
    render(<AgentChat />)
    openChat()

    fireEvent.keyDown(screen.getByRole('dialog', { name: '가격 알림 도우미' }), { key: 'Escape' })

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '가격 알림 도우미 열기' })).toBeInTheDocument()
  })

  it('닫으면 도우미 열기 버튼으로 포커스를 돌려준다', () => {
    render(<AgentChat />)
    expect(document.body).toHaveFocus()
    openChat()
    fireEvent.click(screen.getByRole('button', { name: '닫기' }))

    expect(screen.getByRole('button', { name: '가격 알림 도우미 열기' })).toHaveFocus()
  })

  it('Tab으로 창 밖으로 나가지 않고 처음과 끝을 돈다', () => {
    render(<AgentChat />)
    openChat()
    const input = screen.getByRole('textbox', { name: '메시지' })
    const closeButton = screen.getByRole('button', { name: '닫기' })
    expect(input).toHaveFocus()

    fireEvent.keyDown(input, { key: 'Tab' })
    expect(closeButton).toHaveFocus()

    fireEvent.keyDown(closeButton, { key: 'Tab', shiftKey: true })
    expect(input).toHaveFocus()
  })

  it('등록한 뒤 관심 종목 보기를 누르면 창을 닫는다', async () => {
    mockChat.mockResolvedValue(response())
    mockAdd.mockResolvedValue({})
    render(<AgentChat />)
    openChat()
    await say('레이크사이드 1억 아래면 알려줘')
    fireEvent.click(screen.getByRole('button', { name: '알림 등록' }))
    const link = await screen.findByRole('link', { name: '관심 종목 보기' })
    link.addEventListener('click', (event) => event.preventDefault())
    fireEvent.click(link)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  describe('홈 자동 열기', () => {
    beforeEach(() => mockPathname.mockReturnValue('/home'))

    it('홈에 들어오면 열고 입력창에는 포커스를 주지 않는다', () => {
      render(<AgentChat />)

      const dialog = screen.getByRole('dialog', { name: '가격 알림 도우미' })
      expect(dialog).toHaveFocus()
      expect(sessionStorage.getItem(AUTO_OPENED_KEY)).toBe('1')
    })

    it('닫으면 다시 저절로 열리지 않고 버튼으로는 열린다', () => {
      const { rerender } = render(<AgentChat />)
      fireEvent.click(screen.getByRole('button', { name: '닫기' }))
      rerender(<AgentChat />)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

      openChat()
      expect(screen.getByRole('textbox', { name: '메시지' })).toHaveFocus()
    })

    it('같은 방문에서 이미 열렸으면 새로 고쳐도 열지 않는다', () => {
      sessionStorage.setItem(AUTO_OPENED_KEY, '1')
      render(<AgentChat />)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it.each([
      ['출석 이벤트 기간', { count: 3, inPeriod: true }],
      ['이벤트 기간 확인 전', undefined],
    ])('%s에는 열지 않는다', (_, participants) => {
      mockParticipants.mockReturnValue(participants)
      render(<AgentChat />)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('다른 페이지로 들어왔다가 홈으로 오면 연다', () => {
      mockPathname.mockReturnValue('/ranking')
      const { rerender } = render(<AgentChat />)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

      mockPathname.mockReturnValue('/home')
      rerender(<AgentChat />)
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })

    it('비로그인 사용자에게는 열지 않는다', () => {
      mockUseAuth.mockReturnValue({ isAuthenticated: false, isLoading: false })
      render(<AgentChat />)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })
})
