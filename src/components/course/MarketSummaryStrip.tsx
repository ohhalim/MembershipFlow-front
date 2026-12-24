'use client'

import useSWR from 'swr'
import { coursesApi } from '@/lib/api/courses'
import { EXCHANGE_COUNT } from '@/lib/exchanges'

const STRIP_CLASS_NAME = 'flex items-center gap-3 px-4 py-2 text-xs text-gray-500 bg-gray-50 border-y border-gray-100'

export function MarketSummaryStrip() {
  const { data, error } = useSWR('/courses/summary', () => coursesApi.getSummary(), {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
  })

  if (!data) return error ? null : <div aria-hidden="true" className={STRIP_CLASS_NAME}>&nbsp;</div>

  // 최대 격차율은 개별 거래소 데이터 오류(예: 시세닷컴 오기입)가 지배적이라
  // 헤드라인으로 노출하면 사용자에게 오해를 줄 수 있어 표시하지 않음 — 종목 수만 노출
  const hasSpread = typeof data.comparedCourses === 'number'

  return (
    <div className={STRIP_CLASS_NAME}>
      {hasSpread ? (
        <>
          <span className="hidden sm:inline font-semibold text-blue-600">{EXCHANGE_COUNT}개 거래소 비교</span>
          <span aria-hidden="true" className="hidden sm:inline text-gray-300">|</span>
          <UpdatedToday count={data.updatedToday} />
          <span aria-hidden="true" className="text-gray-300">|</span>
          <span>
            2곳 이상 비교 <b className="text-gray-800 font-semibold">{data.comparedCourses}</b>개
          </span>
        </>
      ) : (
        <>
          <span className="font-semibold text-blue-600">{EXCHANGE_COUNT}개 거래소 비교 중</span>
          <span aria-hidden="true" className="text-gray-300">|</span>
          <UpdatedToday count={data.updatedToday} />
          <span aria-hidden="true" className="text-gray-300">|</span>
          <span>
            상승 <b className="text-red-600 font-semibold">{data.risers}</b>
          </span>
          <span>
            하락 <b className="text-blue-600 font-semibold">{data.fallers}</b>
          </span>
        </>
      )}
    </div>
  )
}

function UpdatedToday({ count }: { count: number }) {
  if (count === 0) return <span>매일 오전 7시 갱신</span>
  return (
    <span>
      오늘 시세 갱신 <b className="text-gray-800 font-semibold">{count}</b>개
    </span>
  )
}
