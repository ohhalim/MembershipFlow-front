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

export function BottomTabBar() {
  const pathname = usePathname()

  return (
    <nav data-bottom-tabs className="lg:hidden fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md bg-white border-t border-gray-100">
      <ul className="flex">
        {TABS.map(({ href, label, Icon }) => {
          const active = pathname === href
          return (
            <li key={href} className="flex-1">
              {href === '/watchlist' ? (
                <ProtectedNavLink
                  href={href}
                  label={label}
                  active={active}
                  className={cn(
                    'flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium transition-colors',
                    active ? 'text-blue-600' : 'text-gray-500 hover:text-gray-700',
                  )}
                >
                  <Icon size={22} />
                  {label}
                </ProtectedNavLink>
              ) : href === '/my' ? (
                <ProtectedNavLink
                  href={href}
                  label={label}
                  active={active}
                  className={cn(
                    'flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium transition-colors',
                    active ? 'text-blue-600' : 'text-gray-500 hover:text-gray-700',
                  )}
                >
                  <Icon size={22} />
                  {label}
                </ProtectedNavLink>
              ) : (
                <Link
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium transition-colors',
                    active ? 'text-blue-600' : 'text-gray-500 hover:text-gray-700',
                  )}
                >
                  <Icon size={22} />
                  {label}
                </Link>
              )}
            </li>
          )
        })}
        <li className="flex-1">
          <NotificationBell variant="bottombar" />
        </li>
      </ul>
    </nav>
  )
}
