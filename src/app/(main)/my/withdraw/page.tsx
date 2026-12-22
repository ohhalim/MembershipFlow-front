'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSWRConfig } from 'swr'
import { ChevronLeft } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { RetryNotice } from '@/components/ui/RetryNotice'
import { Skeleton } from '@/components/ui/Skeleton'
import { ApiError } from '@/lib/api/client'
import { memberApi } from '@/lib/api/member'
import { AUTH_ME_KEY, useAuth } from '@/lib/auth'
import { useMySubscription } from '@/lib/hooks/useSubscription'
import { SUBSCRIPTION_CHECK_FAILED, subscriptionCheckFailed } from '@/lib/subscriptionStatus'

const FAILED_MESSAGE = '탈퇴하지 못했습니다. 잠시 뒤 다시 시도해 주세요.'

const ERROR_MESSAGES: Record<string, string> = {
  WITHDRAWAL_SUBSCRIPTION_ACTIVE: '이용 중인 구독이 있어 탈퇴하지 못했습니다. 구독을 먼저 해지해 주세요.',
  PAYMENT_IN_PROGRESS: '진행 중인 결제가 있어 탈퇴하지 못했습니다. 결제창을 닫았다면 30분 뒤 다시 시도해 주세요.',
}

export default function WithdrawPage() {
  const { user, authStatus } = useAuth()
  const router = useRouter()
  const { mutate: mutateCache } = useSWRConfig()
  const {
    data: subscription,
    isLoading: subscriptionLoading,
    error: subscriptionError,
    mutate: retrySubscription,
  } = useMySubscription(authStatus === 'authenticated')
  const [confirmed, setConfirmed] = useState(false)
  const [pending, setPending] = useState(false)
  const [done, setDone] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    if (authStatus === 'anonymous' && !done) router.replace('/')
  }, [authStatus, done, router])

  async function handleWithdraw() {
    setPending(true)
    setMessage(null)
    try {
      await memberApi.withdraw()
      setDone(true)
      await mutateCache(AUTH_ME_KEY, null, { revalidate: false })
    } catch (error) {
      const code = error instanceof ApiError ? error.code : ''
      setMessage(ERROR_MESSAGES[code] ?? FAILED_MESSAGE)
      if (code === 'WITHDRAWAL_SUBSCRIPTION_ACTIVE') void retrySubscription()
    } finally {
      setPending(false)
    }
  }

  if (done) {
    return (
      <div role="status" className="px-4 py-20 text-center">
        <h1 className="text-xl font-bold text-gray-900">탈퇴가 완료됐어요</h1>
        <p className="mt-2 text-sm leading-relaxed text-gray-600">
          개인정보와 관심 종목, 알림을 지웠어요.
          <br />
          시세는 로그인하지 않아도 볼 수 있어요.
        </p>
        <Link
          href="/home"
          className="mt-6 inline-flex min-h-11 items-center rounded-xl border border-gray-300 px-5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          홈으로 가기
        </Link>
      </div>
    )
  }

  if (authStatus === 'checking' || authStatus === 'anonymous') return null

  const cancelFirst = subscription != null
    && (subscription.status === 'ACTIVE' || Boolean(subscription.cancelRequired))
  const remainingUntil = !cancelFirst && subscription?.serviceActive
    ? subscription.serviceEndsAt?.slice(0, 10)
    : null

  return (
    <>
      <Header
        title="회원 탈퇴"
        left={
          <Link href="/my/profile" aria-label="프로필로 돌아가기" className="-my-2 -ml-3 inline-flex h-11 w-11 items-center justify-center">
            <ChevronLeft size={22} className="text-gray-700" />
          </Link>
        }
      />

      <div className="px-4 pt-2 pb-10">
        {authStatus === 'unavailable' ? (
          <p className="py-8 text-center text-sm text-gray-500">로그인 상태를 확인할 수 없어요. 잠시 후 다시 시도해주세요.</p>
        ) : subscriptionLoading ? (
          <Skeleton className="h-44 w-full rounded-2xl" />
        ) : subscriptionCheckFailed(subscription, subscriptionError) ? (
          <RetryNotice
            title={SUBSCRIPTION_CHECK_FAILED}
            description="잠시 뒤 다시 시도해 주세요."
            onRetry={() => retrySubscription()}
          />
        ) : cancelFirst ? (
          <section className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
            <h2 className="text-base font-bold text-gray-900">구독을 먼저 해지해 주세요</h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-600">
              구독이 남아 있으면 탈퇴한 뒤에도 결제될 수 있어요. 해지한 다음 탈퇴할 수 있어요.
            </p>
            <Link
              href="/my/subscription"
              className="mt-4 flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
            >
              구독 관리로 가기
            </Link>
          </section>
        ) : (
          <>
            <section className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
              <h2 className="text-sm font-bold text-gray-900">탈퇴하면 바로 지워져요</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-gray-600">
                <li>이름, 이메일, 프로필 사진</li>
                <li>관심 종목과 목표가, 받은 알림</li>
                <li>출석 기록과 쓰지 않은 할인권</li>
              </ul>
              <h2 className="mt-4 text-sm font-bold text-gray-900">결제 기록은 남아요</h2>
              <p className="mt-1 text-sm leading-relaxed text-gray-600">
                결제한 적이 있으면 법령에 따라 결제 기록을 5년 동안 보관할 수 있어요.
              </p>
              {remainingUntil && (
                <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-sm leading-relaxed text-amber-900">
                  구독을 {remainingUntil}까지 쓸 수 있지만, 지금 탈퇴하면 남은 기간을 쓸 수 없어요.
                </p>
              )}
            </section>

            <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 px-1 text-sm text-gray-800">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                className="h-5 w-5 shrink-0 accent-red-600"
              />
              <span className="min-w-0 break-words">
                {user?.email} 계정의 정보가 지워지고 되돌릴 수 없다는 것을 확인했어요.
              </span>
            </label>

            {message && <p role="alert" className="mt-3 px-1 text-sm leading-relaxed text-red-600">{message}</p>}

            <button
              type="button"
              disabled={!confirmed || pending}
              onClick={handleWithdraw}
              className="mt-4 min-h-12 w-full rounded-xl bg-red-600 px-4 text-base font-medium text-white transition-colors hover:bg-red-700 active:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? '탈퇴 처리 중' : '탈퇴하기'}
            </button>
          </>
        )}
      </div>
    </>
  )
}
