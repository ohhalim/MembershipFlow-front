import { ApiError } from '@/lib/api/client'
import { subscriptionCheckFailed } from '../subscriptionStatus'

const serverError = new ApiError(500, 'INTERNAL_ERROR', '서버 오류')

describe('subscriptionCheckFailed', () => {
  it('받은 값 없이 요청이 실패한 경우에만 확인 실패로 본다', () => {
    expect(subscriptionCheckFailed(undefined, serverError)).toBe(true)
    expect(subscriptionCheckFailed(undefined, new TypeError('Failed to fetch'))).toBe(true)
  })

  it('구독 없음 응답과 이전에 받은 값이 있는 경우는 확인 실패가 아니다', () => {
    expect(subscriptionCheckFailed(null, undefined)).toBe(false)
    expect(subscriptionCheckFailed(null, serverError)).toBe(false)
    expect(subscriptionCheckFailed(undefined, undefined)).toBe(false)
    expect(subscriptionCheckFailed(undefined, new ApiError(404, 'SUBSCRIPTION_NOT_FOUND', ''))).toBe(false)
  })
})
