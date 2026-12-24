'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, BarChart2, Heart, User } from 'lucide-react'
import { cn } from '@/lib/cn'
import { NotificationBell } from '@/components/notifications/NotificationBell'
import { ProtectedNavLink } from './AccessGate'

const TABS = [
  { href: '/home',      label: '홈',   Icon: Home },
  { href: '/ranking',   label: '랭킹', Icon: BarChart2 },
  { href: '/watchlist', label: '관심', Icon: Heart },
  { href: '/my',        label: 'MY',   Icon: User },
] as const

export function SideNav() {
  const pathname = usePathname()

  return (
    <div className="flex flex-col h-full px-3 py-6">
      <div className="px-3 mb-8">
        <Link href="/home" className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
          <p className="text-base font-bold text-gray-900">MembershipFlow</p>
          <p className="text-xs text-gray-500 mt-0.5">거래소별 시세 비교</p>
        </Link>
      </div>

      <nav className="flex flex-col gap-0.5">
        {TABS.map(({ href, label, Icon }) => {
          const active = pathname === href
          if (href === '/watchlist') {
            return (
              <ProtectedNavLink
                key={href}
                href={href}
                label={label}
                active={active}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors',
                  active
                    ? 'bg-blue-50 text-blue-600'
                    : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800',
                )}
              >
                <Icon size={18} />
                {label}
              </ProtectedNavLink>
            )
          }
          if (href === '/my') {
            return (
              <ProtectedNavLink
                key={href}
                href={href}
                label={label}
                active={active}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors',
                  active
                    ? 'bg-blue-50 text-blue-600'
                    : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800',
                )}
              >
                <Icon size={18} />
                {label}
              </ProtectedNavLink>
            )
          }
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors',
                active
                  ? 'bg-blue-50 text-blue-600'
                  : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800',
              )}
            >
              <Icon size={18} />
              {label}
            </Link>
          )
        })}
        <NotificationBell variant="sidenav" />
      </nav>

      <div className="mt-auto flex flex-wrap gap-x-3 gap-y-1 px-3 text-xs text-gray-500">
        <Link href="/terms" className="hover:text-gray-700">이용약관</Link>
        <Link href="/refund" className="hover:text-gray-700">환불정책</Link>
        <Link href="/privacy" className="hover:text-gray-700">개인정보처리방침</Link>
      </div>
    </div>
  )
}
