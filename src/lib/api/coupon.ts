import * as z from 'zod'
import { apiClient } from './client'
import { couponSchema } from './schemas'

export type Coupon = z.infer<typeof couponSchema>

export const COUPONS_KEY = '/api/v1/coupons/me'

export const couponApi = {
  getMyCoupons(): Promise<Coupon[]> {
    return apiClient.get(COUPONS_KEY, z.array(couponSchema))
  },
}

export function checkoutCoupon(coupons: Coupon[] | undefined): Coupon | null {
  const available = (coupons ?? []).filter((coupon) => coupon.status === 'AVAILABLE')
  if (available.length === 0) return null
  return [...available].sort((a, b) =>
    a.createdAt === b.createdAt ? a.id - b.id : a.createdAt < b.createdAt ? -1 : 1,
  )[0]
}

export function couponLastDay(expiresAt: string): string {
  const [year, month, day] = expiresAt.slice(0, 10).split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month - 1, day - 1))
  return lastDay.toISOString().slice(0, 10)
}
