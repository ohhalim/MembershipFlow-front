import type { MySubscription } from '@/lib/types'

export const SUBSCRIPTION_CHECK_FAILED = '구독 상태를 확인하지 못했습니다'

export function subscriptionCheckFailed(
  subscription: MySubscription | null | undefined,
  error: unknown,
): boolean {
  if (subscription !== undefined || !error) return false
  return (error as { status?: number }).status !== 404
}
