import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'
import { useId, useState } from 'react'
import { holderOf } from '../../worker/play/state.ts'
import { cardById, cardsIn, replacedBy, textOf } from '../../worker/twilight/cards.ts'
import { copy } from '../copy.ts'
import type { Game } from '../game/model.ts'
import { useBusy } from '../live/busy.ts'
import { cardLine, unitName } from '../twilight/twilightModel.ts'
import { useOrigin } from '../twilight/useCardName.ts'
import { ListPicker } from './CardPicker.tsx'
import type { Recorder } from './useRecord.ts'

const c = copy.play.cards

function Sure({ title, text, onBack, onConfirm }: { title: string; text: string; onBack: () => void; onConfirm: () => void }) {
  useBusy(true)
  const id = useId()
  return (
    <Dialog open onClose={onBack} aria-labelledby={id} fullWidth maxWidth="xs">
      <DialogTitle id={id}>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{text}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onBack}>{copy.game.cancel}</Button>
        <Button variant="contained" onClick={onConfirm}>{c.confirm}</Button>
      </DialogActions>
    </Dialog>
  )
}

export function AddCard({ game, recorder, playerId, onClose }: { game: Game; recorder: Recorder; playerId: string; onClose: () => void }) {
  const [asking, setAsking] = useState<{ card: string; title: string; text: string } | null>(null)
  const origin = useOrigin()
  const name = game.players.find((p) => p.id === playerId)?.name ?? ''
  const mine = game.play!.held[playerId] ?? []
  const effect = (card: string) => {
    const from = game.players.find((p) => p.id === holderOf(game.play!, card, playerId))
    const old = replacedBy(mine, card)
    return { from, old: old ? cardById.get(old) : undefined }
  }
  const items = cardsIn(game.expansionIds)
    .filter((card) => !mine.includes(card.id))
    .map((card) => {
      const { from, old } = effect(card.id)
      return { id: card.id, name: card.name, kind: card.type, find: textOf(card, game.expansionIds), detail: cardLine(card, origin).text, note: [from && c.moves(from.name), old && c.replaces(old.name)].filter(Boolean).join('. ') }
    })
  const add = (card: string) => {
    recorder.send({ kind: 'gainCard', card, playerId })
    onClose()
  }
  const pick = (card: string) => {
    const { from, old } = effect(card)
    if (!from && !old) return add(card)
    const found = cardById.get(card)!
    const text = [from && c.moveText(from.name, name), old && c.replaceText(name, unitName(found.unit!, 1), old.name)].filter(Boolean).join(' ')
    setAsking({ card, title: c.sureTitle(found.name, name), text })
  }
  return (
    <>
      <ListPicker title={c.pickTitle(name)} items={items} search={c.search} empty={c.noMatch} filter={{ label: c.kindLabel, all: c.anyKind, options: c.kinds }} onPick={pick} onClose={onClose} />
      {asking && <Sure title={asking.title} text={asking.text} onBack={() => setAsking(null)} onConfirm={() => add(asking.card)} />}
    </>
  )
}
