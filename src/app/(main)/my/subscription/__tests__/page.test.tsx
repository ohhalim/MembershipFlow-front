import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import SubscriptionPage, { paymentErrorMessage } from '../page'

jest.mock('next/navigation', () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))
jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    user: { id: 1, email: 'test@test.com', name: '테스터' },
    isAuthenticated: true,
    isLoading: false,
    logout: jest.fn(),
  }),
}))
const mockCheckoutOpen = jest.fn()
const mockInitializePaddle = jest.fn()
jest.mock('@paddle/paddle-js', () => ({
  CheckoutEventNames: {
    CHECKOUT_COMPLETED: 'checkout.completed',
    CHECKOUT_CLOSED: 'checkout.closed',
    CHECKOUT_ERROR: 'checkout.error',
    CHECKOUT_FAILED: 'checkout.failed',
  },
  initializePaddle: (...args: unknown[]) => mockInitializePaddle(...args),
}))

const mockCreatePaddleTransaction = jest.fn()
const mockCancel = jest.fn()
jest.mock('@/lib/api/subscription', () => ({
  subscriptionApi: {
    createPaddleTransaction: (...args: unknown[]) => mockCreatePaddleTransaction(...args),
    cancel: () => mockCancel(),
  },
}))

const mockUsePlans = jest.fn()
const mockUseMySub = jest.fn()
jest.mock('@/lib/hooks/useSubscription', () => ({
  useSubscriptionPlans: () => mockUsePlans(),
  useMySubscription: () => mockUseMySub(),
}))

const mockUseCoupons = jest.fn()
jest.mock('@/lib/hooks/useCoupons', () => ({
  useMyCoupons: () => mockUseCoupons(),
}))

const availableCoupon = {
  id: 3,
  discountRate: 10,
  status: 'AVAILABLE',
  expiresAt: '2026-12-29T00:00:00',
  usedAt: null,
  createdAt: '2026-11-03T09:00:00',
}

const mockPlans = [
  { id: 1, code: 'MONTHLY', name: '월간 구독', price: 10000, billingCycle: 'MONTHLY', description: '기본 기능' },
  { id: 2, code: 'ANNUAL', name: '연간 구독', price: 90000, billingCycle: 'ANNUAL', description: '모든 기능' },
]

