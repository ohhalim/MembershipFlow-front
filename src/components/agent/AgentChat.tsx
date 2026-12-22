'use client'

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Bot, MessageCircle, Mic, Send, Square, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/lib/auth'
import { useTodayParticipants } from '@/lib/hooks/useAttendance'
import { useModalKeys } from '@/lib/hooks/useModalKeys'
import { useWatchlist } from '@/lib/hooks/useWatchlist'
import { useSpeechRecognition } from '@/lib/hooks/useSpeechRecognition'
import {
  AGENT_MESSAGE_MAX_LENGTH,
  agentApi,
  agentErrorMessage,
  proposalErrorMessage,
  type AgentProposal,
  type AgentTurn,
} from '@/lib/api/agent'
import { formatPrice } from '@/lib/utils'
import { cn } from '@/lib/cn'

export const AGENT_GREETING =
  '골프장 이름과 목표가를 말씀해 주세요. 예: 레이크사이드 1억 아래면 알려줘'

export const AGENT_EXAMPLES = [
  '레이크사이드 지금 얼마야?',
  '레이크사이드 9억 아래면 알려줘',
  '내 관심 종목 보여줘',
]

export const AUTO_OPENED_KEY = 'agent-chat-auto-opened'
const HOME_PATH = '/home'

function autoOpenedThisVisit(): boolean {
  try {
    return sessionStorage.getItem(AUTO_OPENED_KEY) === '1'
  } catch {
    return false
  }
}

function rememberAutoOpened() {
  try {
    sessionStorage.setItem(AUTO_OPENED_KEY, '1')
  } catch {
    return
  }
}

interface ChatMessage {
  id: number
  role: 'user' | 'assistant' | 'notice'
  content: string
  failed?: boolean
  proposal?: AgentProposal
}

interface ProposalStatus {
  saving: boolean
  saved: boolean
  error: string | null
}

const IDLE_PROPOSAL: ProposalStatus = { saving: false, saved: false, error: null }

function toTurns(messages: ChatMessage[]): AgentTurn[] {
  return messages.flatMap((message) =>
    (message.role === 'user' && !message.failed) || message.role === 'assistant'
      ? [{ role: message.role, content: message.content }]
      : [],
  )
}

export function AgentChat() {
  const { isAuthenticated } = useAuth()
  if (!isAuthenticated) return null
  return <AgentChatPanel />
}

