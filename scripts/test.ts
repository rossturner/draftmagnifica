import { spawn } from 'node:child_process'

const runs = [
  ['--project', 'rules', '--project', 'pages'],
  ['--project', 'worker', '--maxWorkers=1'],
]

const run = (args: string[]) =>
  new Promise<number>((done) => {
    const child = spawn(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', ...args], { env: { ...process.env, FORCE_COLOR: process.stdout.isTTY ? '1' : '0' } })
    let output = ''
    child.stdout.on('data', (data) => (output += data))
    child.stderr.on('data', (data) => (output += data))
    child.on('close', (code) => {
      process.stdout.write(output)
      done(code ?? 1)
    })
  })

const codes = await Promise.all(runs.map(run))
process.exit(Math.max(...codes))
