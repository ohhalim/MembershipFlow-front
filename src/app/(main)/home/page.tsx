'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { Search } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { CourseCard } from '@/components/course/CourseCard'
import { MarketSummaryStrip } from '@/components/course/MarketSummaryStrip'
import { AttendancePopup } from '@/components/attendance/AttendancePopup'
import { RetryNotice } from '@/components/ui/RetryNotice'
import { ChoiceButton } from '@/components/ui/ChoiceButton'
import { InlineScript } from '@/components/ui/InlineScript'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { useCourseList } from '@/lib/hooks/useCourses'
import { useDebouncedValue } from '@/lib/hooks/useDebouncedValue'
import { replaceUrlParams, useUrlParams } from '@/lib/hooks/useUrlParams'
import { useAuth } from '@/lib/auth'
import { hideForMemberScript, rememberMember } from '@/lib/memberHint'
import { EXCHANGE_COUNT } from '@/lib/exchanges'

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? ''

const LOGIN_BANNER_SPACE_ID = 'login-banner-space'

function LoginBanner() {
  const { isLoading, authStatus, error } = useAuth()

  useEffect(() => {
    if (authStatus === 'authenticated') rememberMember(true)
    if (authStatus === 'anonymous') rememberMember(false)
  }, [authStatus])

  // 로그인 판정이 끝나기 전에는 배너를 띄우지 않는다 (깜빡임 방지)
  if (isLoading && !error) {
    return (
      <>
        <div id={LOGIN_BANNER_SPACE_ID} className="invisible" suppressHydrationWarning>
          <LoginBannerCard />
        </div>
        <InlineScript code={hideForMemberScript(LOGIN_BANNER_SPACE_ID)} />
      </>
    )
  }
  if (authStatus !== 'anonymous') return null

  return <LoginBannerCard />
}

function LoginBannerCard() {
  return (
    <div className="mx-4 my-3 rounded-2xl bg-blue-50 border border-blue-100 px-4 py-3">
      <p className="mb-2.5 text-sm font-bold text-gray-900">관심 회원권이 목표가 이하이면 알려드립니다</p>

      <button
        onClick={() => { window.location.href = `${API_URL}/oauth2/authorization/google` }}
        className="w-full flex items-center justify-center gap-2 bg-white border border-gray-200 rounded-xl py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
      >
        <svg viewBox="0 0 24 24" width="16" height="16" xmlns="http://www.w3.org/2000/svg">
          <g transform="matrix(1, 0, 0, 1, 27.009001, -39.238998)">
            <path fill="#4285F4" d="M -3.264 51.509 C -3.264 50.719 -3.334 49.969 -3.454 49.239 L -14.754 49.239 L -14.754 53.749 L -8.284 53.749 C -8.574 55.229 -9.424 56.479 -10.684 57.329 L -10.684 60.329 L -6.824 60.329 C -4.564 58.239 -3.264 55.159 -3.264 51.509 Z"/>
            <path fill="#34A853" d="M -14.754 63.239 C -11.514 63.239 -8.804 62.159 -6.824 60.329 L -10.684 57.329 C -11.764 58.049 -13.134 58.489 -14.754 58.489 C -17.884 58.489 -20.534 56.379 -21.484 53.529 L -25.464 53.529 L -25.464 56.619 C -23.494 60.539 -19.444 63.239 -14.754 63.239 Z"/>
            <path fill="#FBBC05" d="M -21.484 53.529 C -21.734 52.809 -21.864 52.039 -21.864 51.239 C -21.864 50.439 -21.724 49.669 -21.484 48.949 L -21.484 45.859 L -25.464 45.859 C -26.284 47.479 -26.754 49.299 -26.754 51.239 C -26.754 53.179 -26.284 54.999 -25.464 56.619 L -21.484 53.529 Z"/>
            <path fill="#EA4335" d="M -14.754 43.989 C -12.984 43.989 -11.404 44.599 -10.154 45.789 L -6.734 42.369 C -8.804 40.429 -11.514 39.239 -14.754 39.239 C -19.444 39.239 -23.494 41.939 -25.464 45.859 L -21.484 48.949 C -20.534 46.099 -17.884 43.989 -14.754 43.989 Z"/>
          </g>
        </svg>
        Google로 계속하기
      </button>
      <Link href="/pricing" className="mt-2 block text-center text-xs font-semibold text-blue-600 hover:underline">
        구독 상품 보기
      </Link>
    </div>
  )
}

