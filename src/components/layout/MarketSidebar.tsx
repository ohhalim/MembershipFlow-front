'use client'

import Link from 'next/link'
import { TrendingUp, TrendingDown, ArrowLeftRight } from 'lucide-react'
import useSWR from 'swr'
import { coursesApi } from '@/lib/api/courses'
import { formatPriceCompact, formatChangeRate } from '@/lib/utils'
import { cn } from '@/lib/cn'
import { courseDisplayTitle } from '@/lib/courseDisplay'
import { CourseSummaryLine } from '@/components/course/CourseSummaryLine'
import { RetryNotice } from '@/components/ui/RetryNotice'
import type { RankingItem, SourceComparisonItem } from '@/lib/types'

const LOAD_FAILED = '시세를 불러오지 못했습니다'

function useSourceComparison() {
  return useSWR(
    '/ranking/source-comparison',
    () => coursesApi.getSourceComparison(5),
    { revalidateOnFocus: false, revalidateOnReconnect: false },
  )
}

// 크롤링이 하루 1회라 1일 비교는 대부분 변동 없음 → 7일 기준으로 조정
function useTopMovers(type: 'rise' | 'fall') {
  return useSWR(
    [`/ranking/top`, type],
    () => coursesApi.getRankingPage(type, 7, 0),
    { revalidateOnFocus: false, revalidateOnReconnect: false },
  )
}

function MoverList({ items, type }: { items: RankingItem[]; type: 'rise' | 'fall' }) {
  const isRise = type === 'rise'
  if (items.length === 0) {
    return <p className="text-[11px] text-gray-400 px-2 py-3">변동 데이터 없음</p>
  }
  return (
    <ul className="space-y-1">
      {items.slice(0, 5).map((item) => (
        <li key={item.courseId}>
          <Link
            href={`/courses/${item.courseId}`}
            className="flex items-center justify-between py-2 px-2 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-gray-800 truncate">{courseDisplayTitle(item.courseName)}</p>
              <CourseSummaryLine name={item.courseName} region={item.region} membershipType={item.membershipType} />
            </div>
            <div className="text-right ml-2 flex-shrink-0">
              <p className="text-xs font-bold text-gray-800">{formatPriceCompact(item.latestPrice)}</p>
              <p className={cn('text-[11px] font-semibold', isRise ? 'text-red-500' : 'text-blue-500')}>
                {formatChangeRate(item.changeRate)}
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function ComparisonList({ items }: { items: SourceComparisonItem[] }) {
  return (
    <ul className="space-y-1">
      {items.map((item) => {
        const lowest = item.prices.find((p) => p.price === item.minPrice) ?? item.prices[0]
        const highest = item.prices.find((p) => p.price === item.maxPrice) ?? item.prices[item.prices.length - 1]
        const extraCount = item.prices.length - 2

        return (
          <li key={item.courseId}>
            <Link
              href={`/courses/${item.courseId}`}
              className="flex items-center justify-between py-2 px-2 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-gray-800 truncate">{courseDisplayTitle(item.name)}</p>
                <CourseSummaryLine name={item.name} region={item.region} />
              </div>
              <div className="text-right ml-2 flex-shrink-0 max-w-[130px]">
                <p className="text-[11px] font-bold text-blue-600 truncate">
                  최저 {lowest?.sourceName} {formatPriceCompact(item.minPrice)}
                </p>
                <p className="text-[10px] text-gray-400 truncate">
                  최고 {highest?.sourceName} · {item.diffRate.toFixed(1)}% 차이
                  {extraCount > 0 && ` +${extraCount}`}
                </p>
              </div>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export function MarketSidebar() {
  const { data: riseData, isLoading: riseLoading, error: riseError, mutate: retryRise } = useTopMovers('rise')
  const { data: fallData, isLoading: fallLoading, error: fallError, mutate: retryFall } = useTopMovers('fall')
  const { data: compData, isLoading: compLoading, error: compError, mutate: retryComp } = useSourceComparison()

  return (
    <div className="flex flex-col gap-6 px-4 py-6">
      {/* 급상승 */}
      <div>
        <div className="flex items-center gap-1.5 mb-3">
          <TrendingUp size={15} className="text-red-500" />
          <h3 className="text-sm font-bold text-gray-800">급상승 TOP5</h3>
          <span className="text-[11px] text-gray-400 ml-1">7일</span>
        </div>
        {riseLoading ? (
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex justify-between py-2">
                <div className="space-y-1">
                  <div className="h-3 w-24 bg-gray-100 rounded animate-pulse" />
                  <div className="h-2.5 w-14 bg-gray-100 rounded animate-pulse" />
                </div>
                <div className="h-3 w-12 bg-gray-100 rounded animate-pulse" />
              </div>
            ))}
          </div>
        ) : riseError && !riseData ? (
          <RetryNotice title={LOAD_FAILED} onRetry={() => retryRise()} className="py-3" />
        ) : (
          <MoverList items={riseData?.content ?? []} type="rise" />
        )}
      </div>

      <div className="border-t border-gray-100" />

      {/* 급하락 */}
      <div>
        <div className="flex items-center gap-1.5 mb-3">
          <TrendingDown size={15} className="text-blue-500" />
          <h3 className="text-sm font-bold text-gray-800">급하락 TOP5</h3>
          <span className="text-[11px] text-gray-400 ml-1">7일</span>
        </div>
        {fallLoading ? (
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex justify-between py-2">
                <div className="space-y-1">
                  <div className="h-3 w-24 bg-gray-100 rounded animate-pulse" />
                  <div className="h-2.5 w-14 bg-gray-100 rounded animate-pulse" />
                </div>
                <div className="h-3 w-12 bg-gray-100 rounded animate-pulse" />
              </div>
            ))}
          </div>
        ) : fallError && !fallData ? (
          <RetryNotice title={LOAD_FAILED} onRetry={() => retryFall()} className="py-3" />
        ) : (
          <MoverList items={fallData?.content ?? []} type="fall" />
        )}
      </div>

      <div className="border-t border-gray-100" />

      {/* 거래소 간 가격 차이 */}
      <div>
        <div className="flex items-center gap-1.5 mb-3">
          <ArrowLeftRight size={15} className="text-purple-500" />
          <h3 className="text-sm font-bold text-gray-800">거래소 간 가격 차이</h3>
          <span className="text-[11px] text-gray-400 ml-1">TOP5</span>
        </div>
        {compLoading ? (
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex justify-between py-2">
                <div className="space-y-1">
                  <div className="h-3 w-24 bg-gray-100 rounded animate-pulse" />
                  <div className="h-2.5 w-14 bg-gray-100 rounded animate-pulse" />
                </div>
                <div className="h-3 w-16 bg-gray-100 rounded animate-pulse" />
              </div>
            ))}
          </div>
        ) : compError && !compData ? (
          <RetryNotice title={LOAD_FAILED} onRetry={() => retryComp()} className="py-3" />
        ) : (
          <ComparisonList items={compData ?? []} />
        )}
      </div>

      <div className="border-t border-gray-100" />

      {/* 랭킹 전체 보기 */}
      <Link
        href="/ranking"
        className="flex items-center justify-center py-2 text-xs text-blue-500 font-medium hover:underline"
      >
        전체 랭킹 보기 →
      </Link>
    </div>
  )
}
