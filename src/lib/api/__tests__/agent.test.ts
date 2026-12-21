import {
  AGENT_HISTORY_MAX_CHARS,
  AgentError,
  agentApi,
  agentErrorMessage,
  proposalErrorMessage,
  recentTurns,
  type AgentTurn,
} from '../agent'
import { ApiError } from '../client'

const reply = {
  reply: '등록 버튼을 눌러 주세요.',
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

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: String(status),
    json: async () => body,
  } as Response
}

function htmlResponse(status: number): Response {
  return {
    ok: false,
    status,
    statusText: String(status),
    json: async () => {
      throw new SyntaxError('Unexpected token <')
    },
  } as unknown as Response
}

describe('agentApi.chat', () => {
  it('대화 기록을 /agent/chat에 쿠키와 함께 보내고 응답을 계약대로 파싱한다', async () => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse(200, reply))
    global.fetch = fetchMock
    const turns: AgentTurn[] = [{ role: 'user', content: '레이크사이드 1억 아래면 알려줘' }]

    await expect(agentApi.chat(turns)).resolves.toEqual(reply)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/agent/chat')
    expect(init).toMatchObject({ method: 'POST', credentials: 'include' })
    expect(JSON.parse(init.body)).toEqual({ messages: turns })
  })

  it('401이면 로그인을 갱신하고 한 번 다시 보낸다', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(jsonResponse(401, { detail: '로그인이 필요합니다' }))
      .mockResolvedValueOnce(jsonResponse(200, {}))
      .mockResolvedValueOnce(jsonResponse(200, reply))
    global.fetch = fetchMock

    await expect(agentApi.chat([{ role: 'user', content: '안녕' }])).resolves.toEqual(reply)
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/agent/chat',
      '/api/v1/auth/refresh',
      '/agent/chat',
    ])
  })

  it('에이전트가 보낸 안내 문구를 오류에 담는다', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValue(jsonResponse(429, { detail: '오늘 사용할 수 있는 횟수를 모두 사용했습니다' }))

    const error = await agentApi.chat([{ role: 'user', content: '안녕' }]).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(AgentError)
    expect(agentErrorMessage(error)).toBe('오늘 사용할 수 있는 횟수를 모두 사용했습니다')
  })

  it('nginx가 막은 요청은 상태 코드로 안내한다', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce(htmlResponse(429)).mockResolvedValueOnce(htmlResponse(413))

    const limited = await agentApi.chat([{ role: 'user', content: '안녕' }]).catch((e: unknown) => e)
    const tooLarge = await agentApi.chat([{ role: 'user', content: '안녕' }]).catch((e: unknown) => e)

    expect(agentErrorMessage(limited)).toBe('요청이 많습니다. 잠시 뒤 다시 시도해 주세요.')
    expect(agentErrorMessage(tooLarge)).toBe('메시지가 너무 깁니다. 짧게 나눠서 말씀해 주세요.')
    expect(agentErrorMessage(new TypeError('Failed to fetch'))).toBe(
      '지금은 답변할 수 없습니다. 잠시 뒤 다시 시도해 주세요.',
    )
  })
})

describe('recentTurns', () => {
  it('최근 20개까지만 보내고 사용자 메시지로 시작한다', () => {
    const turns: AgentTurn[] = Array.from({ length: 25 }, (_, index) => ({
      role: index % 2 === 0 ? 'user' : 'assistant',
      content: `메시지 ${index}`,
    }))

    const recent = recentTurns(turns)

    expect(recent.length).toBeLessThanOrEqual(20)
    expect(recent[0].role).toBe('user')
    expect(recent.at(-1)).toEqual(turns.at(-1))
  })

  it('글자 수가 넘치면 오래된 대화부터 뺀다', () => {
    const long = 'a'.repeat(AGENT_HISTORY_MAX_CHARS - 10)
    const turns: AgentTurn[] = [
      { role: 'user', content: long },
      { role: 'assistant', content: '네' },
      { role: 'user', content: '레이크사이드 얼마야' },
    ]

    expect(recentTurns(turns)).toEqual([{ role: 'user', content: '레이크사이드 얼마야' }])
  })
})

describe('proposalErrorMessage', () => {
  it('관심 종목 한도와 중복 등록을 안내한다', () => {
    expect(
      proposalErrorMessage(new ApiError(403, 'WATCHLIST_LIMIT_EXCEEDED', '비구독자 찜 한도를 초과했습니다.')),
    ).toContain('5개까지')
    expect(proposalErrorMessage(new ApiError(409, 'WATCHLIST_ALREADY_EXISTS', '중복'))).toContain(
      '이미 관심 종목에 있습니다',
    )
    expect(proposalErrorMessage(new Error('x'))).toBe('등록하지 못했습니다. 잠시 뒤 다시 시도해 주세요.')
  })
})
