import { render, screen } from '@testing-library/react'
import { CourseSummaryLine } from '../CourseSummaryLine'

describe('CourseSummaryLine', () => {
  it('지역과 회원 구분과 분양가를 한 줄로 표시한다', () => {
    render(<CourseSummaryLine name="오펠프리미엄(19000)" region="경북" membershipType="REGULAR" />)
    expect(screen.getByText('경북, 일반, 프리미엄, 분양가 1.9억')).toBeInTheDocument()
  })

  it('표시할 정보가 없으면 빈 줄을 남기지 않는다', () => {
    const { container } = render(<CourseSummaryLine name="해운대" region={null} />)
    expect(container).toBeEmptyDOMElement()
  })
})
