import { cn } from '@/lib/cn'
import { courseDisplayMeta } from '@/lib/courseDisplay'

interface CourseSummaryLineProps {
  name: string
  region?: string | null
  membershipType?: string | null
  className?: string
}

export function CourseSummaryLine({ name, region, membershipType, className }: CourseSummaryLineProps) {
  const summary = courseDisplayMeta(name, region, membershipType).join(', ')
  if (!summary) return null
  return <p className={cn('truncate text-xs text-gray-500', className)}>{summary}</p>
}
