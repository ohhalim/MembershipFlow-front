import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import WatchlistPage from '../page'

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn() }) }))
const mockUseAuth = jest.fn()
jest.mock('@/lib/auth', () => ({
  useAuth: () => mockUseAuth(),
}))

const mockUpdate = jest.fn()
const mockRemove = jest.fn()
const mockUseWatchlist = jest.fn()

jest.mock('@/lib/hooks/useWatchlist', () => ({
  useWatchlist: () => mockUseWatchlist(),
}))

const mockUseSubscription = jest.fn()
jest.mock('@/lib/hooks/useSubscription', () => ({
  useMySubscription: () => mockUseSubscription(),
}))

const mockItems = [
  {
    id: 1, courseId: 10, courseName: '서울 CC', region: '서울',
    targetPrice: 230000000, alertYn: true, latestPrice: 250000000, createdAt: '2024-01-01',
  },
  {
    id: 2, courseId: 20, courseName: '제주 CC', region: '제주',
    targetPrice: null, alertYn: false, latestPrice: 180000000, createdAt: '2024-01-02',
  },
]

describe('WatchlistPage', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseAuth.mockReturnValue({
      user: { id: 1, email: 'test@test.com', name: '테스터' },
      isAuthenticated: true,
      isLoading: false,
      authStatus: 'authenticated',
      logout: jest.fn(),
    })
    mockUseSubscription.mockReturnValue({ data: { serviceActive: true }, isLoading: false })
    mockUpdate.mockResolvedValue({})
    mockRemove.mockResolvedValue(undefined)
    mockUseWatchlist.mockReturnValue({
      data: mockItems, isLoading: false,
      update: mockUpdate, remove: mockRemove,
    })
  })

  it('관심 종목 목록을 렌더링한다', () => {
    render(<WatchlistPage />)
    expect(screen.getByText('서울 CC')).toBeInTheDocument()
    expect(screen.getByText('제주 CC')).toBeInTheDocument()
  })

  it('목표가를 표시한다', () => {
    render(<WatchlistPage />)
    expect(screen.getAllByText('목표가')).toHaveLength(2)
    expect(screen.getByText('2억 3,000만원')).toBeInTheDocument()
  })

  it('현재가가 목표가보다 높으면 남은 금액을 표시한다', () => {
    render(<WatchlistPage />)
    expect(screen.getByText('목표가까지 2,000만원 남음')).toBeInTheDocument()
    expect(screen.queryByText('목표가 도달')).not.toBeInTheDocument()
  })

  it.each([230000000, 229000000])('현재가 %d원이 목표가 이하이면 도달로 표시한다', (latestPrice) => {
    mockUseWatchlist.mockReturnValue({
      data: [{ ...mockItems[0], latestPrice }], isLoading: false, update: mockUpdate, remove: mockRemove,
    })
    render(<WatchlistPage />)
    expect(screen.getByText('목표가 도달')).toBeInTheDocument()
    expect(screen.queryByText(/남음/)).not.toBeInTheDocument()
  })

  it('입력한 금액을 억 단위로 보여 주고 입력을 마치면 쉼표를 넣는다', async () => {
    render(<WatchlistPage />)
    const input = screen.getByLabelText('목표가(원)', { selector: '#target-price-2' })

    fireEvent.change(input, { target: { value: '1045000000' } })
    expect(screen.getByText('입력한 금액: 10억 4,500만원')).toBeInTheDocument()

    fireEvent.blur(input)
    expect(input).toHaveValue('1,045,000,000')
    fireEvent.submit(screen.getByRole('form', { name: '제주 CC 목표가 설정' }))
    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledWith(2, { targetPrice: 1045000000, alertYn: false })
    })
  })

  it('만원 단위가 아닌 금액은 원 단위까지 표시한다', () => {
    render(<WatchlistPage />)
    fireEvent.change(screen.getByLabelText('목표가(원)', { selector: '#target-price-2' }), {
      target: { value: '9000' },
    })
    expect(screen.getByText('입력한 금액: 9,000원')).toBeInTheDocument()
  })

  it('같은 골프장의 다른 상품을 구분할 수 있게 상품 정보를 표시한다', () => {
    mockUseWatchlist.mockReturnValue({
      data: [
        { ...mockItems[0], courseName: '오펠(14,000)', region: null },
        { ...mockItems[1], courseName: '오펠프리미엄(19000)', region: null },
      ],
      isLoading: false, update: mockUpdate, remove: mockRemove,
    })
    render(<WatchlistPage />)
    expect(screen.getByText('분양가 1.4억')).toBeInTheDocument()
    expect(screen.getByText('프리미엄, 분양가 1.9억')).toBeInTheDocument()
  })

  it('알림 토글을 렌더링한다', () => {
    render(<WatchlistPage />)
    const toggles = screen.getAllByRole('switch')
    expect(toggles).toHaveLength(2)
    expect(toggles[0]).toHaveAttribute('aria-checked', 'true')
    expect(toggles[1]).toHaveAttribute('aria-checked', 'false')
  })

  it('알림 토글 클릭 시 update를 호출한다', async () => {
    render(<WatchlistPage />)
    const toggles = screen.getAllByRole('switch')
    fireEvent.click(toggles[0])
    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledWith(1, { alertYn: false, targetPrice: 230000000 })
    })
  })

  it('목표가를 입력하면 기존 알림 상태를 유지해 저장한다', async () => {
    render(<WatchlistPage />)

    fireEvent.change(screen.getByLabelText('목표가(원)', { selector: '#target-price-2' }), {
      target: { value: '200000000' },
    })
    fireEvent.submit(screen.getByRole('form', { name: '제주 CC 목표가 설정' }))

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledWith(2, {
        targetPrice: 200000000,
        alertYn: false,
      })
    })
  })

  it('목표가에 숫자가 아닌 값을 입력하면 저장하지 않는다', async () => {
    render(<WatchlistPage />)

    fireEvent.change(screen.getByLabelText('목표가(원)', { selector: '#target-price-2' }), {
      target: { value: '가격' },
    })
    fireEvent.submit(screen.getByRole('form', { name: '제주 CC 목표가 설정' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '목표가는 1원 이상의 숫자로 입력해주세요.',
    )
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it('목표가가 없으면 알림을 활성화하지 않는다', async () => {
    render(<WatchlistPage />)

    fireEvent.click(screen.getAllByRole('switch')[1])

    expect(await screen.findByRole('alert')).toHaveTextContent('목표가를 먼저 입력해주세요.')
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it('아이콘 버튼마다 어떤 종목의 무엇인지 이름이 있다', () => {
    render(<WatchlistPage />)
    expect(screen.getByRole('link', { name: '종목 추가' })).toHaveAttribute('href', '/home')
    expect(screen.getByRole('switch', { name: '서울 CC 알림' })).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: '제주 CC 알림' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '' })).not.toBeInTheDocument()
  })

  it('삭제 버튼 클릭 시 remove를 호출한다', async () => {
    render(<WatchlistPage />)
    fireEvent.click(screen.getByRole('button', { name: '서울 CC 삭제' }))
    await waitFor(() => {
      expect(mockRemove).toHaveBeenCalledWith(1)
    })
  })

  it('삭제가 실패하면 항목을 유지하고 이유를 표시한다', async () => {
    mockRemove.mockRejectedValue(new Error('500'))
    render(<WatchlistPage />)
    fireEvent.click(screen.getByRole('button', { name: '서울 CC 삭제' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('관심 종목에서 삭제하지 못했습니다')
    expect(screen.getByText('서울 CC')).toBeInTheDocument()
  })

  it('알림 전환이 실패하면 이유를 표시한다', async () => {
    mockUpdate.mockRejectedValue(new Error('500'))
    render(<WatchlistPage />)
    fireEvent.click(screen.getAllByRole('switch')[0])

    expect(await screen.findByRole('alert')).toHaveTextContent('알림 설정을 바꾸지 못했습니다')
  })

  it('목록이 비었을 때 빈 상태를 표시한다', () => {
    mockUseWatchlist.mockReturnValue({
      data: [], isLoading: false, update: mockUpdate, remove: mockRemove,
    })
    render(<WatchlistPage />)
    expect(screen.getByText('관심 종목을 추가해보세요')).toBeInTheDocument()
  })

  it('로딩 중 스켈레톤을 표시한다', () => {
    mockUseWatchlist.mockReturnValue({
      data: undefined, isLoading: true, update: mockUpdate, remove: mockRemove,
    })
    const { container } = render(<WatchlistPage />)
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)
  })

  it('구독 확인이 실패해도 목록을 보여 주고 무료 회원 안내는 숨긴다', () => {
    mockUseSubscription.mockReturnValue({ data: undefined, isLoading: false, error: { status: 500 } })

    render(<WatchlistPage />)

    expect(screen.getByText('서울 CC')).toBeInTheDocument()
    expect(screen.queryByText(/무료 회원은/)).not.toBeInTheDocument()
  })

  it('목록 요청이 실패하면 오류와 재시도를 표시한다', () => {
    mockUseWatchlist.mockReturnValue({
      data: undefined, isLoading: false, error: new Error('500'), mutate: jest.fn(),
      update: mockUpdate, remove: mockRemove,
    })
    render(<WatchlistPage />)
    expect(screen.getByRole('alert')).toHaveTextContent('관심 종목을 불러오지 못했습니다')
  })

  it('무료 회원에게 목록과 저장 한도, 알림 조건을 보여 준다', () => {
    mockUseSubscription.mockReturnValue({ data: null, isLoading: false })

    render(<WatchlistPage />)

    expect(screen.getByText('서울 CC')).toBeInTheDocument()
    expect(screen.getByText('무료 회원은 5개까지 저장할 수 있습니다. 목표가 알림은 구독 회원에게 발송됩니다.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '구독하기' })).toHaveAttribute('href', '/my/subscription')
  })

  it('구독 회원에게는 무료 회원 안내를 보여 주지 않는다', () => {
    render(<WatchlistPage />)

    expect(screen.queryByText(/무료 회원은/)).not.toBeInTheDocument()
  })
})
