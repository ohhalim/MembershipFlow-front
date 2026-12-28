import { render, screen } from '@testing-library/react'
import { CourseCard } from '../CourseCard'
import type { Course } from '@/lib/types'

const mockCourse: Course = {
  id: 1,
  name: '레이크사이드CC',
  region: '경기',
  category: 'GOLF',
  membershipType: '주말회원',
  latestPrice: 250_000_000,
  changeRate: 2.5,
  updatedAt: '2026-06-24T10:00:00',
}

describe('CourseCard', () => {
  it('종목명과 지역을 렌더링한다', () => {
    render(<CourseCard course={mockCourse} />)
    expect(screen.getByText('레이크사이드CC')).toBeInTheDocument()
    expect(screen.getByText('지역')).toBeInTheDocument()
    expect(screen.getByText('경기')).toBeInTheDocument()
    expect(screen.getByText('구분')).toBeInTheDocument()
    expect(screen.getByText('주말회원')).toBeInTheDocument()
  })

  it('메타 라벨과 값의 크기·간격을 구분한다', () => {
    render(<CourseCard course={mockCourse} />)

    expect(screen.getByText('지역')).toHaveClass('text-xs')
    expect(screen.getByText('경기')).toHaveClass('text-xs')
    expect(screen.getByText('지역').parentElement).toHaveClass('gap-2.5')
    expect(screen.getByText('구분').parentElement).toHaveClass('gap-2.5')
  })

  it('가격을 반올림하지 않고 렌더링한다', () => {
    render(<CourseCard course={mockCourse} />)
    expect(screen.getByText('2억 5,000만')).toBeInTheDocument()
  })

  it('소수점 한 자리에서 같아지는 두 가격을 구분해 표시한다', () => {
    render(
      <CourseCard
        course={{
          ...mockCourse,
          sourcePrices: [
            { source: '동아골프', price: 1_045_000_000 },
            { source: '회원권SEARCH', price: 1_050_000_000 },
          ],
        }}
      />,
    )
    expect(screen.getByText('10억 4,500만')).toBeInTheDocument()
    expect(screen.getByText('10억 5,000만')).toBeInTheDocument()
    expect(screen.queryByText(/낮은 시세입니다/)).not.toBeInTheDocument()
  })

  it('최저가가 다른 거래소보다 크게 낮으면 확인을 안내한다', () => {
    render(
      <CourseCard
        course={{
          ...mockCourse,
          sourcePrices: [
            { source: '동아골프', price: 97_000_000 },
            { source: '동부회원권', price: 160_000_000 },
          ],
        }}
      />,
    )
    expect(
      screen.getByText('다른 거래소보다 39% 낮은 시세입니다. 거래소에 먼저 확인해 보세요.'),
    ).toBeInTheDocument()
  })

  it('확인이 필요한 가격은 최저가와 가격 차이에서 빼고 따로 표시한다', () => {
    render(
      <CourseCard
        course={{
          ...mockCourse,
          latestPrice: 490_000_000,
          sourcePrices: [
            { source: '프리미엄회원권', price: 300_000_000, needsCheck: true },
            { source: '동부회원권', price: 490_000_000, needsCheck: false },
            { source: '동아골프', price: 520_000_000, needsCheck: false },
          ],
        }}
      />,
    )
    const lowest = screen.getByText('2개 거래소 중 최저가').parentElement
    expect(lowest).toHaveTextContent('동부회원권')
    expect(lowest).toHaveTextContent('4억 9,000만')
    expect(screen.getByText('3,000만원')).toBeInTheDocument()
    expect(screen.getByText('확인 필요').parentElement).toHaveTextContent('프리미엄회원권 3억')
    expect(
      screen.getByText(
        '프리미엄회원권 시세는 다른 거래소보다 39% 낮아 최저가에서 뺐습니다. 거래소에 먼저 확인해 보세요.',
      ),
    ).toBeInTheDocument()
  })

  it('최저가와 기준이 다른 등락률은 목록에 표시하지 않는다', () => {
    render(<CourseCard course={mockCourse} />)
    expect(screen.queryByText('▲ 2.5%')).not.toBeInTheDocument()
  })

  it('가격 정보가 없으면 시세 없음과 이유를 표시한다', () => {
    render(<CourseCard course={{ ...mockCourse, latestPrice: null, changeRate: null }} />)
    expect(screen.getByText('시세 없음')).toBeInTheDocument()
    expect(screen.getByText('최근 확인된 시세가 없습니다')).toBeInTheDocument()
    expect(screen.queryByText(/준비 중/)).not.toBeInTheDocument()
  })

  it('종목 상세 페이지로 이동하는 링크를 가진다', () => {
    render(<CourseCard course={mockCourse} />)
    expect(screen.getByRole('link')).toHaveAttribute('href', '/courses/1')
  })

  it('거래소가 2곳 이상이면 최저가 거래소와 나머지 가격을 분리해 표시한다', () => {
    render(
      <CourseCard
        course={{
          ...mockCourse,
          sourcePrices: [
            { source: '동아골프', price: 250_000_000 },
            { source: '동부회원권', price: 240_000_000 },
          ],
        }}
      />,
    )
    expect(screen.getByLabelText('거래소별 가격 비교')).toBeInTheDocument()
    expect(screen.getByText('2개 거래소 중 최저가')).toBeInTheDocument()
    expect(screen.getByText('동부회원권')).toBeInTheDocument()
    expect(screen.getByText('동아골프')).toBeInTheDocument()
    expect(screen.getByText('1,000만원')).toBeInTheDocument()
  })

  it('거래소가 1곳이면 최저가로 과장하지 않고 확인 시세로 표시한다', () => {
    render(
      <CourseCard
        course={{ ...mockCourse, sourcePrices: [{ source: '동아골프', price: 250_000_000 }] }}
      />,
    )
    expect(screen.getByText('확인 시세')).toBeInTheDocument()
    expect(screen.getByText('동아골프')).toBeInTheDocument()
    expect(screen.getByText('비교 가능한 거래소가 1곳뿐입니다')).toBeInTheDocument()
  })

  it('숫자 tier를 제목에서 분리해 단위가 있는 보조정보로 표시한다', () => {
    render(
      <CourseCard
        course={{ ...mockCourse, name: '휘닉스파크(8500)', region: '', membershipType: 'REGULAR' }}
      />,
    )

    expect(screen.getByText('휘닉스파크')).toBeInTheDocument()
    expect(screen.queryByText('휘닉스파크(8500)')).not.toBeInTheDocument()
    expect(screen.getByText('일반 회원권')).toBeInTheDocument()
    expect(screen.getByText('분양가')).toBeInTheDocument()
    expect(screen.getByText('8,500만')).toBeInTheDocument()
  })

  it('이름에 붙은 회원 구분을 제목에서 분리하고 중복 표시하지 않는다', () => {
    render(
      <CourseCard
        course={{ ...mockCourse, name: '에딘버러주중가족', region: '', membershipType: 'WEEKDAY' }}
      />,
    )

    expect(screen.getByText('에딘버러')).toBeInTheDocument()
    expect(screen.getByText('주중 가족')).toBeInTheDocument()
  })
})
