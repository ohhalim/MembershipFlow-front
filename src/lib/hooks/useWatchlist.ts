'use client'

import useSWR, { useSWRConfig } from 'swr'
import { ApiError } from '@/lib/api/client'
import { watchlistApi } from '@/lib/api/watchlist'
import type { WatchlistItem, WatchlistAddRequest, WatchlistUpdateRequest } from '@/lib/types'

const KEY = '/api/v1/watchlist'

export function useWatchlist(enabled = true) {
  const { mutate } = useSWRConfig()
  const swr = useSWR<WatchlistItem[]>(enabled ? KEY : null, watchlistApi.getList, {
    onErrorRetry: (error, _key, _config, revalidate, { retryCount }) => {
      if (error?.status === 401) return
      if (retryCount >= 2) return
      setTimeout(() => revalidate({ retryCount }), 3000)
    },
  })

  async function add(body: WatchlistAddRequest) {
    const item = await watchlistApi.add(body)
    await mutate(KEY)
    return item
  }

  async function update(id: number, body: WatchlistUpdateRequest) {
    const item = await watchlistApi.update(id, body)
    await mutate(KEY)
    return item
  }

  async function remove(id: number) {
    await watchlistApi.remove(id)
    await mutate(KEY)
  }

  async function disableAlert(id: number) {
    const item = (await watchlistApi.getList()).find((entry) => entry.id === id)
    if (!item) throw new ApiError(404, 'WATCHLIST_NOT_FOUND', '관심 종목을 찾을 수 없습니다')
    return update(id, { targetPrice: item.targetPrice, alertYn: false })
  }

  async function refresh() {
    await mutate(KEY)
  }

  return { ...swr, add, update, remove, disableAlert, refresh }
}
