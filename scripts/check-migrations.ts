import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const fail = (message: string) => {
  console.error(message)
  process.exit(1)
}

for (const name of readdirSync('migrations').filter((f) => f.endsWith('.sql'))) {
  const statements = readFileSync(join('migrations', name), 'utf8')
    .replace(/--.*$/gm, '')
    .split(';')
    .map((statement) => statement.trim())
  if (statements.some((statement) => /^(BEGIN|COMMIT)\b/i.test(statement))) {
    fail(`${name} must not contain BEGIN or COMMIT: D1 runs each migration in its own transaction.`)
  }
}

const base = process.argv[2] ?? 'origin/main'
if (/^0+$/.test(base)) process.exit(0)

try {
  execFileSync('git', ['cat-file', '-e', `${base}^{commit}`], { stdio: 'ignore' })
} catch {
  fail(`Can't find the base commit ${base}, so merged migrations can't be checked. Was the branch force-pushed?`)
}

const changed = execFileSync('git', ['diff', '--name-status', '--no-renames', `${base}...HEAD`, '--', 'migrations'], {
  encoding: 'utf8',
})
  .split('\n')
  .filter((line) => line && !line.startsWith('A'))

if (changed.length > 0) fail(`Merged migrations must not change:\n${changed.join('\n')}`)
