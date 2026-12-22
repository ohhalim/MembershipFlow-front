'use client'

import { useState, useEffect, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, Bell } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { useAuth } from '@/lib/auth'
import { Badge } from '@/components/ui/Badge'
import { Toggle } from '@/components/ui/Toggle'
import { Skeleton } from '@/components/ui/Skeleton'
import { useWatchlist } from '@/lib/hooks/useWatchlist'
import { formatAmount, formatPriceExact } from '@/lib/utils'
import { courseDisplayTitle } from '@/lib/courseDisplay'
import { CourseSummaryLine } from '@/components/course/CourseSummaryLine'
import { AccessRequirementState } from '@/components/layout/AccessGate'
import { useMySubscription } from '@/lib/hooks/useSubscription'
import { RetryNotice } from '@/components/ui/RetryNotice'
import { SUBSCRIPTION_CHECK_FAILED, subscriptionCheckFailed } from '@/lib/subscriptionStatus'

function parseWon(value: string): number | null {
  const digits = value.replaceAll(',', '').trim()
  if (!/^\d+$/.test(digits)) return null
  const amount = Number(digits)
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null
}

export default function WatchlistPage() {
  const router = useRouter()
  const {
    isAuthenticated,
    isLoading: authLoading,
    authStatus: rawAuthStatus,
  } = useAuth()
  const authStatus = rawAuthStatus ?? (
    authLoading ? 'checking' : isAuthenticated ? 'authenticated' : 'anonymous'
  )
  const {
    data: subscription,
    isLoading: subscriptionLoading,
    error: subscriptionError,
    mutate: retrySubscription,
  } = useMySubscription(authStatus === 'authenticated')
  const hasSubscription = subscription?.serviceActive === true
  const { data: items, isLoading, error: itemsError, mutate: retryItems, update, remove } = useWatchlist(
    authStatus === 'authenticated' && !subscriptionLoading && hasSubscription,
  )
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [savingId, setSavingId] = useState<number | null>(null)
  const [targetDrafts, setTargetDrafts] = useState<Record<number, string>>({})
  const [errors, setErrors] = useState<Record<number, string>>({})

  useEffect(() => {
    if (authStatus === 'anonymous') router.replace('/')
  }, [authStatus, router])

  if (authStatus === 'checking') return null
  if (authStatus === 'unavailable') {
    return <p className="px-4 py-8 text-center text-sm text-gray-500">로그인 상태를 확인할 수 없어요. 잠시 후 다시 시도해주세요.</p>
  }
  if (!isAuthenticated) return null
  if (subscriptionLoading) return <p className="px-4 py-12 text-center text-sm text-gray-500">구독 상태를 확인하고 있어요.</p>
  if (subscriptionCheckFailed(subscription, subscriptionError)) {
    return (
      <>
        <Header title="관심 종목" />
        <RetryNotice
          title={SUBSCRIPTION_CHECK_FAILED}
          description="잠시 뒤 다시 시도해 주세요."
          onRetry={() => retrySubscription()}
          className="py-24"
        />
      </>
    )
  }
  if (!hasSubscription) return <AccessRequirementState requirement="subscription" />

  async function handleToggleAlert(id: number, current: boolean, targetPrice: number | null) {
    if (!current && targetPrice == null) {
      setErrors((prev) => ({ ...prev, [id]: '목표가를 먼저 입력해주세요.' }))
      return
    }
    setErrors((prev) => ({ ...prev, [id]: '' }))
    try {
      await update(id, { alertYn: !current, targetPrice })
    } catch {
      setErrors((prev) => ({ ...prev, [id]: '알림 설정을 바꾸지 못했습니다. 잠시 뒤 다시 시도해 주세요.' }))
    }
  }

  async function handleSaveTarget(
    event: FormEvent<HTMLFormElement>,
    id: number,
    alertYn: boolean,
  ) {
    event.preventDefault()
    const targetPrice = parseWon(targetDrafts[id] ?? '')

    if (targetPrice === null) {
      setErrors((prev) => ({ ...prev, [id]: '목표가는 1원 이상의 숫자로 입력해주세요.' }))
      return
    }

    setSavingId(id)
    setErrors((prev) => ({ ...prev, [id]: '' }))
    try {
      await update(id, { targetPrice, alertYn })
    } catch {
      setErrors((prev) => ({ ...prev, [id]: '목표가를 저장하지 못했어요. 다시 시도해주세요.' }))
    } finally {
      setSavingId(null)
    }
  }

  async function handleDelete(id: number) {
    setDeletingId(id)
    setErrors((prev) => ({ ...prev, [id]: '' }))
    try {
      await remove(id)
    } catch {
      setErrors((prev) => ({ ...prev, [id]: '관심 종목에서 삭제하지 못했습니다. 잠시 뒤 다시 시도해 주세요.' }))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <>
      <Header
        title="관심 종목"
        right={
          <Link href="/home" aria-label="종목 추가" className="-my-2 -mr-2.5 inline-flex h-11 w-11 items-center justify-center">
            <Plus size={22} className="text-gray-700" />
          </Link>
        }
      />

      <div className="px-4 pt-2">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-2xl border border-gray-100 p-4 space-y-3">
                <div className="flex justify-between">
                  <Skeleton className="w-28 h-5" />
                  <Skeleton className="w-16 h-5" />
                </div>
                <Skeleton className="w-full h-4" />
                <div className="flex justify-between items-center">
                  <Skeleton className="w-20 h-4" />
                  <Skeleton className="w-10 h-6 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : !items && itemsError ? (
          <RetryNotice
            title="관심 종목을 불러오지 못했습니다"
            description="잠시 뒤 다시 시도해 주세요."
            onRetry={() => retryItems()}
            className="py-24"
          />
        ) : items?.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3 text-gray-600">
            <Bell size={36} className="text-gray-200" />
            <p className="text-sm">관심 종목을 추가해보세요</p>
            <Link href="/home" className="inline-flex min-h-11 items-center text-sm text-blue-600 font-medium">
              종목 둘러보기 →
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {items?.map((item) => {
              const remaining = item.targetPrice != null && item.latestPrice != null
                ? item.latestPrice - item.targetPrice
                : null
              const draft = targetDrafts[item.id]
              const title = courseDisplayTitle(item.courseName)
              const typedAmount = draft === undefined ? null : parseWon(draft)

              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"
                >
                  {/* 상단: 종목명 + 현재가 */}
                  <div className="flex items-start justify-between mb-2">
                    <Link href={`/courses/${item.courseId}`} className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-gray-900 truncate">{title}</p>
                      <CourseSummaryLine name={item.courseName} region={item.region} className="mt-0.5" />
                    </Link>
                    <div className="text-right ml-3">
                      <p className="text-sm font-bold text-gray-900">
                        {item.latestPrice != null ? formatPriceExact(item.latestPrice) : '-'}
                      </p>
                    </div>
                  </div>

                  {/* 목표가 */}
                  <div className="mb-3 rounded-xl bg-gray-50 px-3 py-2.5">
                    <div className="mb-2 flex items-start justify-between">
                      <span className="text-xs text-gray-500">목표가</span>
                      {item.targetPrice != null && (
                        <div className="text-right">
                          <p className="text-xs font-semibold text-gray-800">
                            {formatAmount(item.targetPrice)}
                          </p>
                          {remaining != null && (
                            remaining <= 0
                              ? <Badge variant="green" className="mt-1">목표가 도달</Badge>
                              : <p className="mt-1 text-xs text-gray-600">목표가까지 {formatAmount(remaining)} 남음</p>
                          )}
                        </div>
                      )}
                    </div>
                    <form
                      aria-label={`${title} 목표가 설정`}
                      className="flex gap-2"
                      onSubmit={(event) => handleSaveTarget(event, item.id, item.alertYn)}
                    >
                      <label htmlFor={`target-price-${item.id}`} className="sr-only">목표가(원)</label>
                      <input
                        id={`target-price-${item.id}`}
                        inputMode="numeric"
                        pattern="[0-9,]*"
                        placeholder="예: 120,000,000"
                        value={draft ?? item.targetPrice?.toLocaleString('ko-KR') ?? ''}
                        onChange={(event) => setTargetDrafts((prev) => ({
                          ...prev,
                          [item.id]: event.target.value,
                        }))}
                        onBlur={() => {
                          if (typedAmount === null) return
                          setTargetDrafts((prev) => ({
                            ...prev,
                            [item.id]: typedAmount.toLocaleString('ko-KR'),
                          }))
                        }}
                        aria-describedby={typedAmount === null ? undefined : `target-price-${item.id}-hint`}
                        className="min-h-11 min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-3 text-base text-gray-900 outline-none focus:border-blue-400"
                      />
                      <button
                        type="submit"
                        disabled={savingId === item.id}
                        className="min-h-11 rounded-lg bg-blue-500 px-4 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        {savingId === item.id ? '저장 중' : '저장'}
                      </button>
                    </form>
                    {typedAmount !== null && (
                      <p id={`target-price-${item.id}-hint`} className="mt-1.5 text-xs text-gray-600">
                        입력한 금액: {formatAmount(typedAmount)}
                      </p>
                    )}
                    {errors[item.id] && (
                      <p role="alert" className="mt-1.5 text-xs text-red-600">{errors[item.id]}</p>
                    )}
                  </div>

                  {/* 하단: 알림 토글 + 삭제 */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell size={13} className="text-gray-400" />
                      <span className="text-xs text-gray-500">알림</span>
                      <Toggle
                        label={`${title} 알림`}
                        checked={item.alertYn}
                        onChange={() => handleToggleAlert(item.id, item.alertYn, item.targetPrice)}
                      />
                    </div>
                    <button
                      onClick={() => handleDelete(item.id)}
                      disabled={deletingId === item.id}
                      aria-label={`${title} 삭제`}
                      className="-my-2.5 -mr-3 inline-flex h-11 w-11 items-center justify-center rounded-lg text-gray-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-40 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}
