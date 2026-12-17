import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'

const dir = mkdtempSync(join(tmpdir(), 'draftmagnifica-'))
const file = join(dir, 'schema.sqlite')
try {
  const db = new Database(file)
  db.pragma('foreign_keys = ON')
  for (const name of readdirSync('migrations').filter((f) => f.endsWith('.sql')).sort()) {
    db.exec(readFileSync(join('migrations', name), 'utf8'))
  }
  db.close()
  execFileSync('npx', ['kysely-codegen', '--dialect', 'sqlite', '--url', file, '--out-file', 'worker/db/types.ts'], {
    stdio: 'inherit',
  })
} finally {
  rmSync(dir, { recursive: true, force: true })
}
