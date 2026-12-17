import { readFileSync } from 'node:fs'

const config = /bindings\.d1\(\{[^}]*\bid: '([^']+)'/.exec(readFileSync('cloudflare.config.ts', 'utf8'))?.[1]
const migrate: string = JSON.parse(readFileSync('package.json', 'utf8')).scripts['db:migrate']
const script = /migrations apply (\S+)/.exec(migrate)?.[1]
const variable = process.argv[2]

const problems = []
if (!config) problems.push('cloudflare.config.ts has no D1 database id.')
if (config !== script) problems.push(`The db:migrate script uses ${script}, but cloudflare.config.ts uses ${config}.`)
if (variable !== undefined && variable !== config) {
  problems.push(`The D1_DATABASE_ID variable is ${variable || 'empty'}, but cloudflare.config.ts uses ${config}.`)
}
if (problems.length > 0) {
  console.error(`The D1 database ids don't match, so migrations could go to a different database from the code:\n${problems.join('\n')}`)
  process.exit(1)
}