const MEMBERSHIP_TYPES: { label: string; value: string }[] = [
  { label: '전체', value: '' },
  { label: '일반', value: 'REGULAR' },
  { label: '우대', value: 'PREFERRED' },
  { label: '남자', value: 'MALE' },
  { label: '여자', value: 'FEMALE' },
  { label: '주주', value: 'SHAREHOLDER' },
  { label: '주중', value: 'WEEKDAY' },
]

const SORTS = [
  { label: '최신순', value: 'latest' },
  { label: '가격 낮은순', value: 'price_asc' },
  { label: '가격 높은순', value: 'price_desc' },
] as const

interface EmptyResultProps {
  keyword: string
  filtered: boolean
  onClearKeyword: () => void
  onClearType: () => void
}

function EmptyResult({ keyword, filtered, onClearKeyword, onClearType }: EmptyResultProps) {
  const buttonClassName =
    'min-h-11 rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-50'

  return (
    <div role="status" className="flex flex-col items-center px-4 py-16 text-center">
      <p className="text-sm font-semibold text-gray-700">
        {keyword ? `'${keyword}' 검색 결과가 없습니다` : '조건에 맞는 회원권이 없습니다'}
      </p>
      {keyword && (
        <p className="mt-1 text-sm text-gray-500">골프장 이름 일부만 입력해 보세요. 예: 레이크사이드</p>
      )}
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {keyword && (
          <button type="button" onClick={onClearKeyword} className={buttonClassName}>검색어 지우기</button>
        )}
        {filtered && (
          <button type="button" onClick={onClearType} className={buttonClassName}>전체 구분에서 찾기</button>
        )}
      </div>
    </div>
  )
}

