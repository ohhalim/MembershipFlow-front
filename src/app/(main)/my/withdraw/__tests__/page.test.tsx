import { fireEvent, render, screen } from '@testing-library/react'
import WithdrawPage from '../page'
import { ApiError } from '@/lib/api/client'

const mockReplace = jest.fn()
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: mockReplace }) }))

const mockUseAuth = jest.fn()
jest.mock('@/lib/auth', () => ({
  AUTH_ME_KEY: '/api/v1/auth/me',
  useAuth: () => mockUseAuth(),
}))

const mockUseMySubscription = jest.fn()
jest.mock('@/lib/hooks/useSubscription', () => ({ useMySubscription: () => mockUseMySubscription() }))

const mockWithdraw = jest.fn()
jest.mock('@/lib/api/member', () => ({ memberApi: { withdraw: () => mockWithdraw() } }))

const mockMutateCache = jest.fn()
jest.mock('swr', () => ({ useSWRConfig: () => ({ mutate: mockMutateCache }) }))

const subscription = {
  id: 1,
  plan: { id: 1, code: 'MONTHLY', name: '월간 구독', price: 10000, billingCycle: 'MONTHLY' },
  status: 'CANCELLED',
  serviceActive: true,
  cancelRequired: false,
  serviceEndsAt: '2027-01-24T00:00:00',
}

function confirmAndSubmit() {
  fireEvent.click(screen.getByRole('checkbox', { name: /되돌릴 수 없다는 것을 확인했어요/ }))
  fireEvent.click(screen.getByRole('button', { name: '탈퇴하기' }))
}

describe('WithdrawPage', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockWithdraw.mockReset().mockResolvedValue(undefined)
    mockUseAuth.mockReturnValue({ authStatus: 'authenticated', user: { id: 1, email: 'test@example.com', name: '테스터' } })
    mockUseMySubscription.mockReturnValue({ data: null, isLoading: false, mutate: jest.fn() })
  })

  it('확인란을 누르기 전에는 탈퇴할 수 없다', () => {
    render(<WithdrawPage />)

    expect(screen.getByRole('button', { name: '탈퇴하기' })).toBeDisabled()
    expect(screen.getByText(/test@example.com 계정/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox'))
    expect(screen.getByRole('button', { name: '탈퇴하기' })).toBeEnabled()
    expect(mockWithdraw).not.toHaveBeenCalled()
  })

  it('탈퇴하면 로그인 상태를 비우고 완료 안내를 보여준다', async () => {
    render(<WithdrawPage />)
    confirmAndSubmit()

    expect(await screen.findByRole('heading', { name: '탈퇴가 완료됐어요' })).toBeInTheDocument()
    expect(mockMutateCache).toHaveBeenCalledWith('/api/v1/auth/me', null, { revalidate: false })
    expect(mockReplace).not.toHaveBeenCalled()
  })

  it.each([
    ['구독 중', { status: 'ACTIVE' }],
    ['결제 실패', { status: 'PAYMENT_FAILED', serviceActive: false, cancelRequired: true }],
  ])('%s이면 탈퇴 대신 해지 화면으로 안내한다', (_label, overrides) => {
    mockUseMySubscription.mockReturnValue({ data: { ...subscription, ...overrides }, isLoading: false })
    render(<WithdrawPage />)

    expect(screen.getByRole('heading', { name: '구독을 먼저 해지해 주세요' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '구독 관리로 가기' })).toHaveAttribute('href', '/my/subscription')
    expect(screen.queryByRole('button', { name: '탈퇴하기' })).not.toBeInTheDocument()
  })

  it('해지한 구독의 남은 기간을 쓸 수 없다고 알려준다', () => {
    mockUseMySubscription.mockReturnValue({ data: subscription, isLoading: false })
    render(<WithdrawPage />)

    expect(screen.getByText(/2027-01-24까지 쓸 수 있지만/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '탈퇴하기' })).toBeInTheDocument()
  })

  it('구독 상태를 확인하지 못하면 탈퇴 버튼을 보여주지 않는다', () => {
    mockUseMySubscription.mockReturnValue({ data: undefined, isLoading: false, error: { status: 500 }, mutate: jest.fn() })
    render(<WithdrawPage />)

    expect(screen.getByRole('alert')).toHaveTextContent('구독 상태를 확인하지 못했습니다')
    expect(screen.queryByRole('button', { name: '탈퇴하기' })).not.toBeInTheDocument()
  })

  it.each([
    ['PAYMENT_IN_PROGRESS', '진행 중인 결제가 있어'],
    ['WITHDRAWAL_SUBSCRIPTION_ACTIVE', '구독을 먼저 해지해 주세요'],
    ['INTERNAL_ERROR', '탈퇴하지 못했습니다. 잠시 뒤'],
  ])('탈퇴가 %s로 실패하면 이유를 보여주고 로그인 상태를 유지한다', async (code, text) => {
    mockWithdraw.mockRejectedValue(new ApiError(409, code, '서버 문구'))
    render(<WithdrawPage />)
    confirmAndSubmit()

    expect(await screen.findByRole('alert')).toHaveTextContent(text)
    expect(mockMutateCache).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: '탈퇴하기' })).toBeEnabled()
  })

  it('로그인하지 않았으면 첫 화면으로 보낸다', () => {
    mockUseAuth.mockReturnValue({ authStatus: 'anonymous', user: null })
    render(<WithdrawPage />)

    expect(mockReplace).toHaveBeenCalledWith('/')
  })
})
