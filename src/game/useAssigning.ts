import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query'
import { answer, api } from '../api.ts'
import { keys } from '../queries.ts'
import type { Game } from './model.ts'
import type { Change } from './useChange.ts'

interface Choice {
  playerId: string
  factionId: string | null
}
interface Assigning {
  choices: Choice[]
  refusals: string[]
}
const nothing: Assigning = { choices: [], refusals: [] }

export function useAssigning(gameId: string, change: Change) {
  const client = useQueryClient()
  const queryKey = keys.assigning(gameId)
  const { data = nothing } = useQuery<Assigning>({ queryKey, queryFn: skipToken, gcTime: Number.POSITIVE_INFINITY })
  const read = () => client.getQueryData<Assigning>(queryKey) ?? nothing
  const write = (next: Assigning) => {
    if (next.choices.length > 0 || next.refusals.length > 0) client.setQueryData(queryKey, next)
    else {
      void client.resetQueries({ queryKey, exact: true })
      client.removeQueries({ queryKey, exact: true, predicate: (query) => query.getObserversCount() === 0 })
    }
  }
  const request = async (send: () => Promise<Game>) => {
    const game = { queryKey: keys.game(gameId), exact: true }
    try {
      await change.mutateAsync(async () => {
        // A read of the game that began before this change could arrive after it and put the old game back.
        if (client.isFetching(game)) await client.refetchQueries(game, { cancelRefetch: false })
        return send()
      })
    } catch (error) {
      const { message } = error as Error
      const { choices, refusals } = read()
      write({ choices, refusals: [...new Set([...refusals, message])] })
    }
  }
  const choose = async (choice: Choice) => {
    const [sending, ...waiting] = read().choices
    write({ choices: sending ? [sending, ...waiting.filter((item) => item.playerId !== choice.playerId), choice] : [choice], refusals: [] })
    if (sending) return
    for (let next: Choice | undefined = choice; next; next = read().choices[0]) {
      const { playerId, factionId } = next
      await request(() => answer<Game>(api.games[':gameId'].players[':playerId'].faction.$put({ param: { gameId, playerId }, json: { factionId } })))
      write({ ...read(), choices: read().choices.slice(1) })
    }
  }
  const confirm = () => {
    write(nothing)
    void request(() => answer<Game>(api.games[':gameId'].confirm.$post({ param: { gameId } })))
  }
  return { ...data, choose, confirm, confirming: change.isPending && data.choices.length === 0 }
}
