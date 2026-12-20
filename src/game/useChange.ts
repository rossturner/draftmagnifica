import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { GameView } from '../../worker/draft/view.ts'
import { ApiError } from '../api.ts'
import { keys } from '../queries.ts'

export function useChange(gameId: string, { refusedAfterFetch = false } = {}) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (request: () => Promise<GameView>) => request(),
    onSuccess: (game) => {
      client.setQueryData(keys.game(gameId), game)
      void client.invalidateQueries({ queryKey: keys.links(gameId) })
      void client.invalidateQueries({ queryKey: keys.games })
    },
    onError: (error) => {
      if (!(error instanceof ApiError) || error.status !== 409) return undefined
      const fetched = client.invalidateQueries({ queryKey: keys.game(gameId) })
      return refusedAfterFetch ? fetched : undefined
    },
  })
}

export type Change = ReturnType<typeof useChange>
