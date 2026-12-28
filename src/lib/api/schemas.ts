import * as z from 'zod'

const nullableText = z.string().nullable()

export const courseSourcePriceSchema = z.object({
  source: z.string(),
  price: z.number(),
  needsCheck: z.boolean().optional(),
})

export const courseSchema = z.object({
  id: z.number(),
  name: z.string(),
  region: nullableText,
  category: z.enum(['GOLF', 'CONDO', 'FITNESS']),
  membershipType: z.string(),
  latestPrice: z.number().nullable(),
  changeRate: z.number().nullable(),
  updatedAt: nullableText,
  sourcePrices: z.array(courseSourcePriceSchema).optional(),
})

const greenFeeSchema = z.object({
  grade: nullableText,
  weekday: z.number().nullable(),
  weekend: z.number().nullable(),
})

const courseInfoSchema = z.object({
  address: nullableText.optional(),
  membershipIntro: nullableText.optional(),
  courseIntro: nullableText.optional(),
  priceOutlook: nullableText.optional(),
  greenFees: z.array(greenFeeSchema).nullable().optional(),
  caddieFee: nullableText.optional(),
  cartFee: nullableText.optional(),
})

const sourcePriceSchema = z.object({
  sourceName: z.string(),
  sourceUrl: z.string().nullable().optional(),
  price: z.number(),
  updatedAt: z.string(),
  isLowest: z.boolean(),
  needsCheck: z.boolean().optional(),
})

export const courseDetailSchema = courseSchema.extend({
  sources: z.array(sourcePriceSchema),
  info: courseInfoSchema.nullable().optional(),
})

export const courseListPageSchema = z.object({
  content: z.array(courseSchema),
  last: z.boolean(),
  totalElements: z.number(),
})

export const courseIdPageSchema = z.object({
  content: z.array(z.object({ id: z.number() })),
  last: z.boolean(),
})

export const priceChartSchema = z.object({
  interval: z.string(),
  from: z.string(),
  to: z.string(),
  points: z.array(z.object({
    date: z.string(),
    avgPrice: z.number(),
    minPrice: z.number(),
  })),
  subscriptionRequired: z.boolean(),
})

export const sourceComparisonSchema = z.array(z.object({
  courseId: z.number(),
  name: z.string(),
  region: nullableText,
  courseType: nullableText,
  prices: z.array(z.object({ sourceName: z.string(), price: z.number() })),
  minPrice: z.number(),
  maxPrice: z.number(),
  diffAmount: z.number(),
  diffRate: z.number(),
}))

export const marketSummarySchema = z.object({
  updatedToday: z.number(),
  risers: z.number(),
  fallers: z.number(),
  comparedCourses: z.number().optional(),
  maxSpreadRate: z.number().optional(),
})

export const rankingPageSchema = z.object({
  content: z.array(z.object({
    rank: z.number(),
    courseId: z.number(),
    name: z.string(),
    region: nullableText,
    membershipType: nullableText.optional(),
    currentPrice: z.number(),
    changeRate: z.number(),
  })),
  page: z.number(),
  size: z.number(),
  totalElements: z.number(),
  hasNext: z.boolean(),
})

export const watchlistItemSchema = z.object({
  id: z.number(),
  courseId: z.number(),
  courseName: z.string(),
  region: nullableText,
  targetPrice: z.number().nullable(),
  alertYn: z.boolean(),
  latestPrice: z.number().nullable(),
  createdAt: z.string(),
})

export const alertSchema = z.object({
  id: z.number(),
  courseId: z.number(),
  courseName: z.string(),
  triggeredPrice: z.number(),
  targetPrice: z.number(),
  sourceName: z.string(),
  sentAt: z.string(),
  readAt: nullableText,
})

export const subscriptionPlanSchema = z.object({
  id: z.number(),
  code: z.string(),
  name: z.string(),
  price: z.number(),
  billingCycle: z.enum(['MONTHLY', 'ANNUAL']),
  description: z.string(),
})

export const billingPrepareSchema = z.object({
  customerKey: z.string(),
  clientKey: z.string(),
  planId: z.number(),
})

export const paddleTransactionSchema = z.object({
  transactionId: z.string().startsWith('txn_'),
  discountRate: z.number().nullable().optional(),
})

export const couponSchema = z.object({
  id: z.number(),
  discountRate: z.number(),
  status: z.enum(['AVAILABLE', 'USED', 'EXPIRED']),
  expiresAt: z.string(),
  usedAt: z.string().nullable(),
  createdAt: z.string(),
})

export const mySubscriptionSchema = z.object({
  id: z.number(),
  plan: z.object({
    id: z.number(),
    code: z.string(),
    name: z.string(),
    price: z.number(),
    billingCycle: z.enum(['MONTHLY', 'ANNUAL']),
  }),
  status: z.enum(['ACTIVE', 'CANCELLED', 'SUSPENDED', 'PAYMENT_FAILED']),
  serviceActive: z.boolean(),
  cancelRequired: z.boolean().optional(),
  serviceEndsAt: nullableText,
  startedAt: z.string(),
  nextBillingAt: nullableText,
  cardNumberMasked: nullableText,
  cardCompany: nullableText,
  cancelledAt: nullableText,
})

export const cancelResponseSchema = z.object({
  id: z.number(),
  status: z.enum(['ACTIVE', 'CANCELLED', 'SUSPENDED', 'PAYMENT_FAILED']),
  cancelledAt: z.string(),
  serviceEndsAt: z.string(),
})

export const authUserSchema = z.object({
  id: z.number(),
  email: z.string(),
  name: z.string(),
})

export const memberProfileSchema = z.object({
  name: z.string(),
  email: z.string(),
  profileImageUrl: z.string().nullable(),
  provider: z.string(),
  joinedAt: z.string(),
})

export const attendanceStatusSchema = z.object({
  attendedToday: z.boolean(),
  dayNo: z.number(),
  couponCount: z.number(),
  couponLimitReached: z.boolean(),
  inPeriod: z.boolean(),
})

export const attendanceResultSchema = z.object({
  attendDate: z.string(),
  dayNo: z.number(),
  streakBroken: z.boolean(),
})

export const participantCountSchema = z.object({
  count: z.number(),
  inPeriod: z.boolean(),
})

export const agentProposalSchema = z.object({
  courseId: z.number(),
  courseName: z.string(),
  targetPrice: z.number(),
  currentPrice: z.number().nullable(),
  watchlistId: z.number().nullable(),
  subscriber: z.boolean(),
  membershipType: nullableText.optional(),
})

export const agentChangeSchema = z.object({
  kind: z.enum(['DISABLE_ALERT', 'REMOVE_WATCHLIST']),
  watchlistId: z.number(),
  courseId: z.number(),
  courseName: z.string(),
  targetPrice: z.number().nullable(),
  alertEnabled: z.boolean(),
  membershipType: nullableText.optional(),
})

export const agentChatResponseSchema = z.object({
  reply: z.string(),
  proposal: agentProposalSchema.nullable(),
  change: agentChangeSchema.nullish().catch(null),
  remaining: z.number(),
})
