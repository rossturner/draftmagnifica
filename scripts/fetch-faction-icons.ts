import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { iconCorrections, iconSources, type IconCorrection } from './faction-icon-sources.ts'

const source = 'https://raw.githubusercontent.com/AsyncTI4/TI4_map_generator_bot/HEAD/src/main/resources/emojis/factions'
const size = 128
const out = join('public', 'factions')
const transparent = { r: 0, g: 0, b: 0, alpha: 0 }
mkdirSync(out, { recursive: true })

function contain(image: Buffer, side: number) {
  return sharp(image).resize(side, side, { fit: 'contain', background: transparent })
}

async function contentBox(image: Buffer) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let left = info.width, top = info.height, right = 0, bottom = 0
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * 4 + 3] === 0) continue
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.max(right, x + 1)
      bottom = Math.max(bottom, y + 1)
    }
  }
  return { left, top, right, bottom }
}

async function correct(image: Buffer, { dx = 0, dy = 0, scale = 1 }: IconCorrection) {
  const box = await contentBox(await contain(image, size).png().toBuffer())
  const centre = size / 2
  const fit = Math.min(
    scale,
    (centre + dx) / (centre - box.left),
    (centre - dx) / (box.right - centre),
    (centre + dy) / (centre - box.top),
    (centre - dy) / (box.bottom - centre),
  )
  const side = Math.floor(size * fit)
  const offset = Math.floor((size - side) / 2)
  return sharp({ create: { width: size, height: size, channels: 4, background: transparent } })
    .composite([{ input: await contain(image, side).png().toBuffer(), left: offset + dx, top: offset + dy }])
}

for (const [factionId, file] of Object.entries(iconSources)) {
  const response = await fetch(`${source}/${file}`)
  if (!response.ok) throw new Error(`${file}: ${response.status}`)
  const image = Buffer.from(await response.arrayBuffer())
  const correction = iconCorrections[factionId]
  const icon = await (correction ? await correct(image, correction) : contain(image, size))
    .png({ compressionLevel: 9 })
    .toBuffer()
  writeFileSync(join(out, `${factionId}.png`), icon)
  console.log(`${factionId}.png ${icon.length} bytes`)
}
