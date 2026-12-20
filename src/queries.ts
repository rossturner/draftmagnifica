import { type DefaultOptions, useQuery } from '@tanstack/react-query'
import type { InferResponseType } from 'hono/client'
import type { Catalogue } from '../worker/draft/model.ts'
import type { GameView } from '../worker/draft/view.ts'
import type { ScreenView } from '../worker/play/view.ts'
import { answer, api, isGone } from './api.ts'

export const queryDefaults: DefaultOptions = {
  queries: { refetchOnWindowFocus: true, refetchInterval: false, retry: false, staleTime: 0 },
  mutations: { retry: false },
}

export type Me = InferResponseType<typeof api.auth.me.$get, 200>

export const keys = {
  me: ['me'] as const,
  games: ['games'] as const,
  maps: ['maps'] as const,
  catalogue: ['catalogue'] as const,
  game: (id: string) => ['game', id] as const,
  assigning: (id: string) => ['assigning', id] as const,
  links: (id: string) => ['game', id, 'links'] as const,
  screen: (id: string) => ['screen', id] as const,
}

export const useCatalogue = () =>
  useQuery({
    queryKey: keys.catalogue,
    queryFn: () => answer<Catalogue>(api.catalogue.$get()),
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
  })

export type ListedGame = InferResponseType<typeof api.games.$get, 200>['games'][number]

export const useGames = (enabled = true) =>
  useQuery({ queryKey: keys.games, queryFn: () => answer<{ games: ListedGame[] }>(api.games.$get()), enabled })

export type SavedMap = InferResponseType<typeof api.maps.$get, 200>['maps'][number]

export const useMaps = (enabled: boolean) =>
  useQuery({ queryKey: keys.maps, queryFn: () => answer<{ maps: SavedMap[] }>(api.maps.$get()), enabled })

export const useGame = (id: string, enabled = true) =>
  useQuery({
    queryKey: keys.game(id),
    queryFn: () => answer<GameView>(api.games[':gameId'].$get({ param: { gameId: id } })),
    enabled,
  })

export const useLinks = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: keys.links(id),
    queryFn: () =>
      answer<{ links: { playerId: string; url: string }[] }>(api.games[':gameId'].links.$get({ param: { gameId: id } })),
    enabled,
  })

export const useMe = () => useQuery({ queryKey: keys.me, queryFn: () => answer<Me>(api.auth.me.$get()) })

export const useScreen = (id: string, lost: boolean) =>
  useQuery({
    queryKey: keys.screen(id),
    queryFn: () => answer<ScreenView>(api.games[':gameId'].screen.$get({ param: { gameId: id } })),
    refetchInterval: (query) => (lost && !isGone(query.state.error) ? 60_000 : false),
  })
