'use client'

import useSWR from 'swr'
import { COUPONS_KEY, couponApi, type Coupon } from '@/lib/api/coupon'

export function useMyCoupons(enabled: boolean) {
  return useSWR<Coupon[]>(enabled ? COUPONS_KEY : null, couponApi.getMyCoupons, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  })
}
