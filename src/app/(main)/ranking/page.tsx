'use client'

import Link from 'next/link'
import { TrendingUp, TrendingDown } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { CourseSummaryLine } from '@/components/course/CourseSummaryLine'
import { RetryNotice } from '@/components/ui/RetryNotice'
import { ChoiceButton } from '@/components/ui/ChoiceButton'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { useRankingInfinite } from '@/lib/hooks/useCourses'
import { replaceUrlParams, useUrlParams } from '@/lib/hooks/useUrlParams'
import { formatPriceExact, formatChangeRate, changeRateColor } from '@/lib/utils'
import { courseDisplayTitle } from '@/lib/courseDisplay'
import type { RankingType, RankingPeriod } from '@/lib/types'

const TYPES: { label: string; value: RankingType; Icon: typeof TrendingUp }[] = [
  { label: '상승', value: 'rise', Icon: TrendingUp },
  { label: '하락', value: 'fall', Icon: TrendingDown },
]

const PERIODS: { label: string; value: RankingPeriod }[] = [
  { label: '7일', value: 7 },
  { label: '30일', value: 30 },
  { label: '90일', value: 90 },
]

export default function RankingPage() {
  const params = useUrlParams()
  const type = TYPES.find(({ value }) => value === params.get('type'))?.value ?? 'rise'
  const period = PERIODS.find(({ value }) => String(value) === params.get('period'))?.value ?? 7

  const { items: ranking, isLoading, isLoadingMore, hasMore, loadMore, error, retry } = useRankingInfinite(type, period)

  return (
    <>
      <Header title="랭킹" />

      {/* 상승/하락 토글 */}
      <div className="flex gap-2 px-4 pb-1">
        {TYPES.map(({ label, value, Icon }) => (
          <button
            key={value}
            type="button"
            aria-pressed={type === value}
            onClick={() => replaceUrlParams({ type: value === 'rise' ? '' : value })}
            className={cn(
              'flex min-h-11 items-center gap-1.5 px-4 rounded-xl text-sm font-medium transition-colors',
              type === value
                ? value === 'rise'
                  ? 'bg-red-50 text-red-600 border border-red-200'
                  : 'bg-blue-50 text-blue-600 border border-blue-200'
                : 'bg-gray-100 text-gray-600',
            )}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {/* 기간 탭 */}
      <div className="flex gap-1.5 px-4 pb-2">
        {PERIODS.map(({ label, value }) => (
          <ChoiceButton
            key={value}
            selected={period === value}
            onSelect={() => replaceUrlParams({ period: value === 7 ? '' : String(value) })}
            pillClassName={cn(
              'rounded-full border',
              period === value
                ? 'bg-gray-800 text-white border-gray-800'
                : 'bg-white text-gray-600 border-gray-200',
            )}
          >
            {label}
          </ChoiceButton>
        ))}
      </div>

      {/* 랭킹 목록 */}
      <div>
        {isLoading
          ? Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3.5 border-b border-dashed border-gray-100">
                <Skeleton className="w-6 h-6 rounded-full flex-shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="w-32 h-4" />
                  <Skeleton className="w-20 h-3" />
                </div>
                <div className="space-y-1.5 items-end flex flex-col">
                  <Skeleton className="w-16 h-4" />
                  <Skeleton className="w-12 h-3" />
                </div>
              </div>
            ))
          : ranking?.map((item) => (
              <Link
                key={item.courseId}
                href={`/courses/${item.courseId}`}
                className="flex items-center gap-3 px-4 py-3.5 border-b border-dashed border-gray-100 last:border-0 active:bg-gray-50"
              >
                {/* 순위 */}
                <span
                  className={cn(
                    'w-6 h-6 flex items-center justify-center rounded-full text-xs font-bold flex-shrink-0',
                    item.rank <= 3
                      ? 'bg-yellow-400 text-gray-900'
                      : 'bg-gray-100 text-gray-600',
                  )}
                >
                  {item.rank}
                </span>

                {/* 종목명 */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{courseDisplayTitle(item.courseName)}</p>
                  <CourseSummaryLine
                    name={item.courseName}
                    region={item.region}
                    membershipType={item.membershipType}
                    className="mt-0.5"
                  />
                </div>

                {/* 가격 / 등락률 */}
                <div className="text-right">
                  <p className="text-sm font-bold text-gray-900">
                    {formatPriceExact(item.latestPrice)}
                  </p>
                  <p className={cn('text-xs font-medium mt-0.5', changeRateColor(item.changeRate))}>
                    {formatChangeRate(item.changeRate)}
                  </p>
                </div>
              </Link>
            ))}

        {!isLoading && ranking?.length === 0 && (
          error ? (
            <RetryNotice
              title="시세를 불러오지 못했습니다"
              description="잠시 뒤 다시 시도해 주세요."
              onRetry={retry}
            />
          ) : (
            <div className="flex items-center justify-center py-20 text-sm text-gray-500">
              이 기간에 비교할 시세가 없습니다
            </div>
          )
        )}
        {ranking.length > 0 && error && !isLoadingMore && (
          <RetryNotice title="목록을 더 불러오지 못했습니다" onRetry={retry} className="py-6" />
        )}

        {!isLoading && hasMore && (
          <button
            onClick={loadMore}
            disabled={isLoadingMore}
            className="w-full py-4 text-sm text-gray-600 hover:text-gray-900 disabled:opacity-50 transition-colors"
          >
            {isLoadingMore ? '불러오는 중...' : '더 보기'}
          </button>
        )}
      </div>
    </>
  )
}
