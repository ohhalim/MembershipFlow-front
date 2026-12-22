import { annualPlanSaving } from '../planSaving'

const monthly = { billingCycle: 'MONTHLY' as const, price: 10_000 }
const annual = { billingCycle: 'ANNUAL' as const, price: 90_000 }

describe('annualPlanSaving', () => {
  it('월간 요금 12번과 비교해 월 환산액과 절약액을 알려 준다', () => {
    expect(annualPlanSaving(annual, [monthly, annual])).toBe('월 7,500원, 1년에 3만원 절약')
  })

  it.each([
    ['월간 상품', monthly, [monthly, annual]],
    ['비교할 월간 상품이 없는 경우', annual, [annual]],
    ['상품을 불러오지 못한 경우', annual, undefined],
    ['연간이 더 싸지 않은 경우', { ...annual, price: 120_000 }, [monthly]],
  ])('%s에는 표시하지 않는다', (_, plan, plans) => {
    expect(annualPlanSaving(plan, plans)).toBeNull()
  })
})
