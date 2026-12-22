import { fireEvent, render, screen } from '@testing-library/react'
import ProfilePage from '../page'

const mockReplace = jest.fn()
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: mockReplace }) }))

const mockUseAuth = jest.fn()
jest.mock('@/lib/auth', () => ({ useAuth: () => mockUseAuth() }))

const mockUseProfile = jest.fn()
jest.mock('@/lib/hooks/useProfile', () => ({ useProfile: (enabled: boolean) => mockUseProfile(enabled) }))

const profile = {
  name: '홍길동',
  email: 'test@example.com',
  profileImageUrl: 'https://example.com/photo.png',
  provider: 'GOOGLE',
  joinedAt: '2026-06-27T15:30:00',
}

describe('ProfilePage', () => {
  beforeEach(() => {
    mockReplace.mockClear()
    mockUseAuth.mockReturnValue({ authStatus: 'authenticated' })
    mockUseProfile.mockReturnValue({ data: profile })
  })

  it('이름, 이메일, 로그인 방법, 가입일을 보여준다', () => {
    render(<ProfilePage />)

    expect(screen.getByRole('heading', { name: '프로필' })).toBeInTheDocument()
    expect(screen.getByText('홍길동')).toBeInTheDocument()
    expect(screen.getByText('test@example.com')).toBeInTheDocument()
    expect(screen.getByText('Google')).toBeInTheDocument()
    expect(screen.getByText('2026년 6월 27일')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'MY로 돌아가기' })).toHaveAttribute('href', '/my')
    expect(screen.getByRole('link', { name: '회원 탈퇴' })).toHaveAttribute('href', '/my/withdraw')
  })

  it('사진을 불러오지 못하면 이름 첫 글자를 보여준다', () => {
    const { container } = render(<ProfilePage />)
    fireEvent.error(container.querySelector('img')!)

    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByText('홍')).toBeInTheDocument()
  })

  it('조회가 실패하면 다시 시도할 수 있다', () => {
    const mutate = jest.fn()
    mockUseProfile.mockReturnValue({ data: undefined, error: new Error('500'), mutate })
    render(<ProfilePage />)

    expect(screen.getByRole('alert')).toHaveTextContent('프로필을 불러오지 못했습니다')
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(mutate).toHaveBeenCalled()
  })

  it('로그인하지 않았으면 조회하지 않고 첫 화면으로 보낸다', () => {
    mockUseAuth.mockReturnValue({ authStatus: 'anonymous' })
    mockUseProfile.mockReturnValue({ data: undefined })
    render(<ProfilePage />)

    expect(mockUseProfile).toHaveBeenCalledWith(false)
    expect(mockReplace).toHaveBeenCalledWith('/')
  })
})
