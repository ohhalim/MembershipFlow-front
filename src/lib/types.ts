// ─── Domain Types ────────────────────────────────────────────────────────────

export type CourseCategory = 'GOLF' | 'CONDO' | 'FITNESS'

export interface Course {
  id: number
  name: string
  region: string | null
  category: CourseCategory
  membershipType: string
  latestPrice: number | null
  changeRate: number | null  // percentage (+ 상승 / - 하락)
  updatedAt: string | null
  sourcePrices?: CourseSourcePrice[]  // 거래소별 최신가
}

export interface CourseSourcePrice {
  source: string
  price: number
  needsCheck?: boolean
}

export interface MarketSummary {
  updatedToday: number
  risers: number
  fallers: number
  /** 2개 이상 거래소에 가격이 있어 비교 가능한 종목 수 */
  comparedCourses?: number
  /** 최대 거래소간 가격차율 (%) */
  maxSpreadRate?: number
}

export interface CourseDetail extends Course {
  sources: SourcePrice[]
  info?: CourseInfo | null
}

export interface GreenFee {
  grade: string | null
  weekday: number | null
  weekend: number | null
}

export interface CourseInfo {
  address?: string | null
  membershipIntro?: string | null
  courseIntro?: string | null
  priceOutlook?: string | null
  greenFees?: GreenFee[] | null
  caddieFee?: string | null
  cartFee?: string | null
}

export interface SourcePrice {
  sourceName: string
  price: number
  updatedAt: string
  isLowest: boolean
  needsCheck?: boolean
  sourceUrl?: string | null
}

export interface PricePoint {
  date: string
  price: number
}

export type ChartPeriod = '1d' | '1w' | '1m' | '3m' | '1y'

export interface PriceChartData {
  interval: string
  from: string
  to: string
  points: PricePoint[]
  subscriptionRequired: boolean
}

// ─── Ranking ─────────────────────────────────────────────────────────────────

export type RankingType = 'rise' | 'fall'
export type RankingPeriod = 7 | 30 | 90

export interface RankingItem {
  rank: number
  courseId: number
  courseName: string
  region: string | null
  membershipType?: string | null
  latestPrice: number
  changeRate: number
}

// ─── Source Comparison ───────────────────────────────────────────────────────

export interface SourceComparisonPrice {
  sourceName: string
  price: number
}

export interface SourceComparisonItem {
  courseId: number
  name: string
  region: string | null
  courseType: string | null
  prices: SourceComparisonPrice[]
  minPrice: number
  maxPrice: number
  diffAmount: number
  diffRate: number
}

// ─── Watchlist ───────────────────────────────────────────────────────────────

export interface WatchlistItem {
  id: number
  courseId: number
  courseName: string
  region: string | null
  targetPrice: number | null
  alertYn: boolean
  latestPrice: number | null
  createdAt: string
}

export interface WatchlistAddRequest {
  courseId: number
  targetPrice: number | null
  alertYn: boolean
}

export interface WatchlistUpdateRequest {
  targetPrice: number | null
  alertYn: boolean
}

// ─── Subscription ─────────────────────────────────────────────────────────────

export type BillingCycle = 'MONTHLY' | 'ANNUAL'

export interface SubscriptionPlan {
  id: number
  code: string
  name: string
  price: number
  billingCycle: BillingCycle
  description: string
}

export interface BillingPrepareResponse {
  customerKey: string
  clientKey: string
  planId: number
}

export interface PaddleTransactionResponse {
  transactionId: string
  discountRate?: number | null
}

export interface MySubscription {
  id: number
  plan: { id: number; code: string; name: string; price: number; billingCycle: BillingCycle }
  status: 'ACTIVE' | 'CANCELLED' | 'SUSPENDED' | 'PAYMENT_FAILED'
  serviceActive: boolean
  cancelRequired?: boolean
  serviceEndsAt: string | null
  startedAt: string
  nextBillingAt: string | null
  cardNumberMasked: string | null
  cardCompany: string | null
  cancelledAt: string | null
}

// ─── Alert (목표가 알림) ────────────────────────────────────────────────────────

export interface Alert {
  id: number
  courseId: number
  courseName: string
  triggeredPrice: number
  targetPrice: number
  sourceName: string
  sentAt: string
  readAt: string | null
}

// ─── API Error ────────────────────────────────────────────────────────────────

export interface ApiErrorBody {
  code: string
  message: string
}
