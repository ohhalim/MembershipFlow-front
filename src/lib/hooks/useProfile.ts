'use client'

import useSWR from 'swr'
import { memberApi, PROFILE_KEY, type MemberProfile } from '@/lib/api/member'

export function useProfile(enabled: boolean) {
  return useSWR<MemberProfile>(enabled ? PROFILE_KEY : null, memberApi.getProfile, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  })
}
