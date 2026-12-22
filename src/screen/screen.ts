import { everyonePassed, type ScreenView } from '../../worker/play/view.ts'
import { copy } from '../copy.ts'

export type Screen = ScreenView & { play: NonNullable<ScreenView['play']> }
export type ScreenPlayer = ScreenView['players'][number]

const s = copy.screen
export const grey = '#a9afbf'

export const playerOf = (screen: Screen, id: string | null) => screen.players.find((p) => p.id === id)
export function shownName(screen: Screen, player: ScreenPlayer, wide: boolean): string {
  if (wide) return player.name
  const given = (name: string) => name.trim().split(/\s+/)[0]!
  return screen.players.some((p) => p.id !== player.id && given(p.name) === given(player.name)) ? player.name : given(player.name)
}
export const totalOf = (screen: Screen, id: string) => screen.play.totals[id] ?? 0

export function line(screen: Screen): string {
  const play = screen.play
  const name = (id: string | null) => playerOf(screen, id)?.name ?? ''
  if (play.winner) return s.finished
  if (play.phase === 'strategy') return play.chooser ? s.choosing(name(play.chooser)) : s.allChosen
  if (play.phase === 'action') {
    if (play.acting) return s.acting(name(play.acting))
    return everyonePassed(play) ? s.allPassed : ''
  }
  if (play.phase === 'benediction') return s.blessing
  return play.phase === 'status' ? s.scoring : s.voting
}

export function phaseTitle(screen: Screen): string {
  const play = screen.play
  if (play.winner) return s.winner
  if (play.phase === 'strategy') return s.strategyCards
  if (play.phase === 'benediction') return s.benediction
  return play.phase === 'agenda' ? s.votingOrder : s.turnOrder
}
