import { z } from 'zod'
import { ApiError, refreshSession } from './client'
import { parseApiResponse } from './contract'
import { agentChangeSchema, agentChatResponseSchema, agentProposalSchema } from './schemas'

export type AgentProposal = z.infer<typeof agentProposalSchema>
export type AgentChange = z.infer<typeof agentChangeSchema>
export type AgentChatResponse = z.infer<typeof agentChatResponseSchema>

export interface AgentTurn {
  role: 'user' | 'assistant'
  content: string
}

export const AGENT_CHAT_PATH = '/agent/chat'
export const AGENT_MESSAGE_MAX_LENGTH = 1000
export const AGENT_HISTORY_MAX_TURNS = 20
export const AGENT_HISTORY_MAX_CHARS = 6000

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? ''

export class AgentError extends ApiError {
  constructor(
    status: number,
    public readonly detail: string | null,
  ) {
    super(status, 'AGENT_ERROR', detail ?? `agent status ${status}`)
    this.name = 'AgentError'
  }
}

export function recentTurns(turns: AgentTurn[]): AgentTurn[] {
  const kept: AgentTurn[] = []
  let chars = 0
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    const turn = turns[index]
    if (kept.length >= AGENT_HISTORY_MAX_TURNS) break
    if (kept.length > 0 && chars + turn.content.length > AGENT_HISTORY_MAX_CHARS) break
    kept.unshift(turn)
    chars += turn.content.length
  }
  while (kept.length > 1 && kept[0].role !== 'user') kept.shift()
  return kept
}

async function postChat(messages: AgentTurn[], retry: boolean): Promise<AgentChatResponse> {
  const res = await fetch(`${BASE_URL}${AGENT_CHAT_PATH}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages }),
  })
  if (res.status === 401 && retry) {
    const refreshed = await refreshSession()
    if (refreshed.ok) return postChat(messages, false)
  }
  if (!res.ok) {
    const body: unknown = await res.json().catch(() => null)
    const detail =
      body && typeof body === 'object' && 'detail' in body && typeof body.detail === 'string'
        ? body.detail
        : null
    throw new AgentError(res.status, detail)
  }
  return parseApiResponse(await res.json(), agentChatResponseSchema, AGENT_CHAT_PATH)
}

export const agentApi = {
  chat(turns: AgentTurn[]): Promise<AgentChatResponse> {
    return postChat(recentTurns(turns), true)
  },
}

export function agentErrorMessage(error: unknown): string {
  if (error instanceof AgentError) {
    if (error.status === 413 || error.status === 422) {
      return '메시지가 너무 깁니다. 짧게 나눠서 말씀해 주세요.'
    }
    if (error.detail) return error.detail
    if (error.status === 429) return '요청이 많습니다. 잠시 뒤 다시 시도해 주세요.'
  }
  return '지금은 답변할 수 없습니다. 잠시 뒤 다시 시도해 주세요.'
}

export function proposalErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'WATCHLIST_LIMIT_EXCEEDED') {
      return '무료 회원은 관심 종목을 5개까지 등록할 수 있습니다. 구독하면 제한 없이 등록할 수 있습니다.'
    }
    if (error.code === 'WATCHLIST_ALREADY_EXISTS') {
      return '이미 관심 종목에 있습니다. 관심 종목 화면에서 목표가를 바꿔 주세요.'
    }
    if (error.status === 401) return '로그인이 필요합니다.'
  }
  return '등록하지 못했습니다. 잠시 뒤 다시 시도해 주세요.'
}

export function changeErrorMessage(kind: AgentChange['kind'], error: unknown): string {
  if (error instanceof ApiError && error.status === 401) return '로그인이 필요합니다.'
  return kind === 'DISABLE_ALERT'
    ? '알림을 끄지 못했습니다. 잠시 뒤 다시 시도해 주세요.'
    : '관심 종목에서 삭제하지 못했습니다. 잠시 뒤 다시 시도해 주세요.'
}
