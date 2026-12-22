export const LOW_PRICE_NOTICE_RATE = 20

export function lowPriceNotice(prices: number[]): string | null {
  const [lowest, second] = [...prices].sort((a, b) => a - b)
  if (second === undefined || second <= 0) return null

  const gapRate = ((second - lowest) / second) * 100
  if (gapRate < LOW_PRICE_NOTICE_RATE) return null
  return `다른 거래소보다 ${Math.round(gapRate)}% 낮은 시세입니다. 거래소에 먼저 확인해 보세요.`
}
