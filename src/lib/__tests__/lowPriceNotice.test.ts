import { LOW_PRICE_NOTICE_RATE, lowPriceNotice } from '../lowPriceNotice'

describe('lowPriceNotice', () => {
  it('최저가가 두 번째 가격보다 기준 이상 낮으면 비율과 함께 안내한다', () => {
    expect(lowPriceNotice([160_000_000, 97_000_000, 165_000_000])).toBe(
      '다른 거래소보다 39% 낮은 시세입니다. 거래소에 먼저 확인해 보세요.',
    )
  })

  it('기준과 정확히 같은 차이부터 안내한다', () => {
    const second = 100_000_000
    const lowest = second * (1 - LOW_PRICE_NOTICE_RATE / 100)

    expect(lowPriceNotice([second, lowest])).toContain(`${LOW_PRICE_NOTICE_RATE}% 낮은`)
    expect(lowPriceNotice([second, lowest + 1_000_000])).toBeNull()
  })

  it('비교할 거래소가 없으면 안내하지 않는다', () => {
    expect(lowPriceNotice([])).toBeNull()
    expect(lowPriceNotice([97_000_000])).toBeNull()
  })
})
