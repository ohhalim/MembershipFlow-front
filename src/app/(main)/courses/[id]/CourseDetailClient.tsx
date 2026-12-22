'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { Heart, ChevronLeft, ExternalLink, MapPin } from 'lucide-react'
import {
  LineChart, Line, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid,
} from 'recharts'
import { Header } from '@/components/layout/Header'
import { Badge } from '@/components/ui/Badge'
import { Skeleton } from '@/components/ui/Skeleton'
import { RetryNotice } from '@/components/ui/RetryNotice'
import { ChoiceButton } from '@/components/ui/ChoiceButton'
import { isNotFound, useCourseDetail, usePriceHistory } from '@/lib/hooks/useCourses'
import { useWatchlist } from '@/lib/hooks/useWatchlist'
import { formatPrice, formatPriceCompact, formatChangeRate, changeRateColor, formatCategory, formatCollectedAt, formatStaleness, isStale } from '@/lib/utils'
import { cn } from '@/lib/cn'
import type { ChartPeriod, CourseInfo } from '@/lib/types'
import { courseDisplayMeta, courseDisplayTitle } from '@/lib/courseDisplay'
import { useAuth } from '@/lib/auth'
import { ApiError } from '@/lib/api/client'
import { proposalErrorMessage } from '@/lib/api/agent'
import { rememberPostLoginPath } from '@/lib/postLoginRedirect'
import { calculatePriceChartDomain } from '@/lib/priceChart'
import { lowPriceNotice } from '@/lib/lowPriceNotice'
import { streetAddress } from '@/lib/courseInfo'

const PERIODS: { label: string; value: ChartPeriod }[] = [
  { label: '1일', value: '1d' },
  { label: '1주', value: '1w' },
  { label: '1개월', value: '1m' },
  { label: '3개월', value: '3m' },
  { label: '1년', value: '1y' },
]

interface WatchNotice {
  message: string
  failed?: boolean
  limitReached?: boolean
}

