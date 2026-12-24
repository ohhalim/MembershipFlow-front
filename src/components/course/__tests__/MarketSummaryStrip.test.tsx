import { render, screen, waitFor } from '@testing-library/react'
import { SWRConfig } from 'swr'
import { MarketSummaryStrip } from '../MarketSummaryStrip'
import type { MarketSummary } from '@/lib/types'

const mockGetSummary = jest.fn()
jest.mock('@/lib/api/courses', () => ({
  coursesApi: {
    getSummary: () => mockGetSummary(),
  },
}))

function setSummary(summary: MarketSummary) {
  mockGetSummary.mockResolvedValue(summary)
}

// 각 렌더마다 새 SWR 캐시를 제공해 테스트 간 캐시 누수를 막는다
function renderStrip() {
  return render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <MarketSummaryStrip />
    </SWRConfig>,
  )
}

describe('MarketSummaryStrip', () => {
  beforeEach(() => {
    mockGetSummary.mockReset()
  })

  it('오늘 갱신한 종목 수와 비교 가능한 종목 수를 표시한다', async () => {
    setSummary({ updatedToday: 448, risers: 0, fallers: 0, comparedCourses: 62, maxSpreadRate: 900.0 })
    renderStrip()

    expect(await screen.findByText('62')).toBeInTheDocument()
    expect(screen.getByText('8개 거래소 비교')).toBeInTheDocument()
    expect(screen.getByText(/2곳 이상 비교/)).toHaveTextContent('2곳 이상 비교 62개')
    expect(screen.getByText(/오늘 시세 갱신/)).toHaveTextContent('오늘 시세 갱신 448개')
    // 최대 격차율은 개별 소스 데이터 오류가 지배적이라 헤드라인에 노출하지 않음
    expect(screen.queryByText(/최대 격차/)).not.toBeInTheDocument()
    // 상승/하락은 헤드라인에서 제거됨
    expect(screen.queryByText(/상승/)).not.toBeInTheDocument()
    expect(screen.queryByText(/하락/)).not.toBeInTheDocument()
  })

  it('오늘 갱신한 종목이 아직 없으면 0개 대신 갱신 시각을 안내한다', async () => {
    setSummary({ updatedToday: 0, risers: 0, fallers: 0, comparedCourses: 62, maxSpreadRate: 900.0 })
    renderStrip()

    expect(await screen.findByText('매일 오전 7시 갱신')).toBeInTheDocument()
    expect(screen.queryByText(/오늘 시세 갱신/)).not.toBeInTheDocument()
  })

  it('스프레드 필드가 없으면 기존 업데이트/상승/하락 폴백을 표시한다', async () => {
    setSummary({ updatedToday: 132, risers: 3, fallers: 5 })
    renderStrip()

    expect(await screen.findByText('132')).toBeInTheDocument()
    expect(screen.getByText('8개 거래소 비교 중')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
    expect(screen.getByText(/상승/)).toBeInTheDocument()
    expect(screen.getByText(/하락/)).toBeInTheDocument()
    expect(screen.queryByText(/2곳 이상 비교/)).not.toBeInTheDocument()
  })
  it('기다리는 동안 자리를 잡아 두고 받지 못하면 비운다', async () => {
    mockGetSummary.mockRejectedValue(new Error('network'))
    const { container } = renderStrip()

    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')
    await waitFor(() => expect(container).toBeEmptyDOMElement())
  })
})
