import { act, render, screen, fireEvent } from '@testing-library/react'
import HomePage from '../home/page'

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }))

// 비로그인 상태 고정 — LoginBanner 노출 여부가 네트워크(fetchMe)에 좌우되지 않게 한다
const mockUseAuth = jest.fn()
jest.mock('@/lib/auth', () => ({
  useAuth: () => mockUseAuth(),
}))

jest.mock('@/components/attendance/AttendancePopup', () => ({ AttendancePopup: () => null }))

const mockCourses = [
  { id: 1, name: '서울 CC', region: '서울', category: 'GOLF' as const, membershipType: '개인', latestPrice: 250000000, changeRate: 2.5, updatedAt: '2024-01-01' },
  { id: 2, name: '하이원 콘도', region: '강원', category: 'CONDO' as const, membershipType: '가족', latestPrice: 50000000, changeRate: -1.2, updatedAt: '2024-01-01' },
]

const mockUseCourseList = jest.fn()
jest.mock('@/lib/hooks/useCourses', () => ({
  useCourseList: (...args: unknown[]) => mockUseCourseList(...args),
}))

jest.mock('@/lib/api/courses', () => ({
  coursesApi: {
    getSummary: jest
      .fn()
      .mockResolvedValue({ updatedToday: 132, risers: 3, fallers: 5, comparedCourses: 62, maxSpreadRate: 900 }),
  },
}))

const defaultReturn = {
  courses: mockCourses,
  isLoading: false,
  isLoadingMore: false,
  hasMore: false,
  loadMore: jest.fn(),
  error: undefined as unknown,
  retry: jest.fn(),
  total: 2,
}

beforeAll(() => {
  global.IntersectionObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof IntersectionObserver
})

