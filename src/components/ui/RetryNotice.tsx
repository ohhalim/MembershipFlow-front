import { cn } from '@/lib/cn'

interface RetryNoticeProps {
  title: string
  description?: string
  onRetry: () => unknown
  className?: string
}

export function RetryNotice({ title, description, onRetry, className }: RetryNoticeProps) {
  return (
    <div
      role="alert"
      className={cn('flex flex-col items-center justify-center px-4 text-center', className ?? 'py-16')}
    >
      <p className="text-sm font-semibold text-gray-700">{title}</p>
      {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
      <button
        type="button"
        onClick={() => { void onRetry() }}
        className="mt-3 min-h-11 rounded-lg border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-50"
      >
        다시 시도
      </button>
    </div>
  )
}