function AgentChatPanel() {
  const pathname = usePathname()
  const onHome = pathname === HOME_PATH
  const { data: participants } = useTodayParticipants(onHome)
  const [open, setOpen] = useState(false)
  const [autoOpen, setAutoOpen] = useState<'pending' | 'active' | 'done'>('pending')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [pending, setPending] = useState(false)
  const [remaining, setRemaining] = useState<number | null>(null)
  const [proposals, setProposals] = useState<Record<number, ProposalStatus>>({})
  const nextId = useRef(1)
  const dialogRef = useRef<HTMLElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const openButtonRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef(false)
  const { add, update } = useWatchlist(false)

  const appendSpeech = useCallback((text: string) => {
    setInput((current) => (current ? `${current} ${text}` : text).slice(0, AGENT_MESSAGE_MAX_LENGTH))
  }, [])
  const speech = useSpeechRecognition(appendSpeech)

  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [messages, pending, open])

  if (autoOpen === 'pending' && onHome && participants && !participants.inPeriod) {
    const show = !open && !autoOpenedThisVisit()
    setAutoOpen(show ? 'active' : 'done')
    if (show) setOpen(true)
  }

  useEffect(() => {
    if (!open) {
      if (returnFocus.current) openButtonRef.current?.focus()
      returnFocus.current = false
      return
    }
    if (autoOpen === 'active') {
      rememberAutoOpened()
      dialogRef.current?.focus()
    } else {
      inputRef.current?.focus()
    }
  }, [open, autoOpen])

  const close = useCallback(() => {
    returnFocus.current = true
    setOpen(false)
    setAutoOpen('done')
  }, [])
  useModalKeys(dialogRef, open, close)

  function newId(): number {
    const id = nextId.current
    nextId.current += 1
    return id
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (document.activeElement !== inputRef.current) dialogRef.current?.focus()
    void send(input)
  }

  function sendExample(example: string) {
    dialogRef.current?.focus()
    void send(example)
  }

  async function send(text: string) {
    const content = text.trim()
    if (!content || pending) return
    if (speech.listening) speech.stop()
    const userMessage: ChatMessage = { id: newId(), role: 'user', content }
    const history = [...messages, userMessage]
    setMessages(history)
    setInput('')
    setPending(true)
    try {
      const response = await agentApi.chat(toTurns(history))
      setRemaining(response.remaining)
      setMessages((current) => [
        ...current,
        {
          id: newId(),
          role: 'assistant',
          content: response.reply,
          proposal: response.proposal ?? undefined,
        },
      ])
    } catch (error) {
      setMessages((current) => [
        ...current.map((message) =>
          message.id === userMessage.id ? { ...message, failed: true } : message,
        ),
        { id: newId(), role: 'notice', content: agentErrorMessage(error) },
      ])
    } finally {
      setPending(false)
    }
  }

  async function confirm(messageId: number, proposal: AgentProposal) {
    setProposals((current) => ({ ...current, [messageId]: { ...IDLE_PROPOSAL, saving: true } }))
    try {
      const body = { targetPrice: proposal.targetPrice, alertYn: true }
      if (proposal.watchlistId !== null) {
        await update(proposal.watchlistId, body)
      } else {
        await add({ courseId: proposal.courseId, ...body })
      }
      setProposals((current) => ({ ...current, [messageId]: { ...IDLE_PROPOSAL, saved: true } }))
    } catch (error) {
      setProposals((current) => ({
        ...current,
        [messageId]: { ...IDLE_PROPOSAL, error: proposalErrorMessage(error) },
      }))
    }
  }

  if (!open) {
    return (
      <button
        ref={openButtonRef}
        type="button"
        aria-label="가격 알림 도우미 열기"
        onClick={() => setOpen(true)}
        className="fixed z-30 right-4 bottom-20 lg:bottom-6 lg:right-[19.5rem] h-12 w-12 rounded-full bg-blue-500 text-white shadow-lg flex items-center justify-center hover:bg-blue-600 active:bg-blue-700"
      >
        <MessageCircle size={22} />
      </button>
    )
  }

  return (
    <div
      data-testid="agent-chat-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close()
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 lg:pl-56 lg:pr-76"
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="가격 알림 도우미"
        className="flex h-[min(44rem,100%)] w-full max-w-2xl flex-col rounded-2xl border border-gray-100 bg-white shadow-2xl outline-none"
      >
        <header className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Bot size={18} className="text-blue-500" />
            <h2 className="text-sm font-semibold text-gray-900">가격 알림 도우미</h2>
          </div>
          <button
            type="button"
            aria-label="닫기"
            onClick={close}
            className="-my-2 -mr-3 inline-flex h-11 w-11 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100"
          >
            <X size={18} />
          </button>
        </header>

        <div ref={listRef} aria-live="polite" className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          <p className="max-w-[85%] rounded-2xl rounded-tl-sm bg-gray-100 px-3 py-2 text-sm text-gray-800">
            {AGENT_GREETING}
          </p>
          {messages.length === 0 && (
            <div className="flex flex-wrap gap-2">
              {AGENT_EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => sendExample(example)}
                  className="min-h-11 rounded-full border border-gray-200 px-4 text-sm text-gray-700 hover:bg-gray-50"
                >
                  {example}
                </button>
              ))}
            </div>
          )}
          {messages.map((message) => (
            <div key={message.id} className={cn('flex', message.role === 'user' && 'justify-end')}>
              {message.role === 'notice' ? (
                <p role="alert" className="text-xs text-red-600">
                  {message.content}
                </p>
              ) : (
                <div className="max-w-[85%]">
                  <p
                    className={cn(
                      'whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm',
                      message.role === 'user'
                        ? 'rounded-tr-sm bg-blue-500 text-white'
                        : 'rounded-tl-sm bg-gray-100 text-gray-800',
                    )}
                  >
                    {message.content}
                  </p>
                  {message.proposal && (
                    <ProposalCard
                      proposal={message.proposal}
                      status={proposals[message.id] ?? IDLE_PROPOSAL}
                      onConfirm={() => confirm(message.id, message.proposal as AgentProposal)}
                      onLeave={() => setOpen(false)}
                    />
                  )}
                </div>
              )}
            </div>
          ))}
          {pending && <p className="text-xs text-gray-500">답변을 준비하고 있습니다…</p>}
        </div>

        <form onSubmit={submit} className="border-t border-gray-100 px-3 py-2">
          <div className="flex items-center gap-2">
            {speech.supported && (
              <button
                type="button"
                aria-label={speech.listening ? '음성 입력 중지' : '음성으로 입력'}
                aria-pressed={speech.listening}
                onClick={speech.listening ? speech.stop : speech.start}
                className={cn(
                  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
                  speech.listening ? 'bg-red-50 text-red-500 animate-pulse' : 'text-gray-500 hover:bg-gray-100',
                )}
              >
                {speech.listening ? <Square size={18} /> : <Mic size={18} />}
              </button>
            )}
            <input
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              maxLength={AGENT_MESSAGE_MAX_LENGTH}
              placeholder={speech.listening ? '듣고 있습니다…' : '예: 레이크사이드 1억 아래면 알려줘'}
              aria-label="메시지"
              className="min-h-11 flex-1 min-w-0 rounded-xl bg-gray-50 px-3 text-base text-gray-900 placeholder-gray-500 outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              aria-label="보내기"
              disabled={pending || !input.trim()}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-blue-600 hover:bg-blue-50 disabled:text-gray-300 disabled:hover:bg-transparent"
            >
              <Send size={18} />
            </button>
          </div>
          <div className="mt-1 flex justify-between gap-3 text-xs text-gray-500">
            <span role={speech.error ? 'alert' : undefined} className={cn(speech.error && 'text-red-600')}>
              {speech.error ?? '등록은 확인 카드의 버튼을 눌러야 저장됩니다'}
            </span>
            {remaining !== null && <span className="shrink-0">오늘 남은 횟수 {remaining}회</span>}
          </div>
        </form>
      </section>
    </div>
  )
}