export function CourseDetailClient() {
  const params = useParams()
  const router = useRouter()
  const id = Number(params.id)
  const [period, setPeriod] = useState<ChartPeriod>('1m')
  const [heartLoading, setHeartLoading] = useState(false)
  const [watchNotice, setWatchNotice] = useState<WatchNotice | null>(null)
  const { isAuthenticated, isLoading: authLoading } = useAuth()

  const { data: course, isLoading: courseLoading, error: courseError, mutate: retryCourse } = useCourseDetail(id)
  const {
    data: priceChart,
    isLoading: historyLoading,
    error: historyError,
    mutate: retryPriceHistory,
  } = usePriceHistory(id, period)
  const { data: watchlist, add: addWatch, remove: removeWatch } = useWatchlist(isAuthenticated)

  const watchlistItem = watchlist?.find((w) => w.courseId === id)
  const isWatched = !!watchlistItem
  const history = priceChart?.points
  const priceChartDomain = calculatePriceChartDomain(history)
  const sources = [...(course?.sources ?? [])].sort(
    (a, b) => Number(b.isLowest) - Number(a.isLowest) || a.price - b.price,
  )
  const lowestSources = sources.filter((source) => source.isLowest)
  const priceNotice = lowPriceNotice(sources.map((source) => source.price))
  const collectedAt = course?.updatedAt ? formatCollectedAt(course.updatedAt) : null

  async function handleToggleWatchlist() {
    if (!isAuthenticated) {
      rememberPostLoginPath(`/courses/${id}`)
      router.push('/login')
      return
    }
    if (heartLoading) return
    setHeartLoading(true)
    setWatchNotice(null)
    try {
      if (isWatched) {
        await removeWatch(watchlistItem.id)
        setWatchNotice({ message: '관심 종목에서 삭제했습니다.' })
      } else {
        await addWatch({ courseId: id, targetPrice: null, alertYn: false })
        setWatchNotice({ message: '관심 종목에 추가했습니다.' })
      }
    } catch (error) {
      setWatchNotice(watchFailureNotice(error, isWatched))
    } finally {
      setHeartLoading(false)
    }
  }

  function handleBack() {
    if (window.history.length > 1) router.back()
    else router.replace('/home')
  }

  const backButton = (
    <button onClick={handleBack} aria-label="뒤로 가기" className="-my-2 -ml-3 inline-flex h-11 w-11 items-center justify-center">
      <ChevronLeft size={22} className="text-gray-700" />
    </button>
  )

  if (!courseLoading && !course && courseError) {
    return (
      <>
        <Header title="회원권 정보" left={backButton} />
        {isNotFound(courseError) ? (
          <div role="alert" className="flex flex-col items-center px-4 py-24 text-center">
            <p className="text-sm font-semibold text-gray-700">회원권 정보를 찾을 수 없습니다</p>
            <Link
              href="/home"
              className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              회원권 검색하기
            </Link>
          </div>
        ) : (
          <RetryNotice
            title="회원권 정보를 불러오지 못했습니다"
            description="잠시 뒤 다시 시도해 주세요."
            onRetry={retryCourse}
            className="py-24"
          />
        )}
      </>
    )
  }

  return (
    <>
      <Header
        title={courseLoading ? '' : courseDisplayTitle(course?.name ?? '')}
        left={backButton}
        right={
          <button
            onClick={handleToggleWatchlist}
            disabled={heartLoading || authLoading}
            aria-label={isWatched ? '관심 종목에서 삭제' : '관심 종목에 추가'}
            className="-my-2 -mr-3 inline-flex h-11 w-11 items-center justify-center"
          >
            <Heart
              size={20}
              className={cn(isWatched ? 'fill-red-500 text-red-500' : 'text-gray-500')}
            />
          </button>
        }
      />

      <div role="status" className="px-4">
        {watchNotice && (
          <p
            className={cn(
              'rounded-lg px-3 py-2 text-sm',
              watchNotice.failed ? 'bg-amber-50 text-amber-800' : 'bg-blue-50 text-blue-700',
            )}
          >
            {watchNotice.message}
            {watchNotice.limitReached && (
              <>
                {' '}
                <Link href="/pricing" className="whitespace-nowrap font-semibold underline underline-offset-2">
                  구독 상품 보기
                </Link>
              </>
            )}
          </p>
        )}
      </div>

      <div className="px-4 pt-4 pb-6">
        {/* 가격 헤더 */}
        {courseLoading ? (
          <div className="space-y-2 mb-6">
            <Skeleton className="w-24 h-4" />
            <Skeleton className="w-40 h-8" />
            <Skeleton className="w-20 h-4" />
          </div>
        ) : course ? (
          <div className="mb-6">
            <p className="text-xs text-gray-500 mb-1">
              {[course.region, formatCategory(course.category), ...courseDisplayMeta(course.name, null, course.membershipType)]
                .filter(Boolean).join(' · ')}
            </p>
            {course.latestPrice != null && lowestSources.length > 0 && (
              <p className="text-sm font-semibold text-blue-600">
                {priceLabel(sources.length, lowestSources.map((source) => source.sourceName))}
              </p>
            )}
            {course.latestPrice != null ? (
              <p className="text-2xl font-extrabold text-gray-900">{formatPrice(course.latestPrice)}</p>
            ) : (
              <p className="text-base font-semibold text-gray-600">최근 확인된 시세가 없습니다</p>
            )}
            {course.changeRate != null && (
              <p className="mt-1 text-sm font-medium text-gray-500">
                같은 거래소 기준 최근 7일{' '}
                {course.changeRate === 0 ? '변동 없음' : (
                  <span className={changeRateColor(course.changeRate)}>
                    {formatChangeRate(course.changeRate)}
                  </span>
                )}
              </p>
            )}
            {course.latestPrice != null && collectedAt && (
              <p className="mt-1 text-xs text-gray-500">{collectedAt}</p>
            )}
            {priceNotice && (
              <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{priceNotice}</p>
            )}
          </div>
        ) : null}

        {/* 기간 선택 */}
        <div className="flex gap-1 mb-2">
          {PERIODS.map(({ label, value }) => (
            <ChoiceButton
              key={value}
              selected={period === value}
              onSelect={() => setPeriod(value)}
              pillClassName={cn(
                'rounded-lg',
                period === value ? 'bg-blue-500 text-white' : 'text-gray-600 group-hover:text-gray-900',
              )}
            >
              {label}
            </ChoiceButton>
          ))}
        </div>

        {priceChart?.subscriptionRequired && (
          <p className="mb-3 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-700">
            지금 보이는 구간은 최근 7일입니다. 더 긴 기간은 구독 회원에게 제공됩니다.{' '}
            <Link href="/pricing" className="whitespace-nowrap font-semibold underline underline-offset-2">
              구독 상품 보기
            </Link>
          </p>
        )}

        {/* 차트 */}
        <div className="h-48 -mx-2 mb-6">
          {historyLoading ? (
            <Skeleton className="w-full h-full rounded-xl" />
          ) : historyError ? (
            <div role="alert" className="flex h-full flex-col items-center justify-center gap-2 text-sm text-gray-500">
              <p>시세를 불러오지 못했습니다.</p>
              <button
                type="button"
                onClick={() => retryPriceHistory()}
                className="min-h-11 rounded-lg border border-gray-200 px-4 text-sm font-medium text-gray-700"
              >
                다시 시도
              </button>
            </div>
          ) : !history?.length ? (
            <div className="flex h-full items-center justify-center text-sm text-gray-500">
              선택한 기간의 시세 데이터가 없습니다.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 12, fill: '#6a7282' }}
                  tickFormatter={(v) => v.slice(5)}
                  interval="preserveStartEnd"
                />
                <YAxis
                  domain={priceChartDomain}
                  allowDataOverflow
                  tickCount={6}
                  tick={{ fontSize: 12, fill: '#6a7282' }}
                  tickFormatter={(v) => formatPriceCompact(v)}
                  width={56}
                />
                <Tooltip
                  formatter={(value) => [formatPrice(Number(value)), '시세']}
                  labelFormatter={(label) => label}
                  contentStyle={{ fontSize: 12, borderRadius: 8 }}
                />
                <Line
                  type="monotone"
                  dataKey="price"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={history.length === 1 ? { r: 4, fill: '#3b82f6' } : false}
                  activeDot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* 거래소별 시세 */}
        {!courseLoading && sources.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold text-gray-700 mb-3">거래소별 시세</h2>
            <div className="space-y-2">
              {sources.map((source) => {
                const rowClassName = cn(
                  'flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3',
                  source.sourceUrl && 'hover:bg-gray-100 transition-colors',
                )
                const stale = isStale(source.updatedAt)
                const rowContent = (
                  <>
                    <div className="flex items-center gap-2 min-w-0">
                      <ExternalLink size={14} className="text-gray-400 flex-shrink-0" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm text-gray-700 truncate">{source.sourceName}</span>
                          {source.isLowest && (
                            <Badge variant="blue">최저</Badge>
                          )}
                        </div>
                        <p className={cn('text-xs', stale ? 'text-amber-700' : 'text-gray-500')}>
                          {stale && '⚠ '}{formatStaleness(source.updatedAt)}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-gray-900 flex-shrink-0">
                      {formatPrice(source.price)}
                    </span>
                  </>
                )

                return source.sourceUrl ? (
                  <a
                    key={source.sourceName}
                    href={source.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={rowClassName}
                  >
                    {rowContent}
                  </a>
                ) : (
                  <div key={source.sourceName} className={rowClassName}>
                    {rowContent}
                  </div>
                )
              })}
            </div>
            <p className="mt-3 text-xs text-gray-500">
              거래소가 공개한 호가입니다. 실제 거래 가격은 거래소에 확인해 주세요.
            </p>
          </section>
        )}

        {/* 골프장 정보 (info 있을 때만) */}
        {!courseLoading && course?.info && <CourseInfoSections info={course.info} />}
      </div>
    </>
  )
}