describe('HomePage', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    window.history.replaceState(null, '', '/home')
    mockUseCourseList.mockReturnValue(defaultReturn)
    mockUseAuth.mockReturnValue({
      user: null, isAuthenticated: false, isLoading: false, authStatus: 'anonymous', logout: jest.fn(),
    })
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('최저가 찾기 중심의 홈 제목과 비교 범위를 표시한다', () => {
    render(<HomePage />)

    expect(screen.getByRole('heading', { name: '골프 회원권 최저가 찾기' })).toBeInTheDocument()
    expect(screen.getByText('8개 회원권 거래소 시세 한눈에 비교')).toBeInTheDocument()
  })

  it('중앙 목록의 비교 기준을 명시한다', () => {
    render(<HomePage />)

    expect(screen.getByRole('heading', { name: '회원권 최저가 비교' })).toBeInTheDocument()
    expect(screen.getByText('거래소별 최신 시세 기준')).toBeInTheDocument()
    expect(screen.getByText('가장 낮은 거래소')).toBeInTheDocument()
    expect(screen.getByText('거래소별 가격 비교')).toBeInTheDocument()
  })

  it('종목 목록을 렌더링한다', () => {
    render(<HomePage />)
    expect(screen.getByText('서울 CC')).toBeInTheDocument()
    expect(screen.getByText('하이원 콘도')).toBeInTheDocument()
  })

  it('검색창을 렌더링한다', () => {
    render(<HomePage />)
    expect(screen.getByPlaceholderText(/검색/)).toBeInTheDocument()
  })

  it('검색어는 마지막 입력 300ms 후 목록 요청에 반영된다', () => {
    render(<HomePage />)

    fireEvent.change(screen.getByPlaceholderText(/검색/), { target: { value: '송도CC' } })
    expect(mockUseCourseList).toHaveBeenLastCalledWith(
      expect.objectContaining({ keyword: '' }),
    )

    act(() => jest.advanceTimersByTime(300))
    expect(mockUseCourseList).toHaveBeenLastCalledWith(
      expect.objectContaining({ keyword: '송도CC' }),
    )
  })

  it('골프 전용 목록이므로 카테고리 탭 없이 골프 종목을 요청한다', () => {
    render(<HomePage />)
    expect(screen.getAllByRole('button', { name: '전체' })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: '골프' })).not.toBeInTheDocument()
    expect(mockUseCourseList).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: 'GOLF' }),
    )
  })

  it('구분 필터 칩을 렌더링한다', () => {
    render(<HomePage />)
    for (const label of ['일반', '우대', '남자', '여자', '주주', '주중']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
    }
  })

  it('구분 칩 클릭 시 활성화되고 membershipType이 전달된다', () => {
    render(<HomePage />)
    expect(mockUseCourseList).toHaveBeenLastCalledWith(
      expect.objectContaining({ membershipType: '' }),
    )

    const chip = screen.getByRole('button', { name: '우대' })
    fireEvent.click(chip)

    expect(chip).toHaveAttribute('aria-pressed', 'true')
    expect(mockUseCourseList).toHaveBeenLastCalledWith(
      expect.objectContaining({ membershipType: 'PREFERRED' }),
    )
  })

  it('구분 칩에서 전체 선택 시 membershipType이 비워진다', () => {
    render(<HomePage />)
    fireEvent.click(screen.getByRole('button', { name: '주주' }))
    expect(mockUseCourseList).toHaveBeenLastCalledWith(
      expect.objectContaining({ membershipType: 'SHAREHOLDER' }),
    )

    fireEvent.click(screen.getByRole('button', { name: '전체' }))
    expect(mockUseCourseList).toHaveBeenLastCalledWith(
      expect.objectContaining({ membershipType: '' }),
    )
  })

  it('검색 결과가 없으면 검색어와 다음 방법을 안내하고 지울 수 있다', () => {
    window.history.replaceState(null, '', '/home?q=없는골프장')
    mockUseCourseList.mockReturnValue({ ...defaultReturn, courses: [] })
    render(<HomePage />)

    expect(screen.getByText("'없는골프장' 검색 결과가 없습니다")).toBeInTheDocument()
    expect(screen.getByText('골프장 이름 일부만 입력해 보세요. 예: 레이크사이드')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '전체 구분에서 찾기' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '검색어 지우기' }))
    act(() => jest.advanceTimersByTime(300))

    expect(screen.getByPlaceholderText(/검색/)).toHaveValue('')
    expect(window.location.search).toBe('')
  })

  it('구분을 고른 상태에서 결과가 없으면 전체 구분에서 찾을 수 있다', () => {
    window.history.replaceState(null, '', '/home?q=88&type=WEEKDAY')
    mockUseCourseList.mockReturnValue({ ...defaultReturn, courses: [] })
    render(<HomePage />)

    fireEvent.click(screen.getByRole('button', { name: '전체 구분에서 찾기' }))

    expect(mockUseCourseList).toHaveBeenLastCalledWith(
      expect.objectContaining({ keyword: '88', membershipType: '' }),
    )
  })

  it('목록 요청이 실패하면 검색 결과 없음 대신 오류와 재시도를 표시한다', () => {
    const retry = jest.fn()
    mockUseCourseList.mockReturnValue({ ...defaultReturn, courses: [], error: new Error('500'), retry })
    render(<HomePage />)

    expect(screen.getByRole('alert')).toHaveTextContent('시세를 불러오지 못했습니다')
    expect(screen.queryByText(/검색 결과가 없습니다/)).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(retry).toHaveBeenCalled()
  })

  it('추가 목록 요청이 실패하면 받은 목록 아래에 재시도를 표시한다', () => {
    mockUseCourseList.mockReturnValue({ ...defaultReturn, error: new Error('500') })
    render(<HomePage />)

    expect(screen.getByText('서울 CC')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('목록을 더 불러오지 못했습니다')
  })

  it('주소에 있는 검색어와 구분과 정렬로 목록을 복원한다', () => {
    window.history.replaceState(null, '', '/home?q=송추&type=SHAREHOLDER&sort=price_desc')
    render(<HomePage />)

    expect(screen.getByPlaceholderText(/검색/)).toHaveValue('송추')
    expect(screen.getByRole('button', { name: '주주' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('combobox', { name: '정렬' })).toHaveValue('price_desc')
    expect(mockUseCourseList).toHaveBeenLastCalledWith(
      expect.objectContaining({ keyword: '송추', membershipType: 'SHAREHOLDER', sort: 'price_desc' }),
    )
  })

  it('바꾼 조건을 주소에 남기고 모르는 값은 기본값으로 처리한다', () => {
    window.history.replaceState(null, '', '/home?type=fall&sort=wrong')
    render(<HomePage />)
    expect(screen.getByRole('button', { name: '전체' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('combobox', { name: '정렬' })).toHaveValue('latest')

    fireEvent.click(screen.getByRole('button', { name: '우대' }))
    fireEvent.change(screen.getByRole('combobox', { name: '정렬' }), { target: { value: 'price_asc' } })
    fireEvent.change(screen.getByPlaceholderText(/검색/), { target: { value: '88' } })
    act(() => jest.advanceTimersByTime(300))

    const params = new URLSearchParams(window.location.search)
    expect(Object.fromEntries(params)).toEqual({ type: 'PREFERRED', sort: 'price_asc', q: '88' })
  })

  it('비로그인이면 로그인과 구독 상품 안내를 표시한다', () => {
    render(<HomePage />)
    expect(screen.getByText('관심 회원권이 목표가 이하이면 알려드립니다')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Google로 계속하기' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '구독 상품 보기' })).toHaveAttribute('href', '/pricing')
  })

  it('로그인 확인이 서버 오류로 실패하면 로그인 안내를 표시하지 않는다', () => {
    mockUseAuth.mockReturnValue({
      user: null, isAuthenticated: false, isLoading: false, authStatus: 'unavailable', logout: jest.fn(),
    })
    render(<HomePage />)
    expect(screen.queryByRole('button', { name: 'Google로 계속하기' })).not.toBeInTheDocument()
  })

  it('로딩 중 스켈레톤을 표시한다', () => {
    mockUseCourseList.mockReturnValue({ ...defaultReturn, courses: [], isLoading: true })
    const { container } = render(<HomePage />)
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)
  })

  it('시장 요약 스트립에 비교 가능한 종목 수를 표시한다', async () => {
    render(<HomePage />)
    expect(await screen.findByText('62')).toBeInTheDocument()
    expect(screen.getByText(/2곳 이상 비교/)).toBeInTheDocument()
    expect(screen.queryByText(/최대 격차/)).not.toBeInTheDocument()
  })
})
