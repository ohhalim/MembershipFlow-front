import { expect, test, type Page } from '@playwright/test'

async function mockAnonymous(page: Page) {
  await page.route('**/api/v1/**', (route) =>
    route.fulfill({ status: 401, json: { code: 'UNAUTHORIZED', message: '인증이 필요합니다.' } }))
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
