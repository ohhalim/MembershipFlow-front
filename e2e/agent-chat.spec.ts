import { expect, test, type Page } from '@playwright/test'

const proposalReply = {
  reply: '레이크사이드CC 1억 원 이하 알림을 제안드립니다. 등록 버튼을 눌러 주세요.',
  proposal: {
    courseId: 10,
    courseName: '레이크사이드CC',
    targetPrice: 100_000_000,
    currentPrice: 120_000_000,
    watchlistId: null,
    subscriber: false,
  },
  remaining: 29,
}

async function mockApi(page: Page, options: { eventOver?: boolean } = {}) {
  const watchlistPosts: unknown[] = []
  const chatBodies: unknown[] = []
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/api/v1/auth/me') {
      await route.fulfill({ json: { id: 1, email: 'test@example.com', name: '테스터' } })
      return
    }
    if (path === '/api/v1/attendances/participants/today' && options.eventOver) {
      await route.fulfill({ json: { count: 0, inPeriod: false } })
      return
    }
    if (path === '/api/v1/watchlist' && request.method() === 'POST') {
      watchlistPosts.push(request.postDataJSON())
      await route.fulfill({ json: {
        id: 77, courseId: 10, courseName: '레이크사이드CC', region: '경기',
        targetPrice: 100_000_000, alertYn: true, latestPrice: 120_000_000, createdAt: '2026-12-21T15:00:00',
      } })
      return
    }
    if (path === '/api/v1/watchlist') {
      await route.fulfill({ json: [] })
      return
    }
    await route.fulfill({ status: 404, json: { code: 'NOT_FOUND', message: 'mock 없음' } })
  })
  await page.route('**/agent/chat', async (route) => {
    chatBodies.push(route.request().postDataJSON())
    await route.fulfill({ json: proposalReply })
  })
  return { watchlistPosts, chatBodies }
}

test('채팅으로 알림 등록 제안을 받고 확인 버튼으로 관심 종목에 저장한다', async ({ page }) => {
  const calls = await mockApi(page)
  await page.goto('/home')

  await page.getByRole('button', { name: '가격 알림 도우미 열기' }).click()
  const dialog = page.getByRole('dialog', { name: '가격 알림 도우미' })
  await dialog.getByRole('textbox', { name: '메시지' }).fill('레이크사이드 1억 아래면 알려줘')
  await dialog.getByRole('button', { name: '보내기' }).click()

  await expect(dialog.getByText('목표가 1억 이하일 때 알림')).toBeVisible()
  await expect(dialog.getByText('오늘 남은 횟수 29회')).toBeVisible()
  expect(calls.chatBodies).toEqual([
    { messages: [{ role: 'user', content: '레이크사이드 1억 아래면 알려줘' }] },
  ])

  await dialog.getByRole('button', { name: '알림 등록' }).click()
  await expect(dialog.getByText('등록했습니다.')).toBeVisible()
  expect(calls.watchlistPosts).toEqual([{ courseId: 10, targetPrice: 100_000_000, alertYn: true }])
})

test('모바일에서 채팅 버튼이 하단 탭을 가리지 않는다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockApi(page)
  await page.goto('/home')

  const button = await page.getByRole('button', { name: '가격 알림 도우미 열기' }).boundingBox()
  const tabBar = await page.locator('nav').last().boundingBox()

  expect(button).not.toBeNull()
  expect(tabBar).not.toBeNull()
  expect(button!.y + button!.height).toBeLessThanOrEqual(tabBar!.y)
})

test('채팅창이 목록 영역 가운데에 열리고 바깥을 누르면 닫힌다', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await mockApi(page)
  await page.goto('/home')
  await page.getByRole('button', { name: '가격 알림 도우미 열기' }).click()

  const dialog = page.getByRole('dialog', { name: '가격 알림 도우미' })
  const box = await dialog.boundingBox()
  const main = await page.locator('main').boundingBox()
  expect(box).not.toBeNull()
  expect(main).not.toBeNull()
  expect(Math.abs(box!.x + box!.width / 2 - (main!.x + main!.width / 2))).toBeLessThanOrEqual(2)
  expect(Math.abs(box!.y + box!.height / 2 - 450)).toBeLessThanOrEqual(2)

  await page.mouse.click(box!.x - 20, box!.y + 20)
  await expect(dialog).toBeHidden()
})

test('예시 질문을 보낸 뒤에도 Esc로 닫힌다', async ({ page }) => {
  await mockApi(page)
  await page.goto('/home')
  await page.getByRole('button', { name: '가격 알림 도우미 열기' }).click()

  const dialog = page.getByRole('dialog', { name: '가격 알림 도우미' })
  await dialog.getByRole('button', { name: '레이크사이드 9억 아래면 알려줘' }).click()
  await expect(dialog.getByText('오늘 남은 횟수 29회')).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

test('홈에 들어오면 채팅창이 열리고 닫은 뒤 새로 고치면 다시 열리지 않는다', async ({ page }) => {
  await mockApi(page, { eventOver: true })
  await page.goto('/home')

  const dialog = page.getByRole('dialog', { name: '가격 알림 도우미' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('textbox', { name: '메시지' })).not.toBeFocused()

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()

  await page.reload()
  await expect(page.getByRole('button', { name: '가격 알림 도우미 열기' })).toBeVisible()
  await expect(dialog).toBeHidden()
})
