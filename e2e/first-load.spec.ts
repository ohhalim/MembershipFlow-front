import { expect, test, type Page } from '@playwright/test'

const course = {
  id: 28,
  name: '레이크사이드',
  region: '경기',
  category: 'GOLF',
  membershipType: 'REGULAR',
  latestPrice: 1_045_000_000,
  updatedAt: '2026-12-22T07:00:00',
  changeRate: 0,
}

const RESPONSES: Record<string, unknown> = {
  '/api/v1/courses/28': {
    ...course,
    sources: [{
      sourceName: '동아골프',
      sourceUrl: 'https://example.com',
      price: 1_045_000_000,
      updatedAt: '2026-12-22T07:00:00',
      isLowest: true,
    }],
    info: null,
  },
  '/api/v1/courses/28/prices': {
    interval: 'DAY',
    from: '2026-12-21',
    to: '2026-12-22',
    points: [
      { date: '2026-12-21', avgPrice: 1_040_000_000, minPrice: 1_040_000_000 },
      { date: '2026-12-22', avgPrice: 1_045_000_000, minPrice: 1_045_000_000 },
    ],
    subscriptionRequired: false,
  },
}

async function mockAnonymous(page: Page) {
  await page.route('**/api/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path in RESPONSES) return route.fulfill({ json: RESPONSES[path] })
    return route.fulfill(path.startsWith('/api/v1/auth/')
      ? { status: 401, json: { code: 'UNAUTHORIZED', message: '인증이 필요합니다.' } }
      : { status: 404, json: { code: 'NOT_FOUND', message: 'mock 없음' } })
  })
}

async function blockChartScript(page: Page) {
  await page.route('**/_next/static/chunks/*.js', async (route) => {
    const response = await route.fetch()
    if ((await response.text()).includes('recharts')) await route.abort()
    else await route.fulfill({ response })
  })
}

test('첫 화면 스크립트에 응답 검증 라이브러리의 외국어 문구가 들어가지 않는다', async ({ page }) => {
  await mockAnonymous(page)
  const scripts: Promise<string>[] = []
  page.on('response', (response) => {
    if (response.url().includes('/_next/static/chunks/') && response.request().resourceType() === 'script') {
      scripts.push(response.text())
    }
  })
  await page.goto('/login')
  await expect(page.getByRole('button', { name: 'Google로 계속하기' })).toBeVisible()

  const sources = await Promise.all(scripts)
  expect(sources.length).toBeGreaterThan(0)
  expect(sources.filter((source) => source.includes('Ungültige Eingabe'))).toHaveLength(0)
})

test('차트 파일을 받지 못해도 가격이 보이고 다시 시도하면 차트가 그려진다', async ({ page }) => {
  await mockAnonymous(page)
  await blockChartScript(page)
  await page.goto('/courses/28')

  await expect(page.getByText('10억 4,500만원').first()).toBeVisible()
  await expect(page.getByRole('alert').filter({ hasText: '차트를 불러오지 못했습니다.' })).toBeVisible()

  await page.unroute('**/_next/static/chunks/*.js')
  await page.getByRole('main').getByRole('button', { name: '다시 시도' }).click()

  await expect(page.locator('.recharts-line-curve')).toBeVisible()
  await expect(page.getByText('차트를 불러오지 못했습니다.')).toHaveCount(0)
})

test('화면에 쓰지 않는 글꼴 파일을 받지 않는다', async ({ page }) => {
  await mockAnonymous(page)
  const fonts: string[] = []
  page.on('request', (request) => {
    if (request.resourceType() === 'font') fonts.push(request.url())
  })
  await page.goto('/login', { waitUntil: 'networkidle' })

  expect(fonts).toEqual([])
})
