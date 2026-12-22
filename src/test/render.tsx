import { QueryClient } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import type { ReactNode } from 'react'
import { act } from 'react'
import { vi } from 'vitest'
import App from '../App.tsx'
import { Providers } from '../providers.tsx'
import { queryDefaults } from '../queries.ts'
import { FactionInfo } from '../factions/FactionInfo.tsx'
import { KingInfo } from '../twilight/KingInfo.tsx'
import { catalogue } from './fixtures.ts'
import { Navigator } from './Navigator.tsx'
import { Where } from './Where.tsx'

type Handler = unknown | ((request: { url: URL; body: unknown }) => unknown)
export type Served = Record<string, Handler>

export const refuse = (status: number, error: string, field?: string) =>
  Response.json(field ? { error, field } : { error }, { status })

export async function enter(user: UserEvent, field: HTMLElement, text: string) {
  await user.click(field)
  await user.paste(text)
}

export function serve(routes: Served) {
  const calls: { method: string; path: string; body: unknown }[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const address = typeof input === 'string' || input instanceof URL ? String(input) : input.url
    const url = new URL(address, window.location.origin)
    const method = (init?.method ?? 'GET').toUpperCase()
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    const key = `${method} ${url.pathname}`
    calls.push({ method, path: url.pathname, body })
    const handler = routes[key] ?? routes[key.replace(/[^/]+$/, '*')]
    if (handler === undefined) return Response.json({ error: `No handler for ${key}.` }, { status: 500 })
    const result = typeof handler === 'function' ? await handler({ url, body }) : handler
    return result instanceof Response ? result.clone() : Response.json(result)
  })
  return calls
}

const always: Served = { 'GET /api/auth/me': { organiser: null }, 'GET /api/catalogue': catalogue }

export function renderUi(ui: ReactNode, routes: Served = {}) {
  const calls = serve({ ...always, ...routes })
  const client = new QueryClient({ defaultOptions: queryDefaults })
  render(
    <Providers client={client}>
      <MemoryRouter>
        <FactionInfo>
          <KingInfo>{ui}</KingInfo>
        </FactionInfo>
      </MemoryRouter>
    </Providers>,
  )
  return { calls, user: userEvent.setup(), client }
}

let navigateTo: (to: string) => void = () => {}
const remember = (navigate: (to: string) => void) => {
  navigateTo = navigate
}

export function renderAt(path: string, routes: Served = {}) {
  const calls = serve({ ...always, ...routes })
  const client = new QueryClient({ defaultOptions: queryDefaults })
  const { unmount } = render(
    <Providers client={client}>
      <MemoryRouter initialEntries={[path]} useTransitions={false}>
        <App />
        <Where />
        <Navigator onReady={remember} />
      </MemoryRouter>
    </Providers>,
  )
  return { calls, user: userEvent.setup(), client, unmount, navigate: (to: string) => act(() => navigateTo(to)), go: (delta: number) => act(() => navigateTo(delta as never)) }
}

export const reading = (text: string) => (_: string, element: Element | null) =>
  element?.textContent === text && [...element.children].every((child) => child.textContent !== text)
