import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'

function allowedValues(sql: string): Record<string, string> {
  const columns: Record<string, string> = {}
  for (const [, table, body] of sql.matchAll(/CREATE TABLE (\w+) \(([\s\S]*?)\n\) STRICT;/g)) {
    for (const [line, column] of body!.matchAll(/^\s*(\w+) TEXT\b.*$/gm)) {
      const check = new RegExp(`CHECK \\(${column} IN \\(([^)]*)\\)\\)`).exec(line)
      if (!check) continue
      const union = check[1]!.split(',').map((value) => value.trim()).join(' | ')
      columns[`${table}.${column}`] = line.includes('NOT NULL') ? union : `${union} | null`
    }
  }
  return columns
}

const dir = mkdtempSync(join(tmpdir(), 'draftmagnifica-'))
const file = join(dir, 'schema.sqlite')
try {
  const db = new Database(file)
  db.pragma('foreign_keys = ON')
  let columns: Record<string, string> = {}
  for (const name of readdirSync('migrations').filter((f) => f.endsWith('.sql')).sort()) {
    const sql = readFileSync(join('migrations', name), 'utf8')
    db.exec(sql)
    columns = { ...columns, ...allowedValues(sql) }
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
