import { fireEvent, render, screen } from '@testing-library/react'
import { ApiError } from '@/lib/api/client'
import CourseDetailPage from '../page'

const mockPush = jest.fn()
jest.mock('next/navigation', () => ({
  useParams: () => ({ id: '28' }),
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: mockPush }),
}))
jest.mock('recharts', () => {
  const Empty = () => null
  return {
    LineChart: Empty, Line: Empty, XAxis: Empty, YAxis: Empty,
    Tooltip: Empty, CartesianGrid: Empty, ResponsiveContainer: Empty,
  }
})
jest.mock('@/lib/hooks/useCourses', () => ({
  useCourseDetail: () => ({
    data: {
      id: 28, name: '레이크사이드', region: '경기', category: 'GOLF', membershipType: 'REGULAR',
      latestPrice: 1_045_000_000, changeRate: 0, updatedAt: '2026-12-22T07:00:11', sources: [],
    },
    isLoading: false,
  }),
  usePriceHistory: () => ({ data: undefined, isLoading: false }),
  isNotFound: () => false,
}))

const mockUseAuth = jest.fn()
jest.mock('@/lib/auth', () => ({ useAuth: () => mockUseAuth() }))

const mockAdd = jest.fn()
const mockRemove = jest.fn()
const mockWatchlist = jest.fn()
jest.mock('@/lib/hooks/useWatchlist', () => ({
  useWatchlist: () => ({ data: mockWatchlist(), add: mockAdd, remove: mockRemove }),
}))

describe('상세 화면의 관심 종목 버튼', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    sessionStorage.clear()
    mockUseAuth.mockReturnValue({ isAuthenticated: true, isLoading: false })
    mockWatchlist.mockReturnValue([])
  })

  it('추가에 성공하면 결과를 알린다', async () => {
    mockAdd.mockResolvedValue({})
    render(<CourseDetailPage />)
    fireEvent.click(screen.getByRole('button', { name: '관심 종목에 추가' }))

    expect(await screen.findByText('관심 종목에 추가했습니다.')).toBeInTheDocument()
    expect(mockAdd).toHaveBeenCalledWith({ courseId: 28, targetPrice: null, alertYn: false })
  })

  it('무료 한도를 넘으면 이유와 구독 상품을 안내한다', async () => {
    mockAdd.mockRejectedValue(new ApiError(403, 'WATCHLIST_LIMIT_EXCEEDED', '한도 초과'))
    render(<CourseDetailPage />)
    fireEvent.click(screen.getByRole('button', { name: '관심 종목에 추가' }))

    expect(await screen.findByText(/관심 종목을 5개까지 등록할 수 있습니다/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '구독 상품 보기' })).toHaveAttribute('href', '/pricing')
  })

  it.each([
    ['추가', [], '관심 종목에 추가하지 못했습니다'],
    ['삭제', [{ id: 7, courseId: 28 }], '관심 종목에서 삭제하지 못했습니다'],
  ])('%s가 실패하면 이유를 알리고 버튼을 다시 누를 수 있다', async (action, watchlist, message) => {
    mockWatchlist.mockReturnValue(watchlist)
    mockAdd.mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', '서버 오류'))
    mockRemove.mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', '서버 오류'))
    render(<CourseDetailPage />)
    const button = screen.getByRole('button', { name: new RegExp(`관심 종목.*${action}`) })
    fireEvent.click(button)

    expect(await screen.findByText(new RegExp(message))).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '구독 상품 보기' })).not.toBeInTheDocument()
    expect(button).toBeEnabled()
  })

  it('비로그인이면 돌아올 상세 주소를 기억하고 로그인으로 보낸다', () => {
    mockUseAuth.mockReturnValue({ isAuthenticated: false, isLoading: false })
    render(<CourseDetailPage />)
    fireEvent.click(screen.getByRole('button', { name: '관심 종목에 추가' }))

    expect(mockPush).toHaveBeenCalledWith('/login')
    expect(sessionStorage.getItem('membershipflow_post_login_path')).toBe('/courses/28')
  })
})
