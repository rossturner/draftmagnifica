import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'

const port = 5199
const roots = ['.tiles', 'public']
const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' }

createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname)).replace(/^[/\\]+/, '') || 'library.html'
  for (const root of roots) {
    if (path.startsWith('..')) break
    try {
      const body = await readFile(join(root, path))
      response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' })
      response.end(body)
      return
    } catch {
      continue
    }
  }
  response.writeHead(404).end('Not found')
}).listen(port, () => console.log(`Tile library at http://localhost:${port}`))
