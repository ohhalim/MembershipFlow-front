import type { SubscriptionPlan } from '@/lib/types'
import { formatAmount } from '@/lib/utils'

export function annualPlanSaving(
  plan: Pick<SubscriptionPlan, 'billingCycle' | 'price'>,
  plans: Pick<SubscriptionPlan, 'billingCycle' | 'price'>[] | undefined,
): string | null {
  if (plan.billingCycle !== 'ANNUAL') return null
  const monthly = plans?.find(({ billingCycle }) => billingCycle === 'MONTHLY')
  if (!monthly) return null
  const saving = monthly.price * 12 - plan.price
  if (saving <= 0) return null
  return `월 ${formatAmount(Math.round(plan.price / 12))}, 1년에 ${formatAmount(saving)} 절약`
}
