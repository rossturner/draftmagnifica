import { env as testEnv } from 'cloudflare:workers'
import { createDb } from '../worker/db/client.ts'
import type { Env } from '../worker/env.ts'

export const env = testEnv as unknown as Env
export const db = createDb(env.DB)
