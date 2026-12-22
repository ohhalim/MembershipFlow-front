import { formatPrice, formatPriceCompact, formatPriceExact, formatCollectedAt, formatChangeRate, changeRateColor, formatMembershipType, daysSince, isStale, formatStaleness, formatWon, formatAmount, discountedPrice } from '../utils'

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
}

describe('daysSince / isStale / formatStaleness', () => {
  it('daysSince는 경과 일수를 반환한다', () => {
    expect(daysSince(daysAgoIso(3))).toBe(3)
  })
  it('14일 미만이면 stale이 아니다', () => {
    expect(isStale(daysAgoIso(13))).toBe(false)
  })
  it('14일 이상이면 stale이다', () => {
    expect(isStale(daysAgoIso(14))).toBe(true)
  })
  it('오늘 갱신이면 "오늘 갱신"을 반환한다', () => {
    expect(formatStaleness(daysAgoIso(0))).toBe('오늘 갱신')
  })
  it('자정이 지나면 24시간이 안 됐어도 어제 수집으로 센다', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-23T04:00:00+09:00'))
    expect(formatStaleness('2026-12-22T07:00:06.123')).toBe('1일 전 갱신')
    jest.setSystemTime(new Date('2026-12-23T07:30:00+09:00'))
    expect(formatStaleness('2026-12-23T07:00:06')).toBe('오늘 갱신')
    jest.useRealTimers()
  })
  it('stale 아니면 "N일 전 갱신"을 반환한다', () => {
    expect(formatStaleness(daysAgoIso(5))).toBe('5일 전 갱신')
  })
  it('stale이면 "N일간 갱신 안됨"을 반환한다', () => {
    expect(formatStaleness(daysAgoIso(20))).toBe('20일간 갱신 안됨')
  })
})

describe('formatPrice', () => {
  it('억 + 만원 형식으로 반환한다', () => {
    expect(formatPrice(250_000_000)).toBe('2억 5,000만원')
  })
  it('억 단위만 있을 때', () => {
    expect(formatPrice(200_000_000)).toBe('2억')
  })
  it('만원 단위만 있을 때', () => {
    expect(formatPrice(5_000_000)).toBe('500만원')
  })
})

describe('formatPriceCompact', () => {
  it('1억 이상은 소수점 1자리 억 단위', () => {
    expect(formatPriceCompact(250_000_000)).toBe('2.5억')
  })
  it('소수점이 .0이면 생략한다', () => {
    expect(formatPriceCompact(200_000_000)).toBe('2억')
  })
  it('1억 미만은 만원 단위', () => {
    expect(formatPriceCompact(9_000_000)).toBe('900만')
  })
})

describe('formatPriceExact', () => {
  it.each([
    [1_045_000_000, '10억 4,500만'],
    [1_050_000_000, '10억 5,000만'],
    [2_700_000_000, '27억'],
    [88_000_000, '8,800만'],
  ])('%d원을 반올림하지 않고 %s으로 표시한다', (price, expected) => {
    expect(formatPriceExact(price)).toBe(expected)
  })
})

describe('formatCollectedAt', () => {
  it.each([
    ['2026-12-22T07:00:11', '12월 22일 오전 7시 수집'],
    ['2026-01-05T00:10:00', '1월 5일 오전 12시 수집'],
    ['2026-01-05T12:10:00', '1월 5일 오후 12시 수집'],
    ['2026-01-05T19:10:00', '1월 5일 오후 7시 수집'],
  ])('%s를 %s으로 표시한다', (value, expected) => {
    expect(formatCollectedAt(value)).toBe(expected)
  })

  it('시각이 없는 값은 표시하지 않는다', () => {
    expect(formatCollectedAt('2026-07-08')).toBeNull()
  })
})

describe('formatChangeRate', () => {
  it('양수는 ▲ 기호', () => {
    expect(formatChangeRate(2.5)).toBe('▲ 2.5%')
  })
  it('음수는 ▼ 기호', () => {
    expect(formatChangeRate(-1.2)).toBe('▼ 1.2%')
  })
  it('0은 기호 없음', () => {
    expect(formatChangeRate(0)).toBe('0.0%')
  })
})

describe('changeRateColor', () => {
  it('양수는 빨강', () => {
    expect(changeRateColor(1)).toBe('text-red-600')
  })
  it('음수는 파랑', () => {
    expect(changeRateColor(-1)).toBe('text-blue-600')
  })
  it('0은 회색', () => {
    expect(changeRateColor(0)).toBe('text-gray-500')
  })
})

describe('formatMembershipType', () => {
  it.each([
    ['REGULAR', '일반'],
    ['WEEKDAY', '주중'],
    ['WEEKEND', '주말'],
    ['FAMILY', '가족'],
    ['INDIVIDUAL', '개인'],
    ['CORPORATE', '법인'],
    ['SHAREHOLDER', '주주'],
    ['PREFERRED', '우대'],
    ['MALE', '남자'],
    ['FEMALE', '여자'],
  ])('%s → %s', (value, expected) => {
    expect(formatMembershipType(value)).toBe(expected)
  })

  it('미지의 값은 그대로 반환한다', () => {
    expect(formatMembershipType('UNKNOWN_TYPE')).toBe('UNKNOWN_TYPE')
  })

  it('null/undefined는 빈 문자열을 반환한다', () => {
    expect(formatMembershipType(null)).toBe('')
    expect(formatMembershipType(undefined)).toBe('')
  })
})

describe('formatWon / discountedPrice', () => {
  it('원 단위 금액을 천 단위 구분 기호와 함께 표시한다', () => {
    expect(formatWon(9000)).toBe('9,000원')
    expect(formatWon(81000)).toBe('81,000원')
  })

  it('할인율을 적용한 금액을 백엔드와 같은 내림 규칙으로 계산한다', () => {
    expect(discountedPrice(10000, 10)).toBe(9000)
    expect(discountedPrice(90000, 10)).toBe(81000)
    expect(discountedPrice(9999, 10)).toBe(9000)
  })
})

describe('formatAmount', () => {
  it.each([
    [1_045_000_000, '10억 4,500만원'],
    [30_000, '3만원'],
    [7_500, '7,500원'],
    [1_045_001_000, '1,045,001,000원'],
  ])('%d원을 금액이 바뀌지 않게 %s으로 표시한다', (amount, expected) => {
    expect(formatAmount(amount)).toBe(expected)
  })
})
