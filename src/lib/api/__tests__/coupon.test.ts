import { checkoutCoupon, couponApi, couponLastDay, type Coupon } from '../coupon'

function coupon(overrides: Partial<Coupon>): Coupon {
  return {
    id: 1,
    discountRate: 10,
    status: 'AVAILABLE',
    expiresAt: '2026-12-29T00:00:00',
    usedAt: null,
    createdAt: '2026-11-03T09:00:00',
    ...overrides,
  }
}

describe('coupon', () => {
  it('보유 할인권 응답을 계약대로 파싱한다', async () => {
    const body = [coupon({ id: 3 })]
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      text: async () => JSON.stringify(body),
    } as Response)

    await expect(couponApi.getMyCoupons()).resolves.toEqual(body)
  })

  it('결제에 쓸 할인권은 사용 가능한 것 중 가장 먼저 받은 1장이다', () => {
    const coupons = [
      coupon({ id: 5, createdAt: '2026-11-17T09:00:00' }),
      coupon({ id: 4, createdAt: '2026-11-10T09:00:00' }),
      coupon({ id: 3, createdAt: '2026-11-03T09:00:00', status: 'USED', usedAt: '2026-11-20T10:00:00' }),
    ]

    expect(checkoutCoupon(coupons)?.id).toBe(4)
  })

  it('사용 가능한 할인권이 없으면 결제에 적용하지 않는다', () => {
    expect(checkoutCoupon(undefined)).toBeNull()
    expect(checkoutCoupon([coupon({ status: 'EXPIRED' })])).toBeNull()
  })

  it('만료 시각 00시의 전날을 마지막 사용일로 표시한다', () => {
    expect(couponLastDay('2026-12-29T00:00:00')).toBe('2026-12-28')
    expect(couponLastDay('2027-01-01T00:00:00')).toBe('2026-12-31')
  })
})
