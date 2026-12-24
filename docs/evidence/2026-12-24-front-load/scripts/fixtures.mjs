const SOURCES = ['동아골프', '동부회원권', '회원권 쿨거래', 'KB회원권거래소', '회원권SEARCH']
const REGIONS = ['경기', '강원', null, '충북']
const TYPES = ['REGULAR', 'PREFERRED', 'WEEKDAY']
const COLLECTED_AT = '2026-12-23T07:00:10'

function priceOf(index) {
  return 50_000_000 + index * 13_500_000
}

function sourcesOf(index) {
  return SOURCES.slice(0, 1 + (index % SOURCES.length)).map((source, order) => ({
    source,
    price: priceOf(index) + order * 1_500_000,
  }))
}

const courses = Array.from({ length: 20 }, (_, index) => ({
  id: index + 1,
  name: `측정용골프장${index + 1}`,
  region: REGIONS[index % REGIONS.length],
  category: 'GOLF',
  membershipType: TYPES[index % TYPES.length],
  latestPrice: priceOf(index),
  updatedAt: COLLECTED_AT,
  changeRate: 0,
  sourcePrices: sourcesOf(index),
}))

const TOTAL_COURSES = 322

function courseList(url) {
  const page = Number(url.searchParams.get('page') ?? 0)
  return {
    content: courses.map((course) => ({ ...course, id: page * courses.length + course.id })),
    last: (page + 1) * courses.length >= TOTAL_COURSES,
    totalElements: TOTAL_COURSES,
  }
}

function courseDetail(id) {
  const index = 4
  const prices = sourcesOf(index)
  return {
    ...courses[index],
    id,
    sources: prices.map(({ source, price }, order) => ({
      sourceName: source,
      sourceUrl: 'https://example.com',
      price,
      updatedAt: COLLECTED_AT,
      isLowest: order === 0,
    })),
    info: {
      address: '경기 측정시 측정구 측정로 1',
      membershipIntro: '측정에 쓰는 고정 문장입니다. '.repeat(12).trim(),
      courseIntro: '측정에 쓰는 고정 문장입니다. '.repeat(12).trim(),
      priceOutlook: null,
      greenFees: [
        { grade: '정회원', weekday: 80_000, weekend: 90_000 },
        { grade: '비회원', weekday: 180_000, weekend: 240_000 },
      ],
      caddieFee: '팀당 15만원',
      cartFee: '팀당 10만원',
    },
  }
}

function priceChart(subscriber) {
  const days = subscriber ? 30 : 8
  const points = Array.from({ length: days }, (_, index) => {
    const date = new Date(Date.UTC(2026, 11, 23 - (days - 1 - index)))
    const minPrice = 104_000_000 + (index % 5) * 500_000
    return { date: date.toISOString().slice(0, 10), avgPrice: minPrice + 1_000_000, minPrice }
  })
  return {
    interval: 'DAY',
    from: points[0].date,
    to: points[points.length - 1].date,
    points,
    subscriptionRequired: !subscriber,
  }
}

function ranking(url) {
  const sign = url.searchParams.get('sort') === 'LOSS' ? -1 : 1
  return {
    content: courses.map((course, index) => ({
      rank: index + 1,
      courseId: course.id,
      name: course.name,
      region: course.region,
      membershipType: course.membershipType,
      currentPrice: course.latestPrice,
      changeRate: sign * (10 - index * 0.4),
    })),
    page: 0,
    size: 20,
    totalElements: 45,
    hasNext: true,
  }
}

const comparison = courses.slice(2, 7).map((course) => {
  const prices = course.sourcePrices.map(({ source, price }) => ({ sourceName: source, price }))
  const all = prices.map(({ price }) => price)
  const minPrice = Math.min(...all)
  const maxPrice = Math.max(...all)
  return {
    courseId: course.id,
    name: course.name,
    region: course.region,
    courseType: 'GOLF',
    prices,
    minPrice,
    maxPrice,
    diffAmount: maxPrice - minPrice,
    diffRate: ((maxPrice - minPrice) / minPrice) * 100,
  }
})

const plans = [
  { id: 3, code: 'MONTHLY', name: '월간 구독', price: 10_000, billingCycle: 'MONTHLY', description: '목표가 알림 + 차트 전체 기간 + 찜 무제한' },
  { id: 4, code: 'ANNUAL', name: '연간 구독', price: 90_000, billingCycle: 'ANNUAL', description: '목표가 알림 + 차트 전체 기간 + 찜 무제한' },
]

const PUBLIC = {
  '/api/v1/attendances/participants/today': () => ({ count: 0, inPeriod: false }),
  '/api/v1/courses/summary': () => ({ updatedToday: 322, risers: 6, fallers: 3, comparedCourses: 166, maxSpreadRate: 75 }),
  '/api/v1/courses': courseList,
  '/api/v1/courses/ranking': ranking,
  '/api/v1/courses/source-comparison': () => comparison,
  '/api/v1/subscriptions/plans': () => plans,
}

const MEMBER = {
  '/api/v1/auth/me': () => ({ id: 1, email: 'member@example.com', name: '측정회원' }),
  '/api/v1/auth/profile': () => ({
    name: '측정회원',
    email: 'member@example.com',
    profileImageUrl: null,
    provider: 'GOOGLE',
    joinedAt: '2026-06-27T15:30:00',
  }),
  '/api/v1/attendances/me': () => ({
    attendedToday: false,
    dayNo: 0,
    couponCount: 0,
    couponLimitReached: false,
    inPeriod: false,
  }),
  '/api/v1/coupons/me': () => [],
  '/api/v1/watchlist': () => [1, 2, 3].map((id) => ({
    id,
    courseId: id,
    courseName: courses[id].name,
    region: courses[id].region,
    targetPrice: id === 3 ? null : 60_000_000,
    alertYn: id !== 3,
    latestPrice: courses[id].latestPrice,
    createdAt: '2026-12-01T00:00:00',
  })),
  '/api/v1/alerts': () => [1, 2].map((id) => ({
    id,
    courseId: id,
    courseName: courses[id].name,
    triggeredPrice: 60_000_000,
    targetPrice: 60_000_000,
    sourceName: '동아골프',
    sentAt: '2026-12-23T07:00:30',
    readAt: id === 1 ? null : '2026-12-23T08:00:00',
  })),
  '/api/v1/subscriptions/me': () => ({
    id: 1,
    plan: plans[0],
    status: 'ACTIVE',
    serviceActive: true,
    startedAt: '2026-12-01T00:00:00',
    nextBillingAt: '2027-01-01T00:00:00',
    serviceEndsAt: null,
    cancelledAt: null,
    cardCompany: null,
    cardNumberMasked: null,
  }),
}

export function respond(url, member) {
  const shared = PUBLIC[url.pathname]
  if (shared) return { status: 200, body: shared(url) }

  const detail = url.pathname.match(/^\/api\/v1\/courses\/(\d+)$/)
  if (detail) return { status: 200, body: courseDetail(Number(detail[1])) }
  if (/^\/api\/v1\/courses\/\d+\/prices$/.test(url.pathname)) return { status: 200, body: priceChart(member) }

  if (!member) return { status: 401, body: { code: 'UNAUTHORIZED', message: '로그인이 필요합니다', status: 401 } }
  const own = MEMBER[url.pathname]
  if (own) return { status: 200, body: own(url) }
  return { status: 404, body: { code: 'NOT_FOUND', message: '고정 응답 없음', status: 404 } }
}
