'use client'

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { useMySubscription } from '@/lib/hooks/useSubscription'
import { subscriptionCheckFailed } from '@/lib/subscriptionStatus'

type AccessRequirement = 'login' | 'subscription' | 'loginUnknown'

interface AccessNotice {
  requirement: AccessRequirement
  title: string
  message: string
  action?: { href: string; label: string }
}

interface AccessGateContextValue {
  showAccessNotice: (requirement: AccessRequirement) => void
}

const AccessGateContext = createContext<AccessGateContextValue>({
  showAccessNotice: () => {},
})

const NOTICE_BY_REQUIREMENT: Record<AccessRequirement, Omit<AccessNotice, 'requirement'>> = {
  login: {
    title: '로그인이 필요해요',
    message: '관심 종목과 목표가 알림을 이용하려면 먼저 로그인해 주세요.',
    action: { href: '/login', label: '로그인하기' },
  },
  subscription: {
    title: '구독이 필요해요',
    message: '관심 종목과 목표가 알림은 구독 후 이용할 수 있어요.',
    action: { href: '/my/subscription', label: '구독하기' },
  },
  loginUnknown: {
    title: '로그인 상태를 확인하지 못했습니다',
    message: '잠시 뒤 다시 시도해 주세요.',
  },
}

export function AccessGateProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<AccessNotice | null>(null)

  const showAccessNotice = useCallback((requirement: AccessRequirement) => {
    setNotice({ requirement, ...NOTICE_BY_REQUIREMENT[requirement] })
  }, [])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 5000)
    return () => window.clearTimeout(timer)
  }, [notice])

  return (
    <AccessGateContext.Provider value={{ showAccessNotice }}>
      {children}
      {notice && (
        <div className="fixed top-4 inset-x-0 z-[70] flex justify-center px-4 pointer-events-none">
          <div role="status" className="pointer-events-auto w-full max-w-sm rounded-2xl border border-gray-100 bg-white shadow-lg px-4 py-3 flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-gray-900">{notice.title}</p>
              <p className="text-xs text-gray-500 mt-0.5">{notice.message}</p>
            </div>
            {notice.action && (
              <Link
                href={notice.action.href}
                className="shrink-0 rounded-lg bg-blue-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-600"
              >
                {notice.action.label}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="안내 닫기"
              className="-my-3 -mr-3 inline-flex h-11 w-11 shrink-0 items-center justify-center text-gray-500 hover:text-gray-700"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}
    </AccessGateContext.Provider>
  )
}

export function useAccessGate() {
  return useContext(AccessGateContext)
}

interface ProtectedNavLinkProps {
  href: string
  label: string
  active: boolean
  requiresSubscription?: boolean
  className: string
  children: ReactNode
}

export function ProtectedNavLink({
  href,
  label,
  active,
  requiresSubscription = false,
  className,
  children,
}: ProtectedNavLinkProps) {
  const { authStatus, isAuthenticated } = useAuth()
  const { data: subscription, isLoading: subscriptionLoading, error: subscriptionError } = useMySubscription(
    requiresSubscription && authStatus === 'authenticated',
  )
  const { showAccessNotice } = useAccessGate()

  function handleClick(event: React.MouseEvent<HTMLAnchorElement>) {
    if (authStatus === 'checking') {
      event.preventDefault()
      return
    }
    if (authStatus === 'unavailable' || !isAuthenticated) {
      event.preventDefault()
      showAccessNotice(authStatus === 'unavailable' ? 'loginUnknown' : 'login')
      return
    }
    if (subscriptionCheckFailed(subscription, subscriptionError)) return
    if (requiresSubscription && (subscriptionLoading || !subscription?.serviceActive)) {
      event.preventDefault()
      if (!subscriptionLoading) showAccessNotice('subscription')
    }
  }

  return (
    <Link
      href={href}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      onClick={handleClick}
      className={className}
    >
      {children}
    </Link>
  )
}

export function AccessRequirementState({ requirement }: { requirement: AccessRequirement }) {
  const notice = NOTICE_BY_REQUIREMENT[requirement]

  return (
    <div className="flex min-h-[280px] flex-col items-center justify-center px-6 text-center">
      <p className="text-base font-bold text-gray-900">{notice.title}</p>
      <p className="mt-2 text-sm leading-relaxed text-gray-500">{notice.message}</p>
      {notice.action && (
        <Link
          href={notice.action.href}
          className="mt-5 rounded-xl bg-blue-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-600"
        >
          {notice.action.label}
        </Link>
      )}
    </div>
  )
}