export default function HomePage() {
  const params = useUrlParams()
  const [typedKeyword, setTypedKeyword] = useState<string | null>(null)
  const debouncedTypedKeyword = useDebouncedValue(typedKeyword, 300)
  const sentinelRef = useRef<HTMLDivElement>(null)

  const urlKeyword = params.get('q') ?? ''
  const keyword = typedKeyword ?? urlKeyword
  const debouncedKeyword = debouncedTypedKeyword ?? urlKeyword
  const membershipType = MEMBERSHIP_TYPES.find(({ value }) => value === params.get('type'))?.value ?? ''
  const sort = SORTS.find(({ value }) => value === params.get('sort'))?.value ?? 'latest'

  const { courses, isLoading, isLoadingMore, hasMore, loadMore, error, retry } = useCourseList({
    keyword: debouncedKeyword,
    category: 'GOLF',
    membershipType,
    sort,
  })

  useEffect(() => {
    if (debouncedTypedKeyword !== null) replaceUrlParams({ q: debouncedTypedKeyword })
  }, [debouncedTypedKeyword])

  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isLoadingMore) {
          loadMore()
        }
      },
      { threshold: 0.1 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, isLoadingMore, loadMore])

  return (
    <>
      <Header title="골프 회원권 최저가 찾기" />
      <p className="px-4 -mt-2 mb-2 text-sm font-bold text-blue-600">
        {EXCHANGE_COUNT}개 회원권 거래소 시세 한눈에 비교
      </p>

      <AttendancePopup />

      {/* 검색 */}
      <div className="px-4 pt-3 pb-2">
        <div className="flex items-center gap-2 bg-gray-100 rounded-xl px-3 focus-within:ring-2 focus-within:ring-blue-500">
          <Search size={16} aria-hidden="true" className="text-gray-500 flex-shrink-0" />
          <input
            type="text"
            placeholder="골프장 이름 검색"
            aria-label="골프장 이름 검색"
            value={keyword}
            onChange={(e) => setTypedKeyword(e.target.value)}
            className="min-h-11 min-w-0 flex-1 bg-transparent text-base text-gray-900 placeholder-gray-500 outline-none"
          />
        </div>
      </div>

      {/* 구분 필터 칩 */}
      <div className="flex flex-wrap gap-x-1.5 px-4 pb-2">
        {MEMBERSHIP_TYPES.map(({ label, value }) => (
          <ChoiceButton
            key={value}
            selected={membershipType === value}
            onSelect={() => replaceUrlParams({ type: value })}
            pillClassName={cn(
              'rounded-full border',
              membershipType === value
                ? 'bg-blue-500 text-white border-blue-500'
                : 'bg-white text-gray-600 border-gray-200',
            )}
          >
            {label}
          </ChoiceButton>
        ))}
      </div>

      {/* 시장 요약 스트립 */}
      <MarketSummaryStrip />

      <LoginBanner />

      {/* 목록 */}
      <section aria-labelledby="course-price-comparison-title" className="border-t border-gray-200 bg-white">
        <div className="flex items-center justify-between px-4 py-3 lg:px-6">
          <div>
            <h2 id="course-price-comparison-title" className="text-base font-bold text-gray-900">
              회원권 최저가 비교
            </h2>
            <p className="mt-1 text-xs text-gray-500">거래소별 최신 시세 기준</p>
          </div>
          <select
            aria-label="정렬"
            value={sort}
            onChange={(e) => replaceUrlParams({ sort: e.target.value === 'latest' ? '' : e.target.value })}
            className="min-h-11 flex-shrink-0 cursor-pointer bg-transparent text-right text-sm text-gray-600 outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {SORTS.map(({ label, value }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>

        <div className="hidden grid-cols-[minmax(180px,0.9fr)_minmax(210px,0.9fr)_minmax(300px,1.4fr)_16px] gap-6 border-y border-gray-100 bg-gray-50 px-6 py-2.5 text-xs font-semibold text-gray-500 lg:grid">
          <span>회원권</span>
          <span>가장 낮은 거래소</span>
          <span>거래소별 가격 비교</span>
          <span />
        </div>

        <div className="divide-y divide-gray-100">
          {isLoading
            ? Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between px-4 py-5 lg:px-6">
                  <div className="space-y-1.5">
                    <Skeleton className="w-32 h-4" />
                    <Skeleton className="w-20 h-3" />
                  </div>
                  <div className="space-y-1.5 items-end flex flex-col">
                    <Skeleton className="w-16 h-4" />
                    <Skeleton className="w-12 h-3" />
                  </div>
                </div>
              ))
            : courses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}

          {!isLoading && courses.length === 0 && (
            error ? (
              <RetryNotice
                title="시세를 불러오지 못했습니다"
                description="잠시 뒤 다시 시도해 주세요."
                onRetry={retry}
              />
            ) : (
              <EmptyResult
                keyword={debouncedKeyword.trim()}
                filtered={membershipType !== ''}
                onClearKeyword={() => setTypedKeyword('')}
                onClearType={() => replaceUrlParams({ type: '' })}
              />
            )
          )}
          {courses.length > 0 && error && !isLoadingMore && (
            <RetryNotice title="목록을 더 불러오지 못했습니다" onRetry={retry} className="py-6" />
          )}
        </div>
      </section>

      {/* 무한 스크롤 센티넬 */}
      <div ref={sentinelRef} className="h-12 flex items-center justify-center">
        {isLoadingMore && (
          <div className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-1.5 h-1.5 rounded-full bg-gray-300 animate-bounce"
                style={{ animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </div>
        )}
      </div>
    </>
  )
}
