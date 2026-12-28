import { render, screen } from '@testing-library/react'

const updatedAt = '2026-12-28T07:00:00'
const mockCourse = {
  id: 22, name: '뉴코리아', region: '경기', category: 'GOLF' as const,
  membershipType: 'FEMALE', latestPrice: 490_000_000, changeRate: null, updatedAt,
  sources: [
    { sourceName: '프리미엄회원권', price: 300_000_000, updatedAt, isLowest: false, needsCheck: true },
    { sourceName: '동아골프', price: 520_000_000, updatedAt, isLowest: false, needsCheck: false },
    { sourceName: '동부회원권', price: 490_000_000, updatedAt, isLowest: true, needsCheck: false },
  ],
}

jest.mock('next/navigation', () => ({
  useParams: () => ({ id: '22' }),
  useRouter: () => ({ back: jest.fn() }),
}))
jest.mock('recharts', () => ({
  LineChart: () => null,
  Line: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
  CartesianGrid: () => null,
  ResponsiveContainer: () => null,
}))
jest.mock('@/lib/hooks/useCourses', () => ({
  useCourseDetail: () => ({ data: mockCourse, isLoading: false }),
  usePriceHistory: () => ({ data: [], isLoading: false }),
}))

it('상세는 확인이 필요한 가격을 마지막에 두고 최저가와 구분해 표시한다', async () => {
  const { default: Page } = await import('../page')
  render(<Page />)

  expect(screen.getByText('현재 최저가 (동부회원권)')).toBeInTheDocument()
  expect(screen.getByText('최저').parentElement).toHaveTextContent('동부회원권')
  expect(screen.getByText('확인 필요').parentElement).toHaveTextContent('프리미엄회원권')
  expect(screen.getAllByText(/^(동부회원권|동아골프|프리미엄회원권)$/).map((el) => el.textContent)).toEqual([
    '동부회원권',
    '동아골프',
    '프리미엄회원권',
  ])
  expect(screen.getByText(/프리미엄회원권 시세는 다른 거래소보다 39% 낮아/)).toBeInTheDocument()
})
