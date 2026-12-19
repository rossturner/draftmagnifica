import { crc32, deflateSync } from 'node:zlib'
import type { Raster } from './paint.ts'

function chunk(type: string, body: Buffer) {
  const head = Buffer.alloc(8), tail = Buffer.alloc(4)
  head.writeUInt32BE(body.length, 0); head.write(type, 4, 'latin1')
  tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])), 0)
  return Buffer.concat([head, body, tail])
}

export function png({ w, h, data }: Raster) {
  const rows = Buffer.alloc(h * (w * 4 + 1)), header = Buffer.alloc(13)
  for (let y = 0; y < h; y++) Buffer.from(data.buffer, y * w * 4, w * 4).copy(rows, y * (w * 4 + 1) + 1)
  header.writeUInt32BE(w, 0); header.writeUInt32BE(h, 4); header.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows, { level: 6 })), chunk('IEND', Buffer.alloc(0))])
}

export const dataUrl = (raster: Raster) => `data:image/png;base64,${png(raster).toString('base64')}`
