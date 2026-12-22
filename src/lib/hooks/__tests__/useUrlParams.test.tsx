import { act, renderHook } from '@testing-library/react'
import { replaceUrlParams, useUrlParams } from '../useUrlParams'

describe('useUrlParams', () => {
  beforeEach(() => window.history.replaceState(null, '', '/home'))

  it('주소의 조건을 읽고 바뀐 조건만 갱신한다', () => {
    window.history.replaceState(null, '', '/home?q=88&type=WEEKDAY')
    const { result } = renderHook(() => useUrlParams())
    expect(result.current.get('q')).toBe('88')

    act(() => replaceUrlParams({ sort: 'price_asc' }))

    expect(result.current.get('sort')).toBe('price_asc')
    expect(window.location.search).toBe('?q=88&type=WEEKDAY&sort=price_asc')
  })

  it('조건이 비면 주소에서 제거하고 방문 기록을 늘리지 않는다', () => {
    window.history.replaceState(null, '', '/home?q=88')
    const entries = window.history.length
    const { result } = renderHook(() => useUrlParams())

    act(() => replaceUrlParams({ q: '' }))

    expect(result.current.get('q')).toBeNull()
    expect(window.location.pathname + window.location.search).toBe('/home')
    expect(window.history.length).toBe(entries)
  })
})
