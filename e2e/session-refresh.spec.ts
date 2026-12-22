import { expect, test } from '@playwright/test'

test('두 탭이 동시에 세션을 갱신해도 요청이 겹치지 않고 로그인이 유지된다', async ({ context }) => {
  let refreshing = 0
  let mostRefreshing = 0
  let refreshCount = 0
  let issued = false

  await context.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/v1/auth/refresh') {
      refreshCount += 1
      refreshing += 1
      mostRefreshing = Math.max(mostRefreshing, refreshing)
      await new Promise((resolve) => setTimeout(resolve, 400))
      refreshing -= 1
      issued = true
      await route.fulfill({ json: { accessToken: 'mock' } })
      return
    }
    if (path === '/api/v1/auth/me') {
      const authorized = issued
      await new Promise((resolve) => setTimeout(resolve, authorized ? 0 : 800))
      await route.fulfill(authorized
        ? { json: { id: 1, email: 'test@example.com', name: '테스터' } }
        : { status: 401, json: { code: 'UNAUTHORIZED', message: '로그인이 필요합니다.' } })
      return
    }
    await route.fulfill({ status: 404, json: { code: 'NOT_FOUND', message: 'mock 없음' } })
  })

  const tabs = await Promise.all([context.newPage(), context.newPage()])
  await Promise.all(tabs.map((tab) => tab.goto('/my')))

  for (const tab of tabs) {
    await expect(tab.getByRole('button', { name: '로그아웃' })).toBeVisible()
  }
  expect(refreshCount).toBe(2)
  expect(mostRefreshing).toBe(1)
})
