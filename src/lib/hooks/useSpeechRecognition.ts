'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

interface RecognitionAlternative {
  transcript: string
}

interface RecognitionResultEvent {
  results: ArrayLike<ArrayLike<RecognitionAlternative>>
}

interface RecognitionErrorEvent {
  error: string
}

interface Recognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  onresult: ((event: RecognitionResultEvent) => void) | null
  onerror: ((event: RecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

type RecognitionConstructor = new () => Recognition

function recognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === 'undefined') return null
  const candidate = window as unknown as {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return candidate.SpeechRecognition ?? candidate.webkitSpeechRecognition ?? null
}

function subscribe(): () => void {
  return () => {}
}

export function speechErrorMessage(code: string): string | null {
  if (code === 'aborted') return null
  if (code === 'not-allowed' || code === 'service-not-allowed') return '마이크 권한을 허용해 주세요.'
  if (code === 'no-speech') return '음성이 들리지 않았습니다. 다시 말씀해 주세요.'
  return '음성 인식에 실패했습니다.'
}

export function useSpeechRecognition(onText: (text: string) => void) {
  const supported = useSyncExternalStore(
    subscribe,
    () => recognitionConstructor() !== null,
    () => false,
  )
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const recognitionRef = useRef<Recognition | null>(null)
  const onTextRef = useRef(onText)

  useEffect(() => {
    onTextRef.current = onText
  }, [onText])

  useEffect(() => () => recognitionRef.current?.abort(), [])

  const start = useCallback(() => {
    const Constructor = recognitionConstructor()
    if (!Constructor || recognitionRef.current) return
    const recognition = new Constructor()
    recognition.lang = 'ko-KR'
    recognition.interimResults = false
    recognition.continuous = false
    recognition.maxAlternatives = 1
    recognition.onresult = (event) => {
      const text = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? '')
        .join(' ')
        .trim()
      if (text) onTextRef.current(text)
    }
    recognition.onerror = (event) => setError(speechErrorMessage(event.error))
    recognition.onend = () => {
      recognitionRef.current = null
      setListening(false)
    }
    recognitionRef.current = recognition
    setError(null)
    setListening(true)
    try {
      recognition.start()
    } catch {
      recognitionRef.current = null
      setListening(false)
      setError('음성 인식에 실패했습니다.')
    }
  }, [])

  const stop = useCallback(() => {
    recognitionRef.current?.stop()
  }, [])

  return { supported, listening, error, start, stop }
}
