import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { artSVG } from './art.ts'
import { layout } from './layout.ts'
import { library } from './library.ts'
import { tiles } from './tiles.ts'

const width = 600
const out = join('public', 'tiles')
const only = process.argv.slice(2)
const unknown = only.filter((id) => !tiles.some((t) => t.id === id))
if (unknown.length) {
  console.error(`No tile numbered ${unknown.join(', ')}`)
  process.exit(1)
}
mkdirSync(out, { recursive: true })
mkdirSync('.tiles', { recursive: true })

for (const t of tiles) {
  if (only.length && !only.includes(t.id)) continue
  await sharp(Buffer.from(artSVG(t, layout(t), width)), { unlimited: true }).webp({ quality: 86 }).toFile(join(out, `${t.id}.webp`))
  console.log(`Painted ${t.id}`)
}
writeFileSync(join('.tiles', 'library.html'), library())
console.log('Wrote .tiles/library.html')
