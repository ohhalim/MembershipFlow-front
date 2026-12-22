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
const source = {
  sourceName: '동아골프',
  sourceUrl: 'https://example.com',
  price: 1_045_000_000,
  updatedAt: '2026-12-22T07:00:00',
  isLowest: true,
}
const plan = { id: 1, code: 'MONTHLY', name: '월간 구독', price: 10_000, billingCycle: 'MONTHLY' }

const RESPONSES: Record<string, unknown> = {
  '/api/v1/auth/me': { id: 1, email: 'test@example.com', name: '테스터' },
  '/api/v1/auth/profile': {
    name: '테스터',
    email: 'test@example.com',
    profileImageUrl: null,
    provider: 'GOOGLE',
    joinedAt: '2026-06-27T15:30:00',
  },
  '/api/v1/courses': {
    content: [{ ...course, sourcePrices: [{ source: '동아골프', price: 1_045_000_000 }] }],
    last: true,
    totalElements: 1,
  },
  '/api/v1/courses/summary': { updatedToday: 322, risers: 1, fallers: 0, comparedCourses: 166, maxSpreadRate: 2 },
  '/api/v1/courses/source-comparison': [],
  '/api/v1/courses/ranking': { content: [], page: 0, size: 20, totalElements: 0, hasNext: false },
  '/api/v1/courses/28': { ...course, sources: [source], watchlisted: true, targetPrice: null, info: null },
  '/api/v1/watchlist': [{
    id: 7,
    courseId: 28,
    courseName: '레이크사이드',
    region: '경기',
    targetPrice: 900_000_000,
    alertYn: true,
    latestPrice: 1_045_000_000,
    createdAt: '2026-12-01T00:00:00',
  }],
  '/api/v1/alerts': [{
    id: 1,
    courseId: 28,
    courseName: '레이크사이드',
    triggeredPrice: 900_000_000,
    targetPrice: 900_000_000,
    sourceName: '동아골프',
    sentAt: '2026-12-22T07:00:30',
    readAt: null,
  }],
  '/api/v1/subscriptions/plans': [{ ...plan, description: '월간 상품' }],
  '/api/v1/subscriptions/me': {
    id: 1,
    plan,
    status: 'ACTIVE',
    serviceActive: true,
    startedAt: '2026-12-01T00:00:00',
    nextBillingAt: '2027-01-01T00:00:00',
    serviceEndsAt: null,
    cancelledAt: null,
    cardCompany: null,
    cardNumberMasked: null,
  },
}

async function openAsSubscriber(page: Page, path: string) {
  await page.route('**/api/v1/**', async (route) => {
    const body = RESPONSES[new URL(route.request().url()).pathname]
    await route.fulfill(body === undefined
      ? { status: 404, json: { code: 'NOT_FOUND', message: 'mock 없음' } }
      : { json: body })
  })
  await page.goto(path)
}

const PAGES: [string, string][] = [
  ['/home', '회원권 최저가 비교'],
  ['/ranking', '랭킹'],
  ['/courses/28', '거래소별 시세'],
  ['/watchlist', '관심 종목'],
  ['/my', '구독 관리'],
  ['/my/subscription', '월간 구독'],
  ['/my/profile', '가입일'],
  ['/my/withdraw', '구독을 먼저 해지해 주세요'],
]

for (const [path, content] of PAGES) {
  test(`${path} 화면의 버튼과 링크에 모두 이름이 있다`, async ({ page }) => {
    await openAsSubscriber(page, path)
    await expect(page.getByRole('main').getByText(content).first()).toBeVisible()

    await expect(page.getByRole('button', { name: /^$/ })).toHaveCount(0)
    await expect(page.getByRole('link', { name: /^$/ })).toHaveCount(0)
    await expect(page.getByRole('switch', { name: /^$/ })).toHaveCount(0)
  })
}

test.describe('휴대폰', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('알림 목록이 도우미 버튼에 가리지 않고 바깥을 누르면 닫힌다', async ({ page }) => {
    await openAsSubscriber(page, '/ranking')
    await expect(page.getByRole('button', { name: '가격 알림 도우미 열기' })).toBeVisible()
    await page.getByRole('button', { name: '알림', exact: true }).click()
    const alert = page.getByRole('button', { name: /레이크사이드.*목표가 도달/ })
    await expect(alert).toBeVisible()

    const box = await alert.boundingBox()
    const covered = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.textContent,
      [box!.x + box!.width - 24, box!.y + box!.height / 2],
    )
    expect(covered).toContain('목표가 도달')

    await page.mouse.click(40, 200)
    await expect(alert).toBeHidden()
  })

  test('어두운 화면 설정에서도 채팅 입력 글자와 약관 제목이 배경과 구분된다', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await openAsSubscriber(page, '/ranking')
    await page.getByRole('button', { name: '가격 알림 도우미 열기' }).click()
    await expect(page.getByRole('textbox', { name: '메시지' })).not.toHaveCSS('color', 'rgb(237, 237, 237)')

    await page.goto('/terms')
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  })
})

test('채팅 창은 Tab으로 밖에 나가지 않고 닫으면 열기 버튼으로 돌아온다', async ({ page }) => {
  await openAsSubscriber(page, '/ranking')
  await page.getByRole('button', { name: '가격 알림 도우미 열기' }).click()
  const dialog = page.getByRole('dialog', { name: '가격 알림 도우미' })

  for (let step = 0; step < 12; step += 1) {
    await page.keyboard.press(step < 8 ? 'Tab' : 'Shift+Tab')
    expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true)
  }

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('button', { name: '가격 알림 도우미 열기' })).toBeFocused()
})
