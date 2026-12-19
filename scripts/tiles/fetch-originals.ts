import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { tiles } from './tiles.ts'

const source = 'https://raw.githubusercontent.com/heisenbugged/ti4-lab/HEAD/public/tiles'
const out = join('.tiles', 'originals')
mkdirSync(out, { recursive: true })

async function fetchOriginal(id: string) {
  const response = await fetch(`${source}/ST_${id}.png`)
  if (!response.ok) throw new Error(`Tile ${id}: ${response.status}`)
  const image = sharp(Buffer.from(await response.arrayBuffer()))
  const { height } = await image.metadata()
  const hex = height === 512 ? image.extract({ left: 0, top: 34, width: 512, height: 444 }) : image
  await hex.resize(416, 361, { fit: 'fill' }).jpeg({ quality: 82 }).toFile(join(out, `${id}.jpg`))
}

const wanted = tiles.filter((t) => t.orig).map((t) => t.id)
for (let i = 0; i < wanted.length; i += 12) await Promise.all(wanted.slice(i, i + 12).map(fetchOriginal))
console.log(`Fetched ${wanted.length} original tile images into ${out}`)
