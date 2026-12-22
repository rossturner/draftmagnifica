import { useRef, useState } from 'react'
import type { Action, StartInput } from '../../worker/play/actions.ts'
import { ApiError, answer, api } from '../api.ts'
import type { Game } from '../game/model.ts'
import { useChange } from '../game/useChange.ts'

type Done = { onDone?: () => void }

export function useRecord(game: Game) {
  const change = useChange(game.id)
  const lost = useRef<{ key: string; id: string; version: number } | null>(null)
  const [asking, setAsking] = useState<{ action: Action; message: string } | null>(null)
  const param = { gameId: game.id }
  const run = (key: string, request: (requestId: string) => Promise<Game>, options: Done & { onRefused?: (error: Error) => void } = {}) => {
    const requestId = lost.current?.key === key && lost.current.version === game.version ? lost.current.id : crypto.randomUUID()
    change.mutate(() => request(requestId), {
      onSuccess: () => {
        lost.current = null
        options.onDone?.()
      },
      onError: (error) => {
        lost.current = error instanceof ApiError && error.status === 0 ? { key, id: requestId, version: game.version } : null
        options.onRefused?.(error)
      },
    })
  }
  const send = (action: Action, options: Done = {}) =>
    run(JSON.stringify(action), (requestId) => answer(api.games[':gameId'].play.records.$post({ param, json: { requestId, action } })), {
      ...options,
      onRefused: (error) => {
        if (error instanceof ApiError && error.field === 'again') setAsking({ action, message: error.message })
      },
    })
  return {
    send,
    undo: () => change.mutate(() => answer(api.games[':gameId'].play.records.last.$delete({ param, json: { counter: game.play!.counter } }))),
    start: (input: StartInput, options: Done = {}) => run(`start:${JSON.stringify(input)}`, (requestId) => answer(api.games[':gameId'].play.start.$post({ param, json: { requestId, ...input } })), options),
    asking: asking && {
      message: asking.message,
      kind: asking.action.kind,
      again: () => {
        setAsking(null)
        send({ ...asking.action, again: true } as Action)
      },
      cancel: () => {
        setAsking(null)
        change.reset()
      },
    },
    error: asking ? null : change.error,
    clearError: () => change.reset(),
    pending: change.isPending,
    blocked: change.isPending || !!game.play?.winner,
  }
}

export type Recorder = ReturnType<typeof useRecord>
