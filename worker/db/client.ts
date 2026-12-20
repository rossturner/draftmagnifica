import { type Compilable, Kysely } from 'kysely'
import { D1Dialect } from 'kysely-d1'
import type { DB } from './types.ts'

export type Db = Kysely<DB>

const MAX_PARAMETERS = 100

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

export function chunked<Rows extends object[]>(rows: Rows): Rows[] {
  if (rows.length === 0) return []
  const size = Math.floor(MAX_PARAMETERS / Object.keys(rows[0]!).length)
  return Array.from({ length: Math.ceil(rows.length / size) }, (_, i) => rows.slice(i * size, (i + 1) * size) as Rows)
}
