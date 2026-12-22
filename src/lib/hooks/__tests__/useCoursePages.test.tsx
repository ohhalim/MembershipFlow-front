import { act, renderHook, waitFor } from '@testing-library/react'
import { SWRConfig } from 'swr'
import type { ReactNode } from 'react'
import { ApiError } from '@/lib/api/client'
import { useCourseList, useRankingInfinite } from '../useCourses'

const mockGetList = jest.fn()
const mockGetRankingPage = jest.fn()
jest.mock('@/lib/api/courses', () => ({
  coursesApi: {
    getList: (...args: unknown[]) => mockGetList(...args),
    getRankingPage: (...args: unknown[]) => mockGetRankingPage(...args),
  },
}))

function wrapper({ children }: { children: ReactNode }) {
  return (
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
  )
}

const rateLimited = new ApiError(429, 'RATE_LIMITED', '요청 제한')
const listPages = () => mockGetList.mock.calls.map(([, page]) => page)
const rankingPages = () => mockGetRankingPage.mock.calls.map(([, , page]) => page)

describe('목록 페이지 요청', () => {
  beforeEach(() => {
    mockGetList.mockReset().mockImplementation(async (_params, page: number) => ({
      content: [{ id: page }], last: page === 3, totalElements: 4,
    }))
    mockGetRankingPage.mockReset().mockImplementation(async (_type, _period, page: number) => ({
      content: [{ courseId: page }], hasNext: page < 3, totalElements: 4,
    }))
  })

  it('다음 페이지를 불러올 때 첫 페이지를 다시 요청하지 않는다', async () => {
    const { result } = renderHook(() => useCourseList(), { wrapper })
    await waitFor(() => expect(result.current.courses).toHaveLength(1))

    act(() => result.current.loadMore())
    await waitFor(() => expect(result.current.courses).toHaveLength(2))
    act(() => result.current.loadMore())
    await waitFor(() => expect(result.current.courses).toHaveLength(3))

    expect(listPages()).toEqual([0, 1, 2])
  })

  it('첫 페이지가 실패하면 오류를 알리고 다시 시도하면 목록을 채운다', async () => {
    mockGetList.mockRejectedValueOnce(rateLimited)
    const { result } = renderHook(() => useCourseList(), { wrapper })
    await waitFor(() => expect(result.current.error).toBe(rateLimited))

    await act(async () => { await result.current.retry() })

    await waitFor(() => expect(result.current.courses).toHaveLength(1))
    expect(result.current.error).toBeUndefined()
  })

  it('추가 페이지가 실패하면 받은 목록을 유지하고 실패한 페이지만 다시 요청한다', async () => {
    const { result } = renderHook(() => useCourseList(), { wrapper })
    await waitFor(() => expect(result.current.courses).toHaveLength(1))

    mockGetList.mockRejectedValueOnce(rateLimited)
    act(() => result.current.loadMore())
    await waitFor(() => expect(result.current.error).toBe(rateLimited))
    expect(result.current.courses).toHaveLength(1)

    await act(async () => { await result.current.retry() })

    await waitFor(() => expect(result.current.courses).toHaveLength(2))
    expect(listPages()).toEqual([0, 1, 1])
  })

  it('랭킹도 같은 방식으로 실패한 페이지만 다시 요청한다', async () => {
    const { result } = renderHook(() => useRankingInfinite('rise', 7), { wrapper })
    await waitFor(() => expect(result.current.items).toHaveLength(1))

    mockGetRankingPage.mockRejectedValueOnce(rateLimited)
    act(() => result.current.loadMore())
    await waitFor(() => expect(result.current.error).toBe(rateLimited))

    await act(async () => { await result.current.retry() })

    await waitFor(() => expect(result.current.items).toHaveLength(2))
    expect(rankingPages()).toEqual([0, 1, 1])
  })
})
