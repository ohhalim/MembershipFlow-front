import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface ChoiceButtonProps {
  selected: boolean
  onSelect: () => void
  pillClassName: string
  children: ReactNode
}

export function ChoiceButton({ selected, onSelect, pillClassName, children }: ChoiceButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className="group inline-flex min-h-11 shrink-0 items-center outline-none"
    >
      <span
        className={cn(
          'px-3 py-1.5 text-sm font-medium transition-colors group-focus-visible:ring-2 group-focus-visible:ring-blue-500 group-focus-visible:ring-offset-2',
          pillClassName,
        )}
      >
        {children}
      </span>
    </button>
  )
}
