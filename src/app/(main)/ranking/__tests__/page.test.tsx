import { render, screen, fireEvent } from '@testing-library/react'
import RankingPage from '../page'

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }))

const mockRanking = [
  { rank: 1, courseId: 1, courseName: '서울 CC', region: '서울', latestPrice: 250000000, changeRate: 8.2 },
  { rank: 2, courseId: 2, courseName: '제주 CC', region: '제주', latestPrice: 180000000, changeRate: 5.1 },
  { rank: 3, courseId: 3, courseName: '부산 CC', region: '부산', latestPrice: 120000000, changeRate: 3.4 },
]

const mockUseRankingInfinite = jest.fn()
jest.mock('@/lib/hooks/useCourses', () => ({
  useRankingInfinite: (...args: unknown[]) => mockUseRankingInfinite(...args),
}))

describe('RankingPage', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/ranking')
    mockUseRankingInfinite.mockReturnValue({
      items: mockRanking,
      isLoading: false,
      isLoadingMore: false,
      hasMore: false,
      loadMore: jest.fn(),
      total: mockRanking.length,
    })
  })

  it('랭킹 목록을 렌더링한다', () => {
    render(<RankingPage />)
    expect(screen.getByText('서울 CC')).toBeInTheDocument()
    expect(screen.getByText('제주 CC')).toBeInTheDocument()
  })

  it('같은 골프장의 다른 상품을 구분할 수 있게 상품 정보를 표시한다', () => {
    mockUseRankingInfinite.mockReturnValue({
      items: [
        { ...mockRanking[0], courseName: '오펠(14,000)', region: null, membershipType: 'REGULAR' },
        { ...mockRanking[1], courseName: '오펠프리미엄(19000)', region: null, membershipType: 'PREFERRED' },
      ],
      isLoading: false, isLoadingMore: false, hasMore: false, loadMore: jest.fn(), total: 2,
    })
    render(<RankingPage />)
    expect(screen.getAllByText('오펠')).toHaveLength(2)
    expect(screen.getByText('일반, 분양가 1.4억')).toBeInTheDocument()
    expect(screen.getByText('우대, 프리미엄, 분양가 1.9억')).toBeInTheDocument()
  })

  it('상승/하락 탭을 렌더링한다', () => {
    render(<RankingPage />)
    expect(screen.getByRole('button', { name: /상승/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /하락/ })).toBeInTheDocument()
  })

  it('기간 탭을 렌더링한다', () => {
    render(<RankingPage />)
    expect(screen.queryByRole('button', { name: '1일' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '7일' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '30일' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '90일' })).toBeInTheDocument()
    expect(mockUseRankingInfinite).toHaveBeenCalledWith('rise', 7)
  })

  it('하락 탭 클릭 시 활성화된다', () => {
    render(<RankingPage />)
    const fallBtn = screen.getByRole('button', { name: /하락/ })
    fireEvent.click(fallBtn)
    expect(fallBtn).toHaveClass('bg-blue-50')
  })

  it('기간 탭 클릭 시 활성화된다', () => {
    render(<RankingPage />)
    const sevenDayBtn = screen.getByRole('button', { name: '7일' })
    fireEvent.click(sevenDayBtn)
    expect(sevenDayBtn).toHaveAttribute('aria-pressed', 'true')
  })

  it('고른 구분과 기간을 주소에 남기고 다시 열면 복원한다', () => {
    const { unmount } = render(<RankingPage />)
    fireEvent.click(screen.getByRole('button', { name: /하락/ }))
    fireEvent.click(screen.getByRole('button', { name: '30일' }))
    expect(window.location.search).toBe('?type=fall&period=30')
    unmount()

    render(<RankingPage />)
    expect(mockUseRankingInfinite).toHaveBeenLastCalledWith('fall', 30)
    expect(screen.getByRole('button', { name: '30일' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('요청이 실패하면 데이터 없음 대신 오류와 재시도를 표시한다', () => {
    const retry = jest.fn()
    mockUseRankingInfinite.mockReturnValue({
      items: [], isLoading: false, isLoadingMore: false, hasMore: false,
      loadMore: jest.fn(), error: new Error('500'), retry, total: 0,
    })
    render(<RankingPage />)

    expect(screen.getByRole('alert')).toHaveTextContent('시세를 불러오지 못했습니다')
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(retry).toHaveBeenCalled()
  })

  it('로딩 중 스켈레톤을 표시한다', () => {
    mockUseRankingInfinite.mockReturnValue({
      items: [],
      isLoading: true,
      isLoadingMore: false,
      hasMore: false,
      loadMore: jest.fn(),
      total: 0,
    })
    const { container } = render(<RankingPage />)
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)
  })
})
