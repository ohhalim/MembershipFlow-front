import { fireEvent, render, screen, within } from '@testing-library/react'

const mockRetryPriceHistory = jest.fn()
const mockUsePriceHistory = jest.fn()

const baseCourse = {
  id: 1, name: '서울 CC', region: '서울', category: 'GOLF' as const,
  membershipType: '개인', latestPrice: 250000000, changeRate: 2.5, updatedAt: '2024-01-01',
  sources: [
    { sourceName: '한국거래소', price: 245000000, updatedAt: '2024-01-01', isLowest: true },
    { sourceName: '골프시세닷컴', price: 250000000, updatedAt: '2024-01-01', isLowest: false },
  ],
}
let mockCourse: Omit<typeof baseCourse, 'latestPrice'> & { latestPrice: number | null } = baseCourse
const mockUseCourseDetail = jest.fn()
const mockRouter = { back: jest.fn(), replace: jest.fn(), push: jest.fn() }

jest.mock('next/navigation', () => ({
  useParams: () => ({ id: '1' }),
  useRouter: () => mockRouter,
}))
jest.mock('recharts', () => ({
  LineChart: ({ children }: { children: React.ReactNode }) => <div data-testid="chart">{children}</div>,
  Line: ({ dot }: { dot: unknown }) => <div data-testid="chart-line" data-dot={dot ? 'visible' : 'hidden'} />,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
  CartesianGrid: () => null,
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))
jest.mock('@/lib/hooks/useCourses', () => ({
  useCourseDetail: () => mockUseCourseDetail(),
  isNotFound: (error: { status?: number }) => error.status === 404,
  usePriceHistory: () => mockUsePriceHistory(),
}))

describe('CourseDetailPage', () => {
  beforeEach(() => {
    mockCourse = baseCourse
    jest.clearAllMocks()
    mockUseCourseDetail.mockImplementation(() => ({ data: mockCourse, isLoading: false }))
    mockUsePriceHistory.mockReturnValue({
      data: {
        interval: 'DAY',
        from: '2024-01-01',
        to: '2024-01-01',
        points: [{ date: '2024-01-01', price: 245000000 }],
        subscriptionRequired: false,
      },
      isLoading: false,
      error: undefined,
      mutate: mockRetryPriceHistory,
    })
  })

  it('종목명과 가격을 렌더링한다', async () => {
    const { default: Page } = await import('../page')
    render(<Page />)
    expect(screen.getByText('서울 CC')).toBeInTheDocument()
    expect(screen.getAllByText('2억 5,000만원').length).toBeGreaterThanOrEqual(1)
  })

  it('기간 선택 탭을 렌더링한다', async () => {
    const { default: Page } = await import('../page')
    render(<Page />)
    expect(screen.getByText('1일')).toBeInTheDocument()
    expect(screen.getByText('1개월')).toBeInTheDocument()
    expect(screen.getByText('1년')).toBeInTheDocument()
  })

  it('거래소별 시세를 렌더링한다', async () => {
    const { default: Page } = await import('../page')
    render(<Page />)
    expect(screen.getByText('한국거래소')).toBeInTheDocument()
    expect(screen.getByText('골프시세닷컴')).toBeInTheDocument()
    expect(screen.getByText('최저')).toBeInTheDocument()
  })

  it('대표 가격의 출처와 등락 기간과 수집 시각을 표시한다', async () => {
    mockCourse = { ...baseCourse, updatedAt: '2026-12-22T07:00:11' }
    const { default: Page } = await import('../page')
    render(<Page />)

    expect(screen.getByText('현재 최저가 (한국거래소)')).toBeInTheDocument()
    expect(screen.getByText(/최근 7일/)).toHaveTextContent('같은 거래소 기준 최근 7일 ▲ 2.5%')
    expect(screen.getByText('12월 22일 오전 7시 수집')).toBeInTheDocument()
    expect(
      screen.getByText('거래소가 공개한 호가입니다. 실제 거래 가격은 거래소에 확인해 주세요.'),
    ).toBeInTheDocument()
  })

  it('변동이 없으면 기간과 함께 변동 없음으로 표시한다', async () => {
    mockCourse = { ...baseCourse, changeRate: 0 }
    const { default: Page } = await import('../page')
    render(<Page />)

    expect(screen.getByText('같은 거래소 기준 최근 7일 변동 없음')).toBeInTheDocument()
  })

  it('거래소를 최저가 먼저, 나머지는 낮은 가격 순서로 표시한다', async () => {
    mockCourse = {
      ...baseCourse,
      sources: [
        { sourceName: '동부회원권', price: 1_070_000_000, updatedAt: '2024-01-01', isLowest: false },
        { sourceName: '동아골프', price: 1_045_000_000, updatedAt: '2024-01-01', isLowest: true },
        { sourceName: '회원권SEARCH', price: 1_050_000_000, updatedAt: '2024-01-01', isLowest: false },
      ],
    }
    const { default: Page } = await import('../page')
    render(<Page />)

    const list = screen.getByRole('heading', { name: '거래소별 시세' }).closest('section')!
    expect(
      within(list).getAllByText(/^(동부회원권|동아골프|회원권SEARCH)$/).map((node) => node.textContent),
    ).toEqual(['동아골프', '회원권SEARCH', '동부회원권'])
  })

  it('거래소가 1곳이면 최저가 대신 확인 시세로 표시한다', async () => {
    mockCourse = { ...baseCourse, sources: [baseCourse.sources[0]] }
    const { default: Page } = await import('../page')
    render(<Page />)

    expect(screen.getByText('확인 시세 (한국거래소)')).toBeInTheDocument()
  })

  it('최저가가 다른 거래소보다 크게 낮으면 확인을 안내한다', async () => {
    mockCourse = {
      ...baseCourse,
      sources: [
        { sourceName: '동아골프', price: 97_000_000, updatedAt: '2024-01-01', isLowest: true },
        { sourceName: '동부회원권', price: 160_000_000, updatedAt: '2024-01-01', isLowest: false },
      ],
    }
    const { default: Page } = await import('../page')
    render(<Page />)

    expect(
      screen.getByText('다른 거래소보다 39% 낮은 시세입니다. 거래소에 먼저 확인해 보세요.'),
    ).toBeInTheDocument()
  })

  it('시세가 없으면 이유를 표시하고 빈 거래소 목록을 숨긴다', async () => {
    mockCourse = { ...baseCourse, latestPrice: null, sources: [] }
    const { default: Page } = await import('../page')
    render(<Page />)

    expect(screen.getByText('최근 확인된 시세가 없습니다')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: '거래소별 시세' })).not.toBeInTheDocument()
  })

  it('없는 회원권이면 검색으로 안내하고 차트와 관심 버튼을 숨긴다', async () => {
    mockUseCourseDetail.mockReturnValue({ data: undefined, isLoading: false, error: { status: 404 } })
    const { default: Page } = await import('../page')
    render(<Page />)

    expect(screen.getByText('회원권 정보를 찾을 수 없습니다')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '회원권 검색하기' })).toHaveAttribute('href', '/home')
    expect(screen.queryByTestId('chart')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /관심 종목/ })).not.toBeInTheDocument()
  })

  it('회원권 요청이 실패하면 다시 시도할 수 있다', async () => {
    const mutate = jest.fn()
    mockUseCourseDetail.mockReturnValue({ data: undefined, isLoading: false, error: { status: 500 }, mutate })
    const { default: Page } = await import('../page')
    render(<Page />)

    expect(screen.getByRole('alert')).toHaveTextContent('회원권 정보를 불러오지 못했습니다')
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(mutate).toHaveBeenCalled()
  })

  it('돌아갈 화면이 없으면 뒤로 가기가 홈으로 이동한다', async () => {
    const length = jest.spyOn(window.history, 'length', 'get').mockReturnValue(1)
    const { default: Page } = await import('../page')
    render(<Page />)
    fireEvent.click(screen.getByRole('button', { name: '뒤로 가기' }))
    expect(mockRouter.replace).toHaveBeenCalledWith('/home')
    expect(mockRouter.back).not.toHaveBeenCalled()

    length.mockReturnValue(3)
    fireEvent.click(screen.getByRole('button', { name: '뒤로 가기' }))
    expect(mockRouter.back).toHaveBeenCalled()
    length.mockRestore()
  })

  it('차트를 렌더링한다', async () => {
    const { default: Page } = await import('../page')
    render(<Page />)
    expect(await screen.findByTestId('chart')).toBeInTheDocument()
    expect(screen.getByTestId('chart-line')).toHaveAttribute('data-dot', 'visible')
  })

  it('제한된 기간과 빈 시세를 안내한다', async () => {
    mockUsePriceHistory.mockReturnValue({
      data: {
        interval: 'DAY',
        from: '2024-01-01',
        to: '2024-01-08',
        points: [],
        subscriptionRequired: true,
      },
      isLoading: false,
      error: undefined,
      mutate: mockRetryPriceHistory,
    })

    const { default: Page } = await import('../page')
    render(<Page />)

    expect(screen.getByText(/지금 보이는 구간은 최근 7일입니다/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '구독 상품 보기' })).toHaveAttribute('href', '/pricing')
    expect(screen.getByText('선택한 기간의 시세 데이터가 없습니다.')).toBeInTheDocument()
  })

  it('시세 요청 실패 시 재시도 상태를 표시한다', async () => {
    mockUsePriceHistory.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('network'),
      mutate: mockRetryPriceHistory,
    })

    const { default: Page } = await import('../page')
    render(<Page />)

    expect(screen.getByRole('alert')).toHaveTextContent('시세를 불러오지 못했습니다.')
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument()
  })

  it('info가 없으면 골프장 정보 섹션을 렌더링하지 않는다', async () => {
    const { default: Page } = await import('../page')
    render(<Page />)
    expect(screen.queryByText('이용 요금')).not.toBeInTheDocument()
    expect(screen.queryByText('위치')).not.toBeInTheDocument()
    expect(screen.queryByText('골프장 소개')).not.toBeInTheDocument()
  })
})
