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

const watched = {
  id: 55, courseId: 10, courseName: '레이크사이드CC', region: '경기',
  targetPrice: 950_000_000, alertYn: true, latestPrice: 1_045_000_000, createdAt: '2026-12-21T15:00:00',
}

function changeReply(kind: string) {
  return {
    reply: '화면의 버튼을 눌러 주세요.',
    proposal: null,
    change: {
      kind,
      watchlistId: 55,
      courseId: 10,
      courseName: '레이크사이드CC',
      targetPrice: 900_000_000,
      alertEnabled: true,
    },
    remaining: 29,
  }
}

async function mockWatchlist(page: Page) {
  const writes: { method: string; path: string; body: unknown }[] = []
  let items = [watched]
  await page.route(/\/api\/v1\/watchlist(\/\d+)?$/, async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (request.method() === 'GET') {
      await route.fulfill({ json: items })
      return
    }
    writes.push({ method: request.method(), path, body: request.postDataJSON() })
    if (items.length === 0) {
      await route.fulfill({ status: 404, json: { code: 'WATCHLIST_NOT_FOUND', message: '관심 종목을 찾을 수 없습니다.' } })
      return
    }
    if (request.method() === 'DELETE') {
      items = []
      await route.fulfill({ status: 204 })
      return
    }
    items = [{ ...watched, ...request.postDataJSON() }]
    await route.fulfill({ json: items[0] })
  })
  return { writes, removeElsewhere: () => { items = [] } }
}

async function askForChange(page: Page, kind: string, text: string) {
  await page.route('**/agent/chat', (route) => route.fulfill({ json: changeReply(kind) }))
  await page.goto('/watchlist')
  await expect(page.getByRole('switch', { name: '레이크사이드CC 알림' })).toBeVisible()
  await page.getByRole('button', { name: '가격 알림 도우미 열기' }).click()
  const dialog = page.getByRole('dialog', { name: '가격 알림 도우미' })
  await dialog.getByRole('textbox', { name: '메시지' }).fill(text)
  await dialog.getByRole('button', { name: '보내기' }).click()
  return dialog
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

test('채팅으로 알림 끄기를 제안받고 확인 버튼을 눌러야 꺼지며 목표가는 남는다', async ({ page }) => {
  await mockApi(page)
  const { writes } = await mockWatchlist(page)
  const dialog = await askForChange(page, 'DISABLE_ALERT', '레이크사이드 알림 꺼 줘')

  const card = dialog.getByRole('group', { name: '레이크사이드CC 알림 끄기' })
  await expect(card).toBeVisible()
  expect(writes).toEqual([])

  await card.getByRole('button', { name: '알림 끄기' }).click()
  await expect(card.getByText('알림을 껐습니다.')).toBeVisible()
  expect(writes).toEqual([
    { method: 'PUT', path: '/api/v1/watchlist/55', body: { targetPrice: 950_000_000, alertYn: false } },
  ])

  await page.keyboard.press('Escape')
  await expect(page.getByRole('switch', { name: '레이크사이드CC 알림' })).toHaveAttribute('aria-checked', 'false')
})

test('키보드만으로 관심 종목 삭제 카드를 확인하고 목록에서 사라진다', async ({ page }) => {
  await mockApi(page)
  const { writes } = await mockWatchlist(page)
  const dialog = await askForChange(page, 'REMOVE_WATCHLIST', '레이크사이드 관심 종목에서 빼 줘')

  const card = dialog.getByRole('group', { name: '레이크사이드CC 관심 종목에서 삭제' })
  await expect(card.getByText('삭제하면 되돌릴 수 없습니다.')).toBeVisible()
  expect(writes).toEqual([])

  const button = card.getByRole('button', { name: '관심 종목에서 삭제' })
  await dialog.getByRole('button', { name: '닫기' }).focus()
  await page.keyboard.press('Tab')
  await expect(button).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(card.getByText('관심 종목에서 삭제했습니다.')).toBeVisible()
  expect(writes).toEqual([{ method: 'DELETE', path: '/api/v1/watchlist/55', body: null }])

  await page.keyboard.press('Tab')
  await expect(card.getByRole('link', { name: '관심 종목 보기' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByText('관심 종목을 추가해보세요')).toBeVisible()
})

test('다른 곳에서 이미 삭제한 종목이면 알리고 목록을 새로 고친다', async ({ page }) => {
  await mockApi(page)
  const { removeElsewhere } = await mockWatchlist(page)
  const dialog = await askForChange(page, 'REMOVE_WATCHLIST', '레이크사이드 관심 종목에서 빼 줘')
  await expect(dialog.getByRole('button', { name: '관심 종목에서 삭제' })).toBeVisible()
  removeElsewhere()

  await dialog.getByRole('button', { name: '관심 종목에서 삭제' }).click()

  await expect(dialog.getByText('관심 종목에서 이미 삭제된 종목입니다.')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('관심 종목을 추가해보세요')).toBeVisible()
})

test('모바일에서 삭제에 실패하면 안내가 가려지지 않고 다시 누를 수 있다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockApi(page)
  const { writes } = await mockWatchlist(page)
  const dialog = await askForChange(page, 'REMOVE_WATCHLIST', '레이크사이드 관심 종목에서 빼 줘')
  for (const text of ['다시 물어볼게', '한 번 더']) {
    await dialog.getByRole('textbox', { name: '메시지' }).fill(text)
    await dialog.getByRole('button', { name: '보내기' }).click()
    await expect(dialog.getByText(text)).toBeVisible()
  }
  const button = dialog.getByRole('button', { name: '관심 종목에서 삭제' }).last()
  await expect(dialog.getByRole('group')).toHaveCount(3)
  await page.route('**/api/v1/watchlist/55', (route) => route.fulfill({ status: 500, json: { code: 'INTERNAL_ERROR', message: '오류' } }), { times: 1 })

  await button.click()
  await expect(dialog.getByRole('alert')).toBeInViewport({ ratio: 1 })
  expect(writes).toEqual([])

  await button.click()
  await expect(dialog.getByText('관심 종목에서 삭제했습니다.')).toBeVisible()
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
