import { expect, test } from '@playwright/test'

test('프로필에서 탈퇴까지 이어지고 탈퇴한 뒤에는 로그아웃된다', async ({ page }) => {
  let withdrawn = false
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/api/v1/auth/me' && request.method() === 'DELETE') {
      withdrawn = true
      return route.fulfill({ status: 204 })
    }
    if (path === '/api/v1/auth/me' && !withdrawn) {
      return route.fulfill({ json: { id: 1, email: 'test@example.com', name: '테스터' } })
    }
    if (path === '/api/v1/auth/me' || path === '/api/v1/auth/refresh') {
      return route.fulfill({ status: 401, json: { code: 'UNAUTHORIZED', message: '로그인이 필요합니다' } })
    }
    if (path === '/api/v1/auth/profile') {
      return route.fulfill({
        json: { name: '테스터', email: 'test@example.com', profileImageUrl: null, provider: 'GOOGLE', joinedAt: '2026-06-27T15:30:00' },
      })
    }
    if (path === '/api/v1/subscriptions/me') return route.fulfill({ status: 200, body: '' })
    if (path === '/api/v1/coupons/me' || path === '/api/v1/alerts') return route.fulfill({ json: [] })
    return route.fulfill({ status: 404, json: { code: 'NOT_FOUND', message: 'mock 없음' } })
  })

  await page.goto('/my')
  await page.getByRole('link', { name: /테스터/ }).click()
  await expect(page.getByText('2026년 6월 27일')).toBeVisible()
  await page.getByRole('link', { name: '회원 탈퇴' }).click()

  const submit = page.getByRole('button', { name: '탈퇴하기' })
  await expect(submit).toBeDisabled()
  await page.getByRole('checkbox').check()
  await submit.click()

  await expect(page.getByRole('heading', { name: '탈퇴가 완료됐어요' })).toBeVisible()
  expect(withdrawn).toBe(true)

  await page.goto('/my/profile')
  await expect(page).not.toHaveURL(/\/my\/profile/)
})
