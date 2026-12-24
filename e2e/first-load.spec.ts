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
  '/api/v1/courses': { content: [course], last: true, totalElements: 1 },
  '/api/v1/courses/summary': { updatedToday: 322, risers: 1, fallers: 0, comparedCourses: 166, maxSpreadRate: 2 },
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

test.describe('홈 목록 위치', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  const listTitle = (page: Page) => page.getByRole('heading', { name: '회원권 최저가 비교' })
  const bannerButton = (page: Page) => page.getByRole('button', { name: 'Google로 계속하기' })

  async function holdLateAnswers(page: Page, member: boolean) {
    let release = () => {}
    const released = new Promise<void>((resolve) => { release = resolve })
    await mockAnonymous(page)
    await page.route('**/api/v1/courses/summary', async (route) => {
      await released
      await route.fallback()
    })
    await page.route('**/api/v1/auth/me', async (route) => {
      await released
      if (member) await route.fulfill({ json: { id: 1, email: 'test@example.com', name: '테스터' } })
      else await route.fallback()
    })
    return () => release()
  }

  async function topOf(page: Page) {
    return (await listTitle(page).boundingBox())!.y
  }

  test('비로그인 방문자는 로그인 안내와 시장 요약이 늦게 와도 목록이 밀리지 않는다', async ({ page }) => {
    const release = await holdLateAnswers(page, false)
    await page.goto('/home')
    await expect(page.getByText('10억 4,500만', { exact: true })).toBeVisible()
    await expect(bannerButton(page)).toBeHidden()
    const before = await topOf(page)

    release()
    await expect(bannerButton(page)).toBeVisible()
    await expect(page.getByText(/오늘 시세 갱신/)).toBeVisible()
    expect(await topOf(page)).toBe(before)
  })

  test('로그인한 적이 있는 브라우저는 로그인 안내 자리를 비우지 않는다', async ({ page }) => {
    const releaseFirst = await holdLateAnswers(page, true)
    releaseFirst()
    await page.goto('/home')
    await expect(page.getByRole('button', { name: '가격 알림 도우미 열기' })).toBeVisible()

    const release = await holdLateAnswers(page, true)
    await page.reload()
    await expect(page.getByText('10억 4,500만', { exact: true })).toBeVisible()
    const before = await topOf(page)

    release()
    await expect(page.getByRole('button', { name: '가격 알림 도우미 열기' })).toBeVisible()
    await expect(page.getByText(/오늘 시세 갱신/)).toBeVisible()
    expect(await topOf(page)).toBe(before)
    await expect(bannerButton(page)).toHaveCount(0)
  })

  test('로그인이 풀린 브라우저에는 로그인 안내가 다시 보인다', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('mf-member', '1'))
    await mockAnonymous(page)
    await page.goto('/home')

    await expect(bannerButton(page)).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('mf-member'))).toBeNull()
  })
})
