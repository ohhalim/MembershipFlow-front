import { expect, test, type Page } from '@playwright/test'

const listItem = {
  id: 1,
  name: '88',
  region: '경기',
  category: 'GOLF',
  membershipType: 'REGULAR',
  holes: 18,
  latestPrice: 438_000_000,
  updatedAt: '2026-07-25T07:00:00',
  changeRate: 9.5,
  sourcePrices: [
    { source: '동아골프', price: 450_000_000 },
    { source: '동부회원권', price: 438_000_000 },
  ],
}

const detail = {
  ...listItem,
  sources: [
    {
      sourceName: '동아골프',
      sourceUrl: 'https://example.com/donga',
      price: 450_000_000,
      updatedAt: '2026-07-25T07:00:00',
      isLowest: false,
    },
    {
      sourceName: '동부회원권',
      sourceUrl: 'https://example.com/dongbu',
      price: 438_000_000,
      updatedAt: '2026-07-25T07:00:00',
      isLowest: true,
    },
  ],
  watchlisted: false,
  targetPrice: null,
  info: null,
}

async function mockApi(page: Page, authenticated = true) {
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname

    if (path === '/api/v1/auth/me') {
      await route.fulfill(authenticated
        ? { json: { id: 1, email: 'test@example.com', name: '테스터' } }
        : { status: 401, json: { code: 'UNAUTHORIZED', message: '인증이 필요합니다.' } })
      return
    }
    if (path === '/api/v1/auth/refresh') {
      await route.fulfill({ status: 401, json: { code: 'UNAUTHORIZED', message: '인증이 필요합니다.' } })
      return
    }
    if (path === '/api/v1/courses/summary') {
      await route.fulfill({ json: { updatedToday: 1, risers: 1, fallers: 0, comparedCourses: 1, maxSpreadRate: 2.74 } })
      return
    }
    if (path === '/api/v1/courses/source-comparison') {
      await route.fulfill({ json: [] })
      return
    }
    if (path === '/api/v1/courses/ranking') {
      await route.fulfill({ json: { content: [], page: 0, size: 20, totalElements: 0, hasNext: false } })
      return
    }
    if (path === '/api/v1/courses/1/prices') {
      await route.fulfill({ json: {
        courseId: 1,
        courseName: '88',
        interval: 'DAY',
        from: '2026-06-25',
        to: '2026-07-25',
        points: [{ date: '2026-07-25', avgPrice: 438_000_000 }],
        summary: {},
        subscriptionRequired: false,
      } })
      return
    }
    if (path === '/api/v1/courses/1') {
      await route.fulfill({ json: detail })
      return
    }
    if (path === '/api/v1/courses') {
      await route.fulfill({ json: {
        content: [listItem],
        last: true,
        totalElements: 1,
      } })
      return
    }
    if (path === '/api/v1/watchlist') {
      await route.fulfill({ json: [] })
      return
    }
    if (path === '/api/v1/subscriptions/plans') {
      await route.fulfill({ json: [
        { id: 1, code: 'MONTHLY', name: '월간 구독', price: 10_000, billingCycle: 'MONTHLY', description: '월간 상품' },
        { id: 2, code: 'ANNUAL', name: '연간 구독', price: 90_000, billingCycle: 'ANNUAL', description: '연간 상품' },
      ] })
      return
    }

    await route.fulfill({ status: 404, json: { code: 'NOT_FOUND', message: 'mock 없음' } })
  })
}

test('홈에서 종목 목록과 대표 가격을 표시한다', async ({ page }) => {
  await mockApi(page)
  await page.goto('/home')

  await expect(page.getByText('88', { exact: true })).toBeVisible()
  await expect(page.getByText('4억 3,800만', { exact: true }).first()).toBeVisible()
})

test('상세에서 뒤로 가면 홈의 검색어와 구분과 정렬이 유지된다', async ({ page }) => {
  await mockApi(page)
  await page.goto('/home')

  await page.getByPlaceholder('골프장 이름 검색').fill('88cc')
  await page.getByRole('button', { name: '일반', exact: true }).click()
  await page.getByRole('combobox', { name: '정렬' }).selectOption('price_asc')
  await expect(page).toHaveURL(/q=88cc/)

  await page.getByText('4억 3,800만', { exact: true }).first().click()
  await expect(page).toHaveURL(/\/courses\/1$/)
  await page.getByRole('button', { name: '뒤로 가기' }).click()

  await expect(page).toHaveURL(/\/home\?/)
  await expect(page.getByPlaceholder('골프장 이름 검색')).toHaveValue('88cc')
  await expect(page.getByRole('button', { name: '일반', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('combobox', { name: '정렬' })).toHaveValue('price_asc')
})

test('목록 요청이 실패하면 오류를 알리고 다시 시도로 복구한다', async ({ page }) => {
  await mockApi(page)
  let failing = true
  await page.route('**/api/v1/courses?**', async (route) => {
    if (failing) await route.fulfill({ status: 429, json: { code: 'RATE_LIMITED', message: '요청 제한' } })
    else await route.fallback()
  })
  await page.goto('/home')

  await expect(page.getByText('시세를 불러오지 못했습니다').first()).toBeVisible()
  failing = false
  await page.getByRole('main').getByRole('button', { name: '다시 시도' }).click()

  await expect(page.getByText('4억 3,800만', { exact: true }).first()).toBeVisible()
})

test('종목 상세에서 대표 가격과 거래소별 시세를 표시한다', async ({ page }) => {
  await mockApi(page)
  await page.goto('/courses/1')

  await expect(page.getByText('4억 3,800만원').first()).toBeVisible()
  await expect(page.getByText('동아골프')).toBeVisible()
  await expect(page.getByText('동부회원권', { exact: true })).toBeVisible()
  await expect(page.getByText('현재 최저가 (동부회원권)')).toBeVisible()
  await expect(page.getByText('최저', { exact: true })).toBeVisible()
})

test('로그인 페이지에서 Google 로그인 진입점을 표시한다', async ({ page }) => {
  await mockApi(page, false)
  await page.goto('/login')

  await expect(page.getByRole('heading', { name: 'MembershipFlow' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Google로 계속하기' })).toBeVisible()
})

test('미로그인 사용자에게 구독 상품과 결제 조건을 공개한다', async ({ page }) => {
  await mockApi(page, false)
  await page.goto('/pricing')

  await expect(page.getByText('월간 구독')).toBeVisible()
  await expect(page.getByText('연간 구독')).toBeVisible()
  await expect(page.getByText('1만원')).toBeVisible()
  await expect(page.getByText('9만원')).toBeVisible()
  await expect(page.getByText(/다음 결제일 전까지 언제든 해지/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Google 로그인 후 구독하기' })).toBeVisible()
})

test('구독 이력이 없는 회원이 상품을 고르고 동의하면 결제 버튼을 누를 수 있다', async ({ page }) => {
  await mockApi(page)
  await page.route('**/api/v1/subscriptions/me', (route) => route.fulfill({ status: 200, body: '' }))
  await page.goto('/my/subscription')

  await page.getByRole('button', { name: /월간 구독/ }).click()
  const pay = page.getByRole('button', { name: /결제하고/ })
  await page.getByRole('checkbox').check()

  await expect(pay).toBeEnabled()
  await expect(page.getByText('구독 정보를 불러오지 못했어요')).toHaveCount(0)
})
