'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bell } from 'lucide-react'
import { cn } from '@/lib/cn'
import { formatPrice } from '@/lib/utils'
import { courseDisplayTitle } from '@/lib/courseDisplay'
import { useAlertContext } from './AlertContext'
import type { Alert } from '@/lib/types'
import { CourseSummaryLine } from '@/components/course/CourseSummaryLine'
import { RetryNotice } from '@/components/ui/RetryNotice'
import { SUBSCRIPTION_CHECK_FAILED, subscriptionCheckFailed } from '@/lib/subscriptionStatus'
import { useAuth } from '@/lib/auth'
import { useMySubscription } from '@/lib/hooks/useSubscription'
import { useAccessGate } from '@/components/layout/AccessGate'

interface NotificationBellProps {
  /** sidenav: 데스크톱 사이드바용 아이콘 버튼 / bottombar: 모바일 하단 탭바용 아이콘+라벨 버튼 */
  variant?: 'sidenav' | 'bottombar'
}

export function NotificationBell({ variant = 'sidenav' }: NotificationBellProps) {
  const { alerts, unreadCount, markRead, isLoading: alertsLoading, error: alertsError, retry: retryAlerts } = useAlertContext()
  const { authStatus, isAuthenticated } = useAuth()
  const {
    data: subscription,
    isLoading: subscriptionLoading,
    error: subscriptionError,
    mutate: retrySubscription,
  } = useMySubscription(authStatus === 'authenticated')
  const subscriptionUnknown = subscriptionCheckFailed(subscription, subscriptionError)
  const { showAccessNotice } = useAccessGate()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const bellRef = useRef<HTMLButtonElement>(null)
  const unreadId = useId()

  useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      bellRef.current?.focus()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open])

  async function handleSelect(alert: Alert) {
    setOpen(false)
    try {
      if (alert.readAt == null) await markRead(alert.id)
    } catch (error) {
      console.error('알림 읽음 처리에 실패했습니다', error)
    } finally {
      router.push(`/courses/${alert.courseId}`)
    }
  }

  function handleOpen() {
    if (authStatus === 'checking') return
    if (authStatus === 'unavailable' || !isAuthenticated) {
      showAccessNotice(authStatus === 'unavailable' ? 'loginUnknown' : 'login')
      return
    }
    if (subscriptionLoading) return
    if (!subscriptionUnknown && !subscription?.serviceActive) {
      showAccessNotice('subscription')
      return
    }
    setOpen((prev) => !prev)
  }

  async function handleRetrySubscription() {
    const latest = await retrySubscription()
    if (latest === undefined || latest?.serviceActive) return
    setOpen(false)
    showAccessNotice('subscription')
  }

  return (
    <div className={cn('relative', variant === 'sidenav' && 'w-full')}>
      <button
        ref={bellRef}
        type="button"
        onClick={handleOpen}
        aria-label="알림"
        aria-expanded={open}
        aria-describedby={unreadCount > 0 ? unreadId : undefined}
        className={cn(
          'transition-colors',
          variant === 'sidenav'
            ? 'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-gray-500 hover:bg-gray-50 hover:text-gray-800'
            : 'w-full flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium text-gray-500 hover:text-gray-700',
        )}
      >
        <span className="relative inline-flex">
          <Bell size={variant === 'sidenav' ? 18 : 22} />
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-2 min-w-4.5 h-4.5 px-1 rounded-full bg-red-600 text-white text-xs font-semibold flex items-center justify-center">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </span>
        <span>알림</span>
      </button>
      {unreadCount > 0 && <span id={unreadId} hidden>읽지 않은 알림 {unreadCount}개</span>}

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            className={cn(
              'absolute z-50 w-72 max-h-96 overflow-y-auto rounded-2xl border border-gray-100 bg-white shadow-lg',
              variant === 'sidenav' ? 'left-0 top-full mt-2' : 'right-0 bottom-full mb-2',
            )}
          >
            <div className="px-4 py-3 border-b border-gray-50">
              <p className="text-sm font-bold text-gray-900">알림</p>
            </div>
            {subscriptionLoading || alertsLoading ? (
              <p className="px-4 py-8 text-center text-xs text-gray-500">불러오는 중입니다</p>
            ) : subscriptionUnknown ? (
              <RetryNotice title={SUBSCRIPTION_CHECK_FAILED} onRetry={handleRetrySubscription} className="py-6" />
            ) : alertsError ? (
              <RetryNotice title="알림을 불러오지 못했습니다" onRetry={retryAlerts} className="py-6" />
            ) : alerts.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-gray-500">알림이 없습니다</p>
            ) : (
              <ul>
                {alerts.map((alert) => (
                  <li key={alert.id}>
                    <button
                      type="button"
                      onClick={() => handleSelect(alert)}
                      className="w-full text-left px-4 py-3 hover:bg-gray-50 flex flex-col gap-0.5 border-b border-gray-50 last:border-0"
                    >
                      <span className="flex items-center gap-1.5">
                        {alert.readAt == null && (
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                        )}
                        <span className="text-sm font-medium text-gray-900 truncate">
                          {courseDisplayTitle(alert.courseName)}
                        </span>
                      </span>
                      <CourseSummaryLine name={alert.courseName} />
                      <span className="text-xs text-gray-500">
                        목표가 도달 · {formatPrice(alert.triggeredPrice)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  )
}