/** 원 단위 숫자를 "68,000원" 형식으로 변환 */
function formatWon(value: number): string {
  return `${value.toLocaleString()}원`
}

function watchFailureNotice(error: unknown, removing: boolean): WatchNotice {
  const code = error instanceof ApiError ? error.code : null
  if (code === 'WATCHLIST_LIMIT_EXCEEDED' || code === 'WATCHLIST_ALREADY_EXISTS') {
    return {
      message: proposalErrorMessage(error),
      failed: true,
      limitReached: code === 'WATCHLIST_LIMIT_EXCEEDED',
    }
  }
  return {
    message: `관심 종목${removing ? '에서 삭제' : '에 추가'}하지 못했습니다. 잠시 뒤 다시 시도해 주세요.`,
    failed: true,
  }
}

function priceLabel(sourceCount: number, lowestNames: string[]): string {
  if (sourceCount === 1) return `확인 시세 (${lowestNames[0]})`
  const others = lowestNames.length > 1 ? ` 외 ${lowestNames.length - 1}곳` : ''
  return `현재 최저가 (${lowestNames[0]}${others})`
}

function CourseInfoSections({ info }: { info: CourseInfo }) {
  const address = streetAddress(info.address)
  const hasFees = (info.greenFees?.length ?? 0) > 0 || !!info.caddieFee || !!info.cartFee
  const intros = [
    { title: '회원권 소개', text: info.membershipIntro },
    { title: '코스 소개', text: info.courseIntro },
  ].filter((item): item is { title: string; text: string } => !!item.text)

  return (
    <>
      {/* 이용 요금 */}
      {hasFees && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-3">이용 요금</h2>
          <div className="bg-gray-50 rounded-xl px-4 py-3 space-y-3">
            {(info.greenFees?.length ?? 0) > 0 && (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-gray-500">
                    <th className="text-left font-medium pb-2">구분</th>
                    <th className="text-right font-medium pb-2">주중</th>
                    <th className="text-right font-medium pb-2">주말</th>
                  </tr>
                </thead>
                <tbody>
                  {info.greenFees!.map((fee, i) => (
                    <tr key={i} className="border-t border-gray-100">
                      <td className="py-2 text-gray-700">{fee.grade ?? '-'}</td>
                      <td className="py-2 text-right font-medium text-gray-900">
                        {fee.weekday != null ? formatWon(fee.weekday) : '-'}
                      </td>
                      <td className="py-2 text-right font-medium text-gray-900">
                        {fee.weekend != null ? formatWon(fee.weekend) : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {info.caddieFee && (
              <div className="flex items-start justify-between gap-4 text-sm">
                <span className="text-gray-500 shrink-0">캐디피</span>
                <span className="text-gray-900 text-right">{info.caddieFee}</span>
              </div>
            )}
            {info.cartFee && (
              <div className="flex items-start justify-between gap-4 text-sm">
                <span className="text-gray-500 shrink-0">카트비</span>
                <span className="text-gray-900 text-right">{info.cartFee}</span>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 위치 */}
      {address && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-3">위치</h2>
          <div className="flex items-start gap-2 bg-gray-50 rounded-xl px-4 py-3">
            <MapPin size={14} className="text-gray-400 mt-0.5 shrink-0" />
            <span className="text-sm text-gray-700">{address}</span>
          </div>
        </section>
      )}

      {/* 골프장 소개 */}
      {intros.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-3">골프장 소개</h2>
          <div className="space-y-2">
            {intros.map(({ title, text }) => (
              <div key={title} className="bg-gray-50 rounded-xl px-4 py-3">
                <h3 className="text-xs font-semibold text-gray-500 mb-1.5">{title}</h3>
                <ExpandableText text={text} />
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  )
}

/** 긴 문단은 3줄로 접고 더보기/접기 토글 제공 */
const EXPAND_THRESHOLD = 100

function ExpandableText({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false)
  const collapsible = text.length > EXPAND_THRESHOLD

  return (
    <div>
      <p
        className={cn(
          'text-sm text-gray-700 leading-relaxed whitespace-pre-line',
          collapsible && !expanded && 'line-clamp-3',
        )}
      >
        {text}
      </p>
      {collapsible && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="-mb-2 inline-flex min-h-11 items-center text-sm font-medium text-gray-600 hover:text-gray-900"
        >
          {expanded ? '접기' : '더보기'}
        </button>
      )}
    </div>
  )
}
