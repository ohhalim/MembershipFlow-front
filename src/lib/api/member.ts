import * as z from 'zod'
import { apiClient } from './client'
import { memberProfileSchema } from './schemas'

export type MemberProfile = z.infer<typeof memberProfileSchema>

export const PROFILE_KEY = '/api/v1/auth/profile'

export const memberApi = {
  getProfile(): Promise<MemberProfile> {
    return apiClient.get(PROFILE_KEY, memberProfileSchema)
  },
  withdraw(): Promise<void> {
    return apiClient.delete('/api/v1/auth/me')
  },
}
