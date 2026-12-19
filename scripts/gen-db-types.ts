import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { allowedValues } from './allowed-values.ts'

const dir = mkdtempSync(join(tmpdir(), 'draftmagnifica-'))
const file = join(dir, 'schema.sqlite')
try {
  const db = new Database(file)
  db.pragma('foreign_keys = ON')
  let columns: Record<string, string> = {}
  for (const name of readdirSync('migrations').filter((f) => f.endsWith('.sql')).sort()) {
    const sql = readFileSync(join('migrations', name), 'utf8')
    db.exec(sql)
    columns = allowedValues(columns, sql)
  }
  db.close()
  execFileSync('npx', [
      'kysely-codegen',
      '--dialect',
      'sqlite',
      '--url',
      file,
      '--out-file',
      'worker/db/types.ts',
      '--overrides',
      JSON.stringify({ columns }),
    ], {
    stdio: 'inherit',
  })
} finally {
  rmSync(dir, { recursive: true, force: true })
}