describe('SubscriptionPage', () => {
  beforeEach(() => {
    mockUsePlans.mockReturnValue({ data: mockPlans, isLoading: false })
    mockUseMySub.mockReturnValue({ data: null, isLoading: false, mutate: jest.fn() })
    mockUseCoupons.mockReturnValue({ data: [], mutate: jest.fn() })
    mockCheckoutOpen.mockClear()
    process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN = 'test_token'
    mockCreatePaddleTransaction.mockResolvedValue({ transactionId: 'txn_test' })
    mockInitializePaddle.mockResolvedValue({ Checkout: { open: mockCheckoutOpen } })
  })

  it('사용 가능한 할인권이 있으면 할인된 최초 결제 금액으로 결제창을 연다', async () => {
    mockUseCoupons.mockReturnValue({ data: [availableCoupon], mutate: jest.fn() })
    mockCreatePaddleTransaction.mockResolvedValue({ transactionId: 'txn_test', discountRate: 10 })
    render(<SubscriptionPage />)

    expect(screen.getByText('출석 할인권 10%가 첫 결제에 자동 적용돼요 (2026-12-28까지)')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /월간 구독/ }))
    expect(screen.getByText('10,000원')).toBeInTheDocument()
    expect(screen.getByText('출석 할인권 10% 적용. 다음 결제부터는 10,000원이에요.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: /표시된 최초 결제 금액과 정기 자동결제/ }))
    fireEvent.click(screen.getByRole('button', { name: '9,000원 결제하고 월간 구독 시작하기' }))

    await waitFor(() => {
      expect(mockCheckoutOpen).toHaveBeenCalledWith({ transactionId: 'txn_test' })
    })
  })

  it('서버가 할인권을 적용하지 않으면 결제창을 열지 않고 바뀐 금액에 다시 동의받는다', async () => {
    const mutateCoupons = jest.fn()
    mockUseCoupons.mockReturnValue({ data: [availableCoupon], mutate: mutateCoupons })
    mockCreatePaddleTransaction.mockResolvedValue({ transactionId: 'txn_test', discountRate: null })
    render(<SubscriptionPage />)

    fireEvent.click(screen.getByRole('button', { name: /월간 구독/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: /표시된 최초 결제 금액과 정기 자동결제/ }))
    fireEvent.click(screen.getByRole('button', { name: '9,000원 결제하고 월간 구독 시작하기' }))

    await waitFor(() => {
      expect(screen.getByText('최초 결제 금액이 바뀌었어요. 바뀐 금액을 확인하고 다시 동의해주세요.')).toBeInTheDocument()
    })
    expect(mockCheckoutOpen).not.toHaveBeenCalled()
    expect(mutateCoupons).toHaveBeenCalled()
    expect(screen.getByRole('checkbox', { name: /표시된 최초 결제 금액과 정기 자동결제/ })).not.toBeChecked()
    expect(screen.getByRole('button', { name: '1만원 결제하고 월간 구독 시작하기' })).toBeDisabled()
  })

  it('플랜 목록을 렌더링한다', () => {
    render(<SubscriptionPage />)
    expect(screen.getByText('월간 구독')).toBeInTheDocument()
    expect(screen.getByText('연간 구독')).toBeInTheDocument()
    expect(screen.getByText('1만원')).toBeInTheDocument()
    expect(screen.getByText('9만원')).toBeInTheDocument()
    expect(screen.getByText('/ 월')).toBeInTheDocument()
    expect(screen.getByText('/ 년')).toBeInTheDocument()
  })

  it('Toss 카드 인증 실패 코드를 사용자 안내로 변환한다', () => {
    expect(paymentErrorMessage('PAY_PROCESS_CANCELED')).toBe('카드 등록을 취소했어요.')
    expect(paymentErrorMessage('REJECT_CARD_COMPANY')).toContain('카드사에서 등록을 거절')
    expect(paymentErrorMessage('UNKNOWN_CODE')).toContain('결제를 완료하지 못했어요')
  })

  it('플랜 선택 시 선택됨 표시', () => {
    render(<SubscriptionPage />)
    fireEvent.click(screen.getByRole('button', { name: /월간 구독/ }))
    expect(screen.getByText('선택됨')).toBeInTheDocument()
  })

  it('플랜 미선택 시 결제 버튼 비활성화', () => {
    render(<SubscriptionPage />)
    expect(screen.getByRole('button', { name: '플랜을 선택해주세요' })).toBeDisabled()
  })

  it('플랜 선택 후 자동결제 동의 전에는 결제 버튼이 비활성화된다', () => {
    render(<SubscriptionPage />)
    fireEvent.click(screen.getByText('월간 구독'))
    expect(screen.getByText('최초 결제 금액')).toBeInTheDocument()
    expect(screen.getByText(/카드 인증이 완료되면 위 금액이 즉시 결제/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '1만원 결제하고 월간 구독 시작하기' })).toBeDisabled()
  })

  it('자동결제 동의 후 서버가 생성한 거래 ID로 Paddle Checkout을 연다', async () => {
    render(<SubscriptionPage />)
    fireEvent.click(screen.getByRole('button', { name: /월간 구독/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: /표시된 최초 결제 금액과 정기 자동결제/ }))
    fireEvent.click(screen.getByRole('button', { name: '1만원 결제하고 월간 구독 시작하기' }))

    await waitFor(() => {
      expect(mockCreatePaddleTransaction).toHaveBeenCalledWith(1)
      expect(mockInitializePaddle).toHaveBeenCalledWith(expect.objectContaining({
        token: 'test_token',
        environment: 'sandbox',
      }))
      expect(mockCheckoutOpen).toHaveBeenCalledWith({ transactionId: 'txn_test' })
    })
  })

  it('구독 중일 때 해지 버튼을 표시한다', () => {
    mockUseMySub.mockReturnValue({
      data: {
        id: 1,
        plan: { id: 1, code: 'MONTHLY', name: '월간 구독', price: 10000, billingCycle: 'MONTHLY' },
        status: 'ACTIVE',
        serviceActive: true,
        serviceEndsAt: null,
        startedAt: '2024-01-01',
        nextBillingAt: '2024-02-01',
        cardCompany: null, cardNumberMasked: null, cancelledAt: null,
      },
      isLoading: false,
      mutate: jest.fn(),
    })
    render(<SubscriptionPage />)
    expect(screen.getByText('구독 해지하기')).toBeInTheDocument()
  })

  it('이용 종료일이 지난 취소 구독은 신규 구독 화면으로 표시한다', () => {
    mockUseMySub.mockReturnValue({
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
      mutate: jest.fn(),
    })

    render(<SubscriptionPage />)

    expect(screen.queryByText('해지 완료')).not.toBeInTheDocument()
    expect(screen.queryByText(/이용 종료일: 2026-07-25/)).not.toBeInTheDocument()
    expect(screen.getByText('플랜 선택')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '플랜을 선택해주세요' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: /월간 구독/ }))
    expect(screen.getByRole('button', { name: '1만원 결제하고 월간 구독 시작하기' })).toBeDisabled()
  })

  it('이용 기간이 남은 취소 구독은 해지 예정으로 표시한다', () => {
    mockUseMySub.mockReturnValue({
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
      mutate: jest.fn(),
    })

    render(<SubscriptionPage />)

    expect(screen.getByText('해지 예정')).toBeInTheDocument()
    expect(screen.getByText(/이용 종료일: 2026-08-25/)).toBeInTheDocument()
    expect(screen.getByText('현재 플랜')).toBeInTheDocument()
    expect(screen.getByText('이용 종료일까지 현재 구독을 사용할 수 있어요.')).toBeInTheDocument()
  })

  describe('먼저 해지해야 하는 구독', () => {
    const unpaid = {
      id: 1,
      plan: { id: 1, code: 'MONTHLY', name: '월간 구독', price: 10000, billingCycle: 'MONTHLY' },
      status: 'PAYMENT_FAILED',
      serviceActive: false,
      cancelRequired: true,
      serviceEndsAt: null,
      startedAt: '2026-11-22T00:00:00',
      nextBillingAt: '2026-12-22T00:00:00',
      cardCompany: null, cardNumberMasked: null, cancelledAt: null,
    }
    let confirmSpy: jest.SpyInstance

    beforeEach(() => {
      confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true)
      mockCancel.mockReset()
    })

    afterEach(() => confirmSpy.mockRestore())

    it('결제 화면 대신 상태 설명과 해지 버튼을 표시한다', () => {
      mockUseMySub.mockReturnValue({ data: unpaid, isLoading: false, mutate: jest.fn() })
      mockUseCoupons.mockReturnValue({ data: [availableCoupon], mutate: jest.fn() })
      render(<SubscriptionPage />)

      expect(screen.getByText('결제 실패')).toBeInTheDocument()
      expect(screen.getByText(/결제가 완료되지 않아 유료 기능을 사용할 수 없어요/)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '구독 해지하기' })).toBeEnabled()
      expect(screen.queryByText(/다음 결제/)).not.toBeInTheDocument()
      expect(screen.queryByText('플랜 선택')).not.toBeInTheDocument()
      expect(screen.queryByText(/출석 할인권/)).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: '플랜을 선택해주세요' })).not.toBeInTheDocument()
    })

    it('바로 해지된다고 확인받고 해지한다', async () => {
      const mutate = jest.fn()
      mockUseMySub.mockReturnValue({ data: unpaid, isLoading: false, mutate })
      render(<SubscriptionPage />)

      fireEvent.click(screen.getByRole('button', { name: '구독 해지하기' }))

      await waitFor(() => expect(mutate).toHaveBeenCalled())
      expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining('바로 해지되고'))
      expect(mockCancel).toHaveBeenCalledTimes(1)
    })

    it('해지에 실패하면 서버가 보낸 이유를 표시한다', async () => {
      mockCancel.mockRejectedValue(new Error('결제 서비스 연결이 원활하지 않습니다.'))
      mockUseMySub.mockReturnValue({ data: unpaid, isLoading: false, mutate: jest.fn() })
      render(<SubscriptionPage />)

      fireEvent.click(screen.getByRole('button', { name: '구독 해지하기' }))

      expect(await screen.findByText('결제 서비스 연결이 원활하지 않습니다.')).toBeInTheDocument()
    })

    it('서버가 해지를 요구하지 않는 결제 실패 구독은 새 결제를 시작할 수 있다', () => {
      mockUseMySub.mockReturnValue({
        data: { ...unpaid, cancelRequired: undefined }, isLoading: false, mutate: jest.fn(),
      })
      render(<SubscriptionPage />)

      expect(screen.getByText('플랜 선택')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '플랜을 선택해주세요' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: '구독 해지하기' })).not.toBeInTheDocument()
    })
  })

  it('로딩 중 스켈레톤을 표시한다', () => {
    mockUsePlans.mockReturnValue({ data: undefined, isLoading: true })
    const { container } = render(<SubscriptionPage />)
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)
  })
})
