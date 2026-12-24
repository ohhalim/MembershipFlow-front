import type { ReactNode } from 'react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { SWRConfig } from 'swr'
import { watchlistApi } from '@/lib/api/watchlist'
import { useWatchlist } from '../useWatchlist'

jest.mock('@/lib/api/watchlist', () => ({
  watchlistApi: {
    getList: jest.fn(),
    add: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  },
}))

const mockGetList = jest.mocked(watchlistApi.getList)
const mockUpdate = jest.mocked(watchlistApi.update)

const item = {
  id: 55,
  courseId: 10,
  courseName: '레이크사이드CC',
  region: '경기',
  targetPrice: 800_000_000,
  alertYn: true,
  latestPrice: 1_045_000_000,
  createdAt: '2026-12-21T15:00:00',
}

function wrapper({ children }: { children: ReactNode }) {
  return <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig>
}

describe('useWatchlist', () => {
  beforeEach(() => jest.clearAllMocks())

  it('비로그인 공개 화면에서는 관심목록 API를 호출하지 않는다', () => {
    renderHook(() => useWatchlist(false), { wrapper })

    expect(watchlistApi.getList).not.toHaveBeenCalled()
  })

  it('알림을 끌 때 지금 저장된 목표가를 함께 보내 목표가를 지키고 목록을 새로 고친다', async () => {
    mockGetList.mockResolvedValue([item])
    mockUpdate.mockImplementation(async (_, body) => {
      const updated = { ...item, alertYn: body.alertYn, targetPrice: body.targetPrice ?? null }
      mockGetList.mockResolvedValue([updated])
      return updated
    })
    const { result } = renderHook(() => ({ list: useWatchlist(), chat: useWatchlist(false) }), { wrapper })
    await waitFor(() => expect(result.current.list.data).toEqual([item]))

    await act(async () => {
      await result.current.chat.disableAlert(55)
    })

    expect(mockUpdate).toHaveBeenCalledWith(55, { targetPrice: 800_000_000, alertYn: false })
    expect(result.current.list.data).toEqual([{ ...item, alertYn: false }])
  })

  it('이미 삭제된 종목의 알림은 끄지 않고 404로 알린다', async () => {
    mockGetList.mockResolvedValue([])
    const { result } = renderHook(() => useWatchlist(false), { wrapper })

    await expect(result.current.disableAlert(55)).rejects.toMatchObject({ status: 404 })
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it('refresh는 목록을 다시 불러온다', async () => {
    mockGetList.mockResolvedValueOnce([item]).mockResolvedValue([])
    const { result } = renderHook(() => ({ list: useWatchlist(), chat: useWatchlist(false) }), { wrapper })
    await waitFor(() => expect(result.current.list.data).toEqual([item]))

    await act(async () => {
      await result.current.chat.refresh()
    })

    expect(result.current.list.data).toEqual([])
  })
})
