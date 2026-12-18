import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { iconSources } from './faction-icon-sources.ts'

const source = 'https://raw.githubusercontent.com/AsyncTI4/TI4_map_generator_bot/HEAD/src/main/resources/emojis/factions'
const size = 128
const out = join('public', 'factions')
mkdirSync(out, { recursive: true })

for (const [factionId, file] of Object.entries(iconSources)) {
  const response = await fetch(`${source}/${file}`)
  if (!response.ok) throw new Error(`${file}: ${response.status}`)
  const icon = await sharp(Buffer.from(await response.arrayBuffer()))
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toBuffer()
  writeFileSync(join(out, `${factionId}.png`), icon)
  console.log(`${factionId}.png ${icon.length} bytes`)
}
