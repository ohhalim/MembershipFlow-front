import type { refreshSession as RefreshSession } from '../client'

const mockFetch = jest.fn()
const originalLocks = Object.getOwnPropertyDescriptor(navigator, 'locks')

function setLocks(value: unknown) {
  Object.defineProperty(navigator, 'locks', { value, configurable: true })
}

function sharedLocks() {
  let previous: Promise<unknown> = Promise.resolve()
  return {
    request: jest.fn((_name: string, _options: unknown, task: () => Promise<unknown>) => {
      const run = previous.then(task)
      previous = run.catch(() => undefined)
      return run
    }),
  }
}

function openTab(): typeof RefreshSession {
  let refresh: typeof RefreshSession | undefined
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    refresh = require('../client').refreshSession
  })
  return refresh!
}

describe('refreshSession', () => {
  beforeEach(() => {
    mockFetch.mockReset()
    global.fetch = mockFetch as unknown as typeof fetch
  })

  afterEach(() => {
    jest.useRealTimers()
    if (originalLocks) Object.defineProperty(navigator, 'locks', originalLocks)
    else Reflect.deleteProperty(navigator, 'locks')
  })

  it('두 탭이 동시에 갱신해도 앞 요청이 끝난 뒤에 다음 요청을 보낸다', async () => {
    setLocks(sharedLocks())
    let running = 0
    let mostRunning = 0
    mockFetch.mockImplementation(async () => {
      running += 1
      mostRunning = Math.max(mostRunning, running)
      await new Promise((resolve) => setTimeout(resolve, 5))
      running -= 1
      return { ok: true, status: 200 }
    })
    const firstTab = openTab()
    const secondTab = openTab()

    const results = await Promise.all([firstTab(), secondTab()])

    expect(results).toEqual([{ ok: true, status: 200 }, { ok: true, status: 200 }])
    expect(mockFetch).toHaveBeenCalledTimes(2)
    expect(mostRunning).toBe(1)
  })

  it('잠금을 지원하지 않는 브라우저에서는 바로 갱신한다', async () => {
    setLocks(undefined)
    mockFetch.mockResolvedValue({ ok: false, status: 401 })

    await expect(openTab()()).resolves.toEqual({ ok: false, status: 401 })
    expect(mockFetch).toHaveBeenCalledWith('/api/v1/auth/refresh', {
      method: 'POST',
      credentials: 'include',
    })
  })

  it('다른 탭이 잠금을 놓지 않으면 5초 뒤에 직접 갱신한다', async () => {
    jest.useFakeTimers()
    setLocks({
      request: (_name: string, { signal }: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(new Error('aborted')))
        }),
    })
    mockFetch.mockResolvedValue({ ok: true, status: 200 })

    const refreshed = openTab()()
    await jest.advanceTimersByTimeAsync(4999)
    expect(mockFetch).not.toHaveBeenCalled()
    await jest.advanceTimersByTimeAsync(1)

    await expect(refreshed).resolves.toEqual({ ok: true, status: 200 })
    expect(mockFetch).toHaveBeenCalledTimes(1)
  })

  it('네트워크 오류는 상태를 모르는 실패로 돌려준다', async () => {
    setLocks(sharedLocks())
    mockFetch.mockRejectedValue(new TypeError('Failed to fetch'))

    await expect(openTab()()).resolves.toEqual({ ok: false, status: null })
    expect(mockFetch).toHaveBeenCalledTimes(1)
  })
})
