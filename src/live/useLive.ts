import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import type { LiveMessage } from '../../worker/live/tell.ts'
import { isGone } from '../api.ts'
import { keys } from '../queries.ts'
import { reloadWhenSafe } from './busy.ts'

const LOST_AFTER_MS = 5000
const FIRST_RETRY_MS = 1000
const LONGEST_RETRY_MS = 30000
const PING_MS = 30000

export function useLive(gameId: string, { screen = false } = {}): 'connected' | 'lost' {
  const client = useQueryClient()
  const [lost, setLost] = useState(false)
  useEffect(() => {
    let socket: WebSocket | null = null
    let retry = FIRST_RETRY_MS
    let stopped = false
    let opened = false
    let checked = false
    let waiting = false
    let lostTimer: ReturnType<typeof setTimeout> | undefined
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let ping: ReturnType<typeof setInterval> | undefined
    const key = screen ? keys.screen(gameId) : keys.game(gameId)
    const fetchAgain = () => void client.invalidateQueries({ queryKey: key, exact: true }, { cancelRefetch: false })
    const connect = () => {
      const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws'
      const current = new WebSocket(`${scheme}://${window.location.host}/api/games/${gameId}/live${screen ? '?screen=1' : ''}`)
      socket = current
      let reached = false
      current.onopen = () => {
        reached = true
        checked = false
        clearTimeout(lostTimer)
        lostTimer = undefined
        setLost(false)
        retry = FIRST_RETRY_MS
        if (opened) fetchAgain()
        opened = true
        ping = setInterval(() => current.readyState === 1 && current.send('ping'), PING_MS)
      }
      current.onmessage = (event) => {
        if (event.data === 'pong') return
        const message = JSON.parse(String(event.data)) as LiveMessage
        if (message.build !== __BUILD__) return reloadWhenSafe(screen)
        if (message.kind === 'deleted') return fetchAgain()
        const held = client.getQueryData<{ version: number; play?: unknown }>(key)
        const version = held?.version ?? 0
        if (message.version <= version) return
        if (message.kind === 'play' && !screen && held && message.version === version + 1) return void client.setQueryData(key, { ...held, version: message.version, play: message.play })
        if (message.kind === 'screen' && screen) return void client.setQueryData(key, message.screen)
        fetchAgain()
      }
      current.onclose = () => {
        clearInterval(ping)
        if (stopped || isGone(client.getQueryState(key)?.error)) return
        if (!reached && !checked) {
          checked = true
          fetchAgain()
        }
        lostTimer ??= setTimeout(() => setLost(true), LOST_AFTER_MS)
        if (document.hidden) waiting = true
        else retryTimer = setTimeout(connect, retry)
        retry = Math.min(retry * 2, LONGEST_RETRY_MS)
      }
    }
    const returned = () => {
      if (document.hidden || !waiting) return
      waiting = false
      retry = FIRST_RETRY_MS
      connect()
    }
    document.addEventListener('visibilitychange', returned)
    connect()
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', returned)
      clearTimeout(lostTimer)
      clearTimeout(retryTimer)
      clearInterval(ping)
      socket?.close()
    }
  }, [client, gameId, screen])
  return lost ? 'lost' : 'connected'
}
