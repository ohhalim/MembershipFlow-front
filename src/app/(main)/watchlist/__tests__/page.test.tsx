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

  it('삭제 버튼 클릭 시 remove를 호출한다', async () => {
    render(<WatchlistPage />)
    const deleteButtons = screen.getAllByRole('button', { name: '' })
    fireEvent.click(deleteButtons[0])
    await waitFor(() => {
      expect(mockRemove).toHaveBeenCalledWith(1)
    })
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

  it('구독 확인이 실패하면 구독 안내 대신 재시도를 표시한다', () => {
    const mutate = jest.fn()
    mockUseSubscription.mockReturnValue({
      data: undefined, isLoading: false, error: { status: 500 }, mutate,
    })

    render(<WatchlistPage />)

    expect(screen.getByRole('alert')).toHaveTextContent('구독 상태를 확인하지 못했습니다')
    expect(screen.queryByText('구독이 필요해요')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(mutate).toHaveBeenCalled()
  })

  it('목록 요청이 실패하면 오류와 재시도를 표시한다', () => {
    mockUseWatchlist.mockReturnValue({
      data: undefined, isLoading: false, error: new Error('500'), mutate: jest.fn(),
      update: mockUpdate, remove: mockRemove,
    })
    render(<WatchlistPage />)
    expect(screen.getByRole('alert')).toHaveTextContent('관심 종목을 불러오지 못했습니다')
  })

  it('로그인했지만 구독하지 않은 사용자는 관심 목록에 들어갈 수 없다', () => {
    mockUseSubscription.mockReturnValue({ data: null, isLoading: false })

    render(<WatchlistPage />)

    expect(screen.getByText('구독이 필요해요')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '구독하기' })).toHaveAttribute('href', '/my/subscription')
    expect(screen.queryByText('서울 CC')).not.toBeInTheDocument()
  })
})
