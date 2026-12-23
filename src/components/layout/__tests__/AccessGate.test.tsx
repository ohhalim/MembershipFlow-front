import { fireEvent, render, screen } from '@testing-library/react'
import { AccessGateProvider, ProtectedNavLink } from '../AccessGate'

const mockUseAuth = jest.fn()
jest.mock('@/lib/auth', () => ({
  useAuth: () => mockUseAuth(),
}))

function renderLink() {
  return render(
    <AccessGateProvider>
      <ProtectedNavLink
        href="/watchlist"
        label="관심"
        active={false}
        className="nav-link"
      >
        관심
      </ProtectedNavLink>
    </AccessGateProvider>,
  )
}

describe('AccessGate', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({ authStatus: 'authenticated', isAuthenticated: true })
  })

  it('비로그인 메뉴 클릭을 막고 로그인 안내를 표시한다', () => {
    mockUseAuth.mockReturnValue({ authStatus: 'anonymous', isAuthenticated: false })

    renderLink()
    fireEvent.click(screen.getByRole('link', { name: '관심' }))

    expect(screen.getByRole('status')).toHaveTextContent('로그인이 필요해요')
    expect(screen.getByRole('link', { name: '로그인하기' })).toHaveAttribute('href', '/login')
  })

  it('로그인 확인이 실패하면 로그인이 필요하다고 안내하지 않는다', () => {
    mockUseAuth.mockReturnValue({ authStatus: 'unavailable', isAuthenticated: false })

    renderLink()
    fireEvent.click(screen.getByRole('link', { name: '관심' }))

    expect(screen.getByRole('status')).toHaveTextContent('로그인 상태를 확인하지 못했습니다')
    expect(screen.queryByRole('link', { name: '로그인하기' })).not.toBeInTheDocument()
  })

  it('로그인한 회원은 구독과 관계없이 원래 메뉴로 이동할 수 있다', () => {
    renderLink()

    const link = screen.getByRole('link', { name: '관심' })
    fireEvent.click(link)

    expect(link).toHaveAttribute('href', '/watchlist')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