function ProposalCard({
  proposal,
  status,
  onConfirm,
  onLeave,
}: {
  proposal: AgentProposal
  status: ProposalStatus
  onConfirm: () => void
  onLeave: () => void
}) {
  return (
    <div className="mt-2 rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm">
      <p className="font-semibold text-gray-900">{proposal.courseName}</p>
      <p className="mt-0.5 text-gray-700">목표가 {formatPrice(proposal.targetPrice)} 이하일 때 알림</p>
      {proposal.currentPrice !== null && (
        <p className="text-xs text-gray-600">현재가 {formatPrice(proposal.currentPrice)}</p>
      )}
      {!proposal.subscriber && (
        <p className="mt-1 text-xs text-gray-600">메일 알림은 구독 회원에게 발송됩니다</p>
      )}
      {status.saved ? (
        <p className="mt-2 text-xs font-medium text-blue-600">
          등록했습니다.{' '}
          <Link href="/watchlist" onClick={onLeave} className="underline">
            관심 종목 보기
          </Link>
        </p>
      ) : (
        <Button size="sm" className="mt-2 min-h-11" onClick={onConfirm} disabled={status.saving}>
          {status.saving ? '저장 중…' : proposal.watchlistId !== null ? '목표가 변경' : '알림 등록'}
        </Button>
      )}
      {status.error && (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {status.error}
        </p>
      )}
    </div>
  )
}
