export const LOW_PRICE_NOTICE_RATE = 20

export function lowPriceNotice(prices: number[]): string | null {
  const [lowest, second] = [...prices].sort((a, b) => a - b)
  if (second === undefined || second <= 0) return null

  const gapRate = ((second - lowest) / second) * 100
  if (gapRate < LOW_PRICE_NOTICE_RATE) return null
  return `다른 거래소보다 ${Math.round(gapRate)}% 낮은 시세입니다. 거래소에 먼저 확인해 보세요.`
}

interface NoticePrice {
  sourceName: string
  price: number
  needsCheck?: boolean
}

export function sourcePriceNotice(prices: NoticePrice[]): string | null {
  const compared = prices.filter((item) => !item.needsCheck).map((item) => item.price)
  const excluded = prices.find((item) => item.needsCheck)
  if (!excluded || compared.length === 0) return lowPriceNotice(compared)

  const gapRate = Math.round((1 - excluded.price / Math.min(...compared)) * 100)
  return `${excluded.sourceName} 시세는 다른 거래소보다 ${gapRate}% 낮아 최저가에서 뺐습니다. 거래소에 먼저 확인해 보세요.`
}
