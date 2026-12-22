import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import MyPage from '../page'

const mockReplace = jest.fn()
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: mockReplace }) }))

const mockLogout = jest.fn()
jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    user: { id: 1, email: 'test@test.com', name: '테스터' },
    isAuthenticated: true,
    isLoading: false,
    logout: (...args: unknown[]) => mockLogout(...args),
  }),
}))

const mockUseMySubscription = jest.fn()
jest.mock('@/lib/hooks/useSubscription', () => ({
  useMySubscription: () => mockUseMySubscription(),
}))

const mockUseMyCoupons = jest.fn()
jest.mock('@/lib/hooks/useCoupons', () => ({
  useMyCoupons: () => mockUseMyCoupons(),
}))

describe('MyPage', () => {
  beforeEach(() => {
    mockReplace.mockClear()
    mockLogout.mockClear().mockResolvedValue(undefined)
    mockUseMySubscription.mockReturnValue({ data: null, isLoading: false })
    mockUseMyCoupons.mockReturnValue({ data: [] })
  })

  it('보유 할인권과 상태를 표시한다', () => {
    mockUseMyCoupons.mockReturnValue({
      data: [
        { id: 4, discountRate: 10, status: 'AVAILABLE', expiresAt: '2026-12-29T00:00:00', usedAt: null, createdAt: '2026-11-10T09:00:00' },
        { id: 3, discountRate: 10, status: 'USED', expiresAt: '2026-12-29T00:00:00', usedAt: '2026-12-01T10:00:00', createdAt: '2026-11-03T09:00:00' },
      ],
    })
    render(<MyPage />)

    expect(screen.getByText('할인권')).toBeInTheDocument()
    expect(screen.getAllByText('구독 10% 할인권')).toHaveLength(2)
    expect(screen.getByText('2026-12-28까지 · 첫 결제 자동 적용')).toBeInTheDocument()
    expect(screen.getByText('2026-12-01 사용')).toBeInTheDocument()
    expect(screen.getByText('사용 가능')).toBeInTheDocument()
    expect(screen.getByText('사용함')).toBeInTheDocument()
  })

  it('할인권이 없으면 할인권 영역을 표시하지 않는다', () => {
    render(<MyPage />)
    expect(screen.queryByText('할인권')).not.toBeInTheDocument()
  })

  it('MY 헤더와 메뉴를 렌더링한다', () => {
    render(<MyPage />)
    expect(screen.getByText('MY')).toBeInTheDocument()
    expect(screen.getByText('로그아웃')).toBeInTheDocument()
    expect(screen.getByText('테스터')).toBeInTheDocument()
    expect(screen.getByText('test@test.com')).toBeInTheDocument()
  })

  it('이름을 누르면 프로필 화면으로 이동한다', () => {
    render(<MyPage />)
    expect(screen.getByRole('link', { name: /테스터/ })).toHaveAttribute('href', '/my/profile')
  })

  it('구독 없을 때 플랜 없음 메시지를 표시한다', () => {
    render(<MyPage />)
    expect(screen.getByText('구독 플랜 없음')).toBeInTheDocument()
  })

  it('구독 확인이 실패하면 플랜 없음 대신 재시도를 표시한다', () => {
    const mutate = jest.fn()
    mockUseMySubscription.mockReturnValue({
      data: undefined, isLoading: false, error: { status: 500 }, mutate,
    })
    render(<MyPage />)

    expect(screen.getByRole('alert')).toHaveTextContent('구독 상태를 확인하지 못했습니다')
    expect(screen.queryByText('구독 플랜 없음')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(mutate).toHaveBeenCalled()
  })

  it('구독 중일 때 플랜 정보를 표시한다', () => {
    mockUseMySubscription.mockReturnValue({
      data: {
        id: 1,
        plan: { id: 1, code: 'MONTHLY', name: '월간 구독', price: 10000, billingCycle: 'MONTHLY' },
        status: 'ACTIVE',
        serviceActive: true,
        serviceEndsAt: null,
        startedAt: '2024-01-01T00:00:00',
        nextBillingAt: '2024-02-01T00:00:00',
        cardCompany: '신한', cardNumberMasked: '**** 1234',
        cancelledAt: null,
      },
      isLoading: false,
    })
    render(<MyPage />)
    expect(screen.getByText('월간 구독')).toBeInTheDocument()
    expect(screen.getByText('구독 중')).toBeInTheDocument()
    expect(screen.getByText('신한 **** 1234')).toBeInTheDocument()
  })

  it('이용 종료일이 지난 취소 구독은 구독 없음으로 표시한다', () => {
    mockUseMySubscription.mockReturnValue({
      data: {
        id: 1,
        plan: { id: 1, code: 'MONTHLY', name: '월간 구독', price: 10000, billingCycle: 'MONTHLY' },
        status: 'CANCELLED',
        serviceActive: false,
        serviceEndsAt: '2026-07-25T00:00:00',
        startedAt: '2026-06-25T00:00:00',
        nextBillingAt: '2026-07-25T00:00:00',
        cardCompany: null, cardNumberMasked: null,
        cancelledAt: '2026-07-20T00:00:00',
      },
      isLoading: false,
    })

    render(<MyPage />)

    expect(screen.getByText('구독 플랜 없음')).toBeInTheDocument()
    expect(screen.queryByText('해지 완료')).not.toBeInTheDocument()
    expect(screen.queryByText('이용 종료일: 2026-07-25')).not.toBeInTheDocument()
    expect(screen.queryByText('월간 구독')).not.toBeInTheDocument()
    expect(screen.queryByText(/다음 결제일/)).not.toBeInTheDocument()
  })

  it('이용 기간이 남은 취소 구독은 해지 예정으로 표시한다', () => {
    mockUseMySubscription.mockReturnValue({
      data: {
        id: 1,
        plan: { id: 1, code: 'MONTHLY', name: '월간 구독', price: 10000, billingCycle: 'MONTHLY' },
        status: 'CANCELLED',
        serviceActive: true,
        serviceEndsAt: '2026-08-25T00:00:00',
        startedAt: '2026-07-25T00:00:00',
        nextBillingAt: '2026-08-25T00:00:00',
        cardCompany: null, cardNumberMasked: null,
        cancelledAt: '2026-07-27T00:00:00',
      },
      isLoading: false,
    })

    render(<MyPage />)

    expect(screen.getByText('해지 예정')).toBeInTheDocument()
    expect(screen.getByText('이용 종료일: 2026-08-25')).toBeInTheDocument()
    expect(screen.queryByText('구독 플랜 없음')).not.toBeInTheDocument()
  })

  it('로그아웃 클릭 시 세션 종료 API 호출 후 랜딩 페이지로 이동한다', async () => {
    render(<MyPage />)
    fireEvent.click(screen.getByText('로그아웃'))
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'))
    expect(mockLogout).toHaveBeenCalled()
  })

  it('로그아웃이 실패하면 화면에 남아 이유를 표시한다', async () => {
    mockLogout.mockRejectedValue(new Error('500'))
    render(<MyPage />)
    fireEvent.click(screen.getByText('로그아웃'))

    expect(await screen.findByRole('alert')).toHaveTextContent('로그아웃하지 못했습니다')
    expect(mockReplace).not.toHaveBeenCalled()
  })
})
