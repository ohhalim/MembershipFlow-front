'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { RetryNotice } from '@/components/ui/RetryNotice'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAuth } from '@/lib/auth'
import { useProfile } from '@/lib/hooks/useProfile'

const PROVIDER_LABEL: Record<string, string> = { GOOGLE: 'Google' }

function formatDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  return `${year}년 ${month}월 ${day}일`
}

function ProfilePhoto({ src, name }: { src: string | null; name: string }) {
  const [failed, setFailed] = useState(false)

  if (!src || failed) {
    return (
      <div
        aria-hidden
        className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xl font-bold text-blue-700"
      >
        {name.slice(0, 1) || 'M'}
      </div>
    )
  }
  return (
    <Image
      src={src}
      alt=""
      width={64}
      height={64}
      unoptimized
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-16 w-16 shrink-0 rounded-full object-cover"
    />
  )
}

export default function ProfilePage() {
  const { authStatus } = useAuth()
  const router = useRouter()
  const { data: profile, error, mutate } = useProfile(authStatus === 'authenticated')

  useEffect(() => {
    if (authStatus === 'anonymous') router.replace('/')
  }, [authStatus, router])

  if (authStatus === 'checking' || authStatus === 'anonymous') return null

  return (
    <>
      <Header
        title="프로필"
        left={
          <Link href="/my" aria-label="MY로 돌아가기" className="-my-2 -ml-3 inline-flex h-11 w-11 items-center justify-center">
            <ChevronLeft size={22} className="text-gray-700" />
          </Link>
        }
      />

      <div className="px-4 pt-2 pb-10">
        {authStatus === 'unavailable' ? (
          <p className="py-8 text-center text-sm text-gray-500">로그인 상태를 확인할 수 없어요. 잠시 후 다시 시도해주세요.</p>
        ) : profile ? (
          <>
            <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
              <div className="flex items-center gap-4 p-4">
                <ProfilePhoto src={profile.profileImageUrl} name={profile.name} />
                <div className="min-w-0">
                  <p className="break-words text-lg font-bold text-gray-900">{profile.name || '이름 없음'}</p>
                  <p className="break-all text-sm text-gray-600">{profile.email}</p>
                </div>
              </div>
              <dl className="divide-y divide-gray-100 border-t border-gray-100 text-sm">
                <div className="flex justify-between gap-4 px-4 py-3.5">
                  <dt className="text-gray-600">로그인 방법</dt>
                  <dd className="font-medium text-gray-900">{PROVIDER_LABEL[profile.provider] ?? profile.provider}</dd>
                </div>
                <div className="flex justify-between gap-4 px-4 py-3.5">
                  <dt className="text-gray-600">가입일</dt>
                  <dd className="font-medium text-gray-900">{formatDate(profile.joinedAt)}</dd>
                </div>
              </dl>
            </section>
            <p className="mt-3 px-1 text-xs leading-relaxed text-gray-600">
              이름과 이메일은 Google 계정에서 가져와요. Google에서 바꾼 뒤 다시 로그인하면 반영돼요. 목표가 알림 메일도 이 주소로 보내요.
            </p>
            <Link
              href="/my/withdraw"
              className="mt-6 inline-flex min-h-11 items-center px-1 text-sm text-gray-600 underline underline-offset-2 hover:text-gray-900"
            >
              회원 탈퇴
            </Link>
          </>
        ) : error ? (
          <RetryNotice
            title="프로필을 불러오지 못했습니다"
            description="잠시 뒤 다시 시도해 주세요."
            onRetry={() => mutate()}
          />
        ) : (
          <Skeleton className="h-44 w-full rounded-2xl" />
        )}
      </div>
    </>
  )
}
