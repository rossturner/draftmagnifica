import { hc } from 'hono/client'
import { copy } from './copy.ts'
import type { AppType } from '../worker/index.ts'

export const api = hc<AppType>('/').api

export class ApiError extends Error {
  readonly status: number
  readonly field: string | undefined
  constructor(status: number, message: string, field?: string) {
    super(message)
    this.status = status
    this.field = field
  }
}

export const isGone = (error: unknown) => error instanceof ApiError && error.status === 404

export async function answer<T>(request: Promise<{ ok: boolean; status: number; text(): Promise<string> }>): Promise<T> {
  const response = await request.catch(() => {
    throw new ApiError(0, copy.site.offline)
  })
  const text = await response.text().catch(() => '')
  if (response.ok) {
    if (!text) return undefined as T
    try {
      return JSON.parse(text) as T
    } catch {
      throw new ApiError(response.status, copy.site.wentWrong)
    }
  }
  let body: { error?: string; field?: string } = {}
  try {
    body = JSON.parse(text) ?? {}
  } catch {
    body = {}
  }
  throw new ApiError(response.status, body.error ?? copy.site.wentWrong, body.field)
}
