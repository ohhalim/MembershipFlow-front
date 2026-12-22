'use client'

import Link from 'next/link'
import { CreditCard, ChevronRight, LogOut, User } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Badge } from '@/components/ui/Badge'
import { Skeleton } from '@/components/ui/Skeleton'
import { useMySubscription } from '@/lib/hooks/useSubscription'
import { RetryNotice } from '@/components/ui/RetryNotice'
import { SUBSCRIPTION_CHECK_FAILED, subscriptionCheckFailed } from '@/lib/subscriptionStatus'
import { useMyCoupons } from '@/lib/hooks/useCoupons'
import { couponLastDay } from '@/lib/api/coupon'
import { billingCycleUnit, formatPrice } from '@/lib/utils'
import { useAuth } from '@/lib/auth'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

const COUPON_STATUS_LABEL: Record<string, { label: string; variant: 'green' | 'gray' }> = {
  AVAILABLE: { label: '사용 가능', variant: 'green' },
  USED:      { label: '사용함', variant: 'gray' },
  EXPIRED:   { label: '기간 만료', variant: 'gray' },
}

const STATUS_LABEL: Record<string, { label: string; variant: 'green' | 'gray' | 'red' | 'blue' }> = {
  ACTIVE:          { label: '구독 중', variant: 'green' },
  SUSPENDED:       { label: '일시정지', variant: 'gray' },
  PAYMENT_FAILED:  { label: '결제 실패', variant: 'red' },
}

export default function MyPage() {
  const {
    user,
    isAuthenticated,
    isLoading: authLoading,
    authStatus: rawAuthStatus,
    logout,
  } = useAuth()
  // 기존 useAuth 모킹/호출부와의 호환성을 위해 authStatus가 없는 경우를 보정한다.
  const authStatus = rawAuthStatus ?? (
    authLoading ? 'checking' : isAuthenticated ? 'authenticated' : 'anonymous'
  )
  const {
    data: subscription,
    isLoading,
    error: subscriptionError,
    mutate: retrySubscription,
  } = useMySubscription(authStatus === 'authenticated')
  const { data: coupons } = useMyCoupons(authStatus === 'authenticated')
  const router = useRouter()
  const [logoutError, setLogoutError] = useState(false)
  const cancelled = subscription?.status === 'CANCELLED'
  const expiredCancellation = cancelled && !subscription.serviceActive
  const subscriptionStatus = subscription
    ? cancelled
      ? { label: '해지 예정', variant: 'gray' as const }
      : STATUS_LABEL[subscription.status] ?? { label: subscription.status, variant: 'gray' as const }
    : null
  const subscriptionDateLabel = cancelled ? '이용 종료일' : '다음 결제일'
  const subscriptionDate = cancelled ? subscription?.serviceEndsAt : subscription?.nextBillingAt

  useEffect(() => {
    if (authStatus === 'anonymous') router.replace('/')
  }, [authStatus, router])

  if (authStatus === 'checking') return null
  if (authStatus === 'unavailable') {
    return <p className="px-4 py-8 text-center text-sm text-gray-500">로그인 상태를 확인할 수 없어요. 잠시 후 다시 시도해주세요.</p>
  }
  if (!isAuthenticated) return null

  async function handleLogout() {
    setLogoutError(false)
    try {
      await logout()
      router.replace('/')
    } catch {
      setLogoutError(true)
    }
  }

  return (
    <>
      <Header title="MY" />

      <div className="px-4 pt-2 space-y-4">
        {/* 구독 카드 */}
        <section>
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">구독</h2>
          <div className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
            {isLoading ? (
              <div className="p-4 space-y-3">
                <Skeleton className="w-32 h-5" />
                <Skeleton className="w-48 h-4" />
                <Skeleton className="w-24 h-4" />
              </div>
            ) : subscriptionCheckFailed(subscription, subscriptionError) ? (
              <RetryNotice
                title={SUBSCRIPTION_CHECK_FAILED}
                description="잠시 뒤 다시 시도해 주세요."
                onRetry={() => retrySubscription()}
                className="py-6"
              />
            ) : subscription && !expiredCancellation ? (
              <div className="p-4">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm font-bold text-gray-900">{subscription.plan.name}</p>
                  <Badge variant={subscriptionStatus?.variant ?? 'gray'}>
                    {subscriptionStatus?.label ?? subscription.status}
                  </Badge>
                </div>
                <p className="text-xs text-gray-500 mb-3">
                  {formatPrice(subscription.plan.price)} / {billingCycleUnit(subscription.plan.billingCycle)}
                </p>
                {subscription.cardCompany && (
                  <div className="flex items-center gap-2 bg-gray-50 rounded-xl px-3 py-2 mb-3">
                    <CreditCard size={14} className="text-gray-400" />
                    <span className="text-xs text-gray-600">
                      {subscription.cardCompany} {subscription.cardNumberMasked}
                    </span>
                  </div>
                )}
                {subscriptionDate && (
                  <p className="text-xs text-gray-500">
                    {subscriptionDateLabel}: {subscriptionDate.slice(0, 10)}
                  </p>
                )}
                <Link
                  href="/my/subscription"
                  className="-mb-3 mt-3 flex min-h-11 items-center justify-between border-t border-gray-100"
                >
                  <span className="text-sm text-blue-600 font-medium">구독 관리</span>
                  <ChevronRight size={14} className="text-gray-400" />
                </Link>
              </div>
            ) : (
              <Link href="/my/subscription" className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-semibold text-gray-900">구독 플랜 없음</p>
                  <p className="text-xs text-gray-500 mt-0.5">목표가 알림을 이용하려면 구독이 필요해요</p>
                </div>
                <ChevronRight size={16} className="text-gray-400" />
              </Link>
            )}
          </div>
        </section>

        {coupons && coupons.length > 0 && (
          <section>
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">할인권</h2>
            <ul className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden divide-y divide-gray-50">
              {coupons.map((coupon) => {
                const status = COUPON_STATUS_LABEL[coupon.status] ?? { label: coupon.status, variant: 'gray' as const }
                return (
                  <li key={coupon.id} className="flex items-center justify-between px-4 py-3.5">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">구독 {coupon.discountRate}% 할인권</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {coupon.status === 'USED' && coupon.usedAt
                          ? `${coupon.usedAt.slice(0, 10)} 사용`
                          : `${couponLastDay(coupon.expiresAt)}까지 · 첫 결제 자동 적용`}
                      </p>
                    </div>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {/* 계정 */}
        <section>
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">계정</h2>
          <div className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden divide-y divide-gray-50">
            <Link
              href="/my/profile"
              className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-gray-50"
            >
              <User size={16} className="shrink-0 text-gray-400" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-gray-900">{user?.name || '프로필'}</p>
                {user?.email && <p className="truncate text-xs text-gray-500">{user.email}</p>}
              </div>
              <ChevronRight size={16} className="shrink-0 text-gray-400" />
            </Link>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-red-50 transition-colors"
            >
              <LogOut size={16} className="text-red-600" />
              <span className="text-sm text-red-600">로그아웃</span>
            </button>
          </div>
          {logoutError && (
            <p role="alert" className="mt-2 px-1 text-sm text-red-600">
              로그아웃하지 못했습니다. 잠시 뒤 다시 시도해 주세요.
            </p>
          )}
        </section>
      </div>
    </>
  )
}
