import { exports } from 'cloudflare:workers'
import { signIn } from '../../worker/auth/sessions.ts'
import { db, env } from '../support.ts'

export const origin = 'https://example.com'

export class Browser {
  readonly cookies = new Map<string, string>()

  cookieHeader(): string {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ')
  }

  async send(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Response> {
    const response = await (exports as { default: Fetcher }).default.fetch(`${origin}/api${path}`, {
      method,
      redirect: 'manual',
      headers: {
        Origin: origin,
        Cookie: this.cookieHeader(),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
    for (const cookie of response.headers.getSetCookie()) {
      const [pair, ...attributes] = cookie.split('; ')
      const [name, value] = pair!.split('=') as [string, string]
      if (attributes.includes('Max-Age=0')) this.cookies.delete(name)
      else this.cookies.set(name, decodeURIComponent(value))
    }
    return response
  }

  async ok<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await this.send(method, path, body)
    if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`)
    return response.json<T>()
  }
}

export async function signedIn(id: string = crypto.randomUUID()): Promise<Browser> {
  const browser = new Browser()
  browser.cookies.set('session', await signIn(db, env.DB, 'discord', { id, name: 'Olive' }, new Date()))
  return browser
}
