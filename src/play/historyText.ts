import { tyrantEdictOf } from '../../worker/play/edicts.ts'
import { edictById, lawById, objectiveById, secretById, sourceById, strategyCardName } from '../../worker/play/cards.ts'
import { cardById } from '../../worker/twilight/cards.ts'
import type { Phase, PlayView } from '../../worker/play/view.ts'
import { copy } from '../copy.ts'
import { byTotal, type Game, playerName } from '../game/model.ts'

type Entry = PlayView['history'][number]
const h = copy.play.history

export const objectiveName = (id: string | null) => (id ? (objectiveById.get(id)?.name ?? secretById.get(id)?.name ?? id) : '')
export const lawName = (id: string | null) => (id ? (lawById.get(id)?.name ?? id) : '')
export const sourceName = (id: string | null) => (id === 'law' ? '' : id ? (sourceById.get(id)?.name ?? id) : '')
export const edictName = (id: string | null) => (id ? (edictById.get(id)?.name ?? id) : '')
export const gameCardName = (id: string | null) => (id ? (cardById.get(id)?.name ?? id) : '')
export const cardName = (id: string | null) => (id ? (strategyCardName[id] ?? id) : '')

export const phaseName = (phase: Phase) => copy.play.phases[phase].toLowerCase()

export const leader = (game: Game) => byTotal(game)[0]!

export const recorderName = (entry: Pick<Entry, 'byOrganiser' | 'recordedByName'>) => (entry.byOrganiser ? h.organiser : (entry.recordedByName ?? h.organiser))

export function historyText(entry: Entry, game: Game): string {
  const role = (r: 'player' | 'other') => entry.players.find((p) => p.role === r)
  const name = playerName(game, role('player')?.playerId ?? null)
  const other = playerName(game, role('other')?.playerId ?? null)
  const referred = () => game.play?.history.find((e) => e.position === entry.refersTo)
  const referredSource = () => {
    const record = referred()
    return record?.kind === 'law' ? lawName(record.card) : sourceName(record?.card ?? null)
  }
  switch (entry.kind) {
    case 'start': return h.start(name)
    case 'choose': return other ? h.chooseFor(name, cardName(entry.card), other) : h.choose(name, cardName(entry.card))
    case 'giveBack': return h.giveBack(playerName(game, entry.holder), cardName(entry.card))
    case 'act': return h.act(name)
    case 'endTurn': return h.endTurn(name)
    case 'pass': return h.pass(name)
    case 'next': return h.next(phaseName(entry.phase), entry.round)
    case 'previous': return h.previous(phaseName(entry.phase), entry.round)
    case 'speaker': return h.speaker(name)
    case 'zero': return h.zero(name)
    case 'reveal': return h.reveal(objectiveName(entry.card))
    case 'change': return h.change(objectiveName(entry.fromCard), objectiveName(entry.card))
    case 'unreveal': return h.unreveal(objectiveName(entry.card))
    case 'score': return h.score(name, objectiveName(entry.card))
    case 'unscore': return h.unscore(name, objectiveName(entry.card))
    case 'secret': return (role('player')?.points ?? 0) > 0 ? h.secret(name) : h.unsecret(name)
    case 'law':
      if (entry.card === 'classified-document-leaks' && entry.fromCard) return h.leaked(objectiveName(entry.fromCard), other)
      return name ? h.lawElecting(lawName(entry.card), name) : h.law(lawName(entry.card))
    case 'discard': return h.discard(lawName(entry.card))
    case 'removeLaw': return h.removeLaw(lawName(entry.card))
    case 'moveLaw': return h.moveLaw(lawName(entry.card), name)
    case 'points': {
      const players = entry.players.filter((p) => p.role === 'player')
      const source = entry.description ? copy.play.points.described(sourceName(entry.card), entry.description) : other ? copy.play.points.fromPlayer(sourceName(entry.card), other) : sourceName(entry.card)
      if (players.length === 1) {
        const [only] = players
        return only!.points > 0 ? h.gained(name, only!.points, source) : h.lost(name, -only!.points, source)
      }
      return h.many(source, players.filter((p) => p.points > 0).length, players.filter((p) => p.points < 0).length, players.every((p) => Math.abs(p.points) === 1))
    }
    case 'move': return h.move(referredSource(), name)
    case 'remove': return h.remove(referredSource(), name)
    case 'tyrant': return h.tyrant(name)
    case 'edict':
    case 'extraEdict': {
      const old = entry.refersTo === null ? null : referred()
      if (old) return name ? h.edictForInstead(edictName(entry.card), name, edictName(old.card)) : h.edictInstead(edictName(entry.card), edictName(old.card))
      return name ? h.edictFor(edictName(entry.card), name) : h.edict(edictName(entry.card))
    }
    case 'removeEdict': return h.removeEdict(edictName(referred()?.card ?? null))
    case 'gainCard': return (other ? h.cardMoved(name, gameCardName(entry.card), other) : h.cardGained(name, gameCardName(entry.card))) + (entry.fromCard ? h.cardReplacing(gameCardName(entry.fromCard)) : '')
    case 'loseCard': return h.cardLost(name, gameCardName(entry.card))
    case 'finish': return h.finish(name)
    default: return h.unknown
  }
}

export function resolvedNow(game: Game) {
  const play = game.play!
  if (play.phase !== 'benediction') return undefined
  return tyrantEdictOf(play.edicts, play.round)
}
