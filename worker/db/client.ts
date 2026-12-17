import { type Compilable, Kysely } from 'kysely'
import { D1Dialect } from 'kysely-d1'
import type { DB } from './types.ts'

export type Db = Kysely<DB>

export function createDb(d1: D1Database): Db {
  return new Kysely<DB>({ dialect: new D1Dialect({ database: d1 }) })
}

export async function runBatch(d1: D1Database, queries: Compilable[]): Promise<D1Result[]> {
  if (queries.length === 0) return []
  return d1.batch(
    queries.map((query) => {
      const { sql, parameters } = query.compile()
      return d1.prepare(sql).bind(...parameters)
    }),
  )
}
