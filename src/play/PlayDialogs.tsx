import { Button, Dialog, DialogActions, DialogTitle, Stack } from '@mui/material'
import { useEffect, useId } from 'react'
import { objectiveById } from '../../worker/play/cards.ts'
import { copy } from '../copy.ts'
import { canChoose, type Game, type GamePlayer } from '../game/model.ts'
import { useBusy } from '../live/busy.ts'
import { AddCard } from './AddCard.tsx'
import { AddPoints } from './AddPoints.tsx'
import { LawPicker, ObjectivePicker } from './CardPicker.tsx'
import { EdictPicker } from './EdictPicker.tsx'
import { FinishGame } from './FinishGame.tsx'
import { lawName, objectiveName, resolvedNow } from './historyText.ts'
import type { Open } from './open.ts'
import { PlayerPicker } from './PlayerPicker.tsx'
import type { Recorder } from './useRecord.ts'

const p = copy.play

function Choices({ title, choices, onClose }: { title: string; choices: { label: string; primary?: boolean; onClick: () => void }[]; onClose: () => void }) {
  useBusy(true)
  const id = useId()
  return (
    <Dialog open onClose={onClose} aria-labelledby={id} fullWidth maxWidth="xs">
      <DialogTitle id={id}>{title}</DialogTitle>
      <Stack spacing={1} sx={{ px: 3, pb: 1 }}>
        {choices.map((choice) => (
          <Button
            key={choice.label}
            variant={choice.primary ? 'contained' : 'outlined'}
            onClick={choice.onClick}
          >
            {choice.label}
          </Button>
        ))}
      </Stack>
      <DialogActions>
        <Button onClick={onClose}>{copy.game.cancel}</Button>
      </DialogActions>
    </Dialog>
  )
}

function impossible(game: Game, open: Open): string | null {
  const play = game.play!
  if (play.winner) return p.closed.finished
  if (open.kind === 'receiver') {
    if (play.phase !== 'strategy') return p.closed.strategyEnded
    if (play.cards.some((c) => c.id === open.card && c.holder)) return p.closed.cardTaken
    if (!canChoose(game, open.chooser)) return p.closed.chooserChanged
    return null
  }
  if (open.kind === 'censure' && !open.extra && open.replaces === undefined && play.phase !== 'benediction') return p.closed.benedictionEnded
  if (open.kind === 'censure' && open.replaces !== undefined && resolvedNow(game)?.position !== open.replaces) return p.closed.edictGone
  if (open.kind === 'moveLaw' && !play.laws.some((l) => l.id === open.law)) return p.closed.lawGone
  if (open.kind === 'movePoint' && !play.points.some((point) => point.position === open.position && point.playerId === open.from)) return p.closed.pointGone
  if ((open.kind === 'objective' || open.kind === 'change') && !play.objectives.some((o) => o.id === open.id)) return p.closed.objectiveGone
  return null
}

export function PlayDialog({ game, recorder, open, onOpen, onClose, onImpossible }: { game: Game; recorder: Recorder; open: Open; onOpen: (open: Open) => void; onClose: () => void; onImpossible: (message: string) => void }) {
  const reason = impossible(game, open)
  useEffect(() => {
    if (reason) onImpossible(reason)
  }, [reason, onImpossible])
  if (reason) return null
  const player = (id: string) => game.players.find((each) => each.id === id) as GamePlayer
  const sendAndClose = (action: Parameters<Recorder['send']>[0]) => {
    recorder.send(action)
    onClose()
  }
  switch (open.kind) {
    case 'points': return <AddPoints game={game} recorder={recorder} onClose={onClose} />
    case 'law': return <LawPicker game={game} recorder={recorder} onClose={onClose} />
    case 'reveal':
    case 'change':
      return (
        <ObjectivePicker
          game={game}
          title={open.kind === 'change' ? p.objectives.changeTitle : p.objectives.addTitle}
          startStage={open.kind === 'change' ? objectiveById.get(open.id)?.stage : open.stage}
          onPick={(id) => sendAndClose(open.kind === 'change' ? { kind: 'change', from: open.id, to: id } : { kind: 'reveal', objective: id })}
          onClose={onClose}
        />
      )
    case 'objective':
      return (
        <Choices
          title={objectiveName(open.id)}
          onClose={onClose}
          choices={[
            { label: p.objectives.change, primary: true, onClick: () => onOpen({ kind: 'change', id: open.id }) },
            { label: p.objectives.remove, onClick: () => sendAndClose({ kind: 'unreveal', objective: open.id }) },
          ]}
        />
      )
    case 'secret':
      return (
        <Choices
          title={p.objectives.secretTitle(player(open.playerId).name)}
          onClose={onClose}
          choices={[
            { label: p.objectives.addSecret, primary: true, onClick: () => sendAndClose({ kind: 'secret', playerId: open.playerId, points: 1 }) },
            { label: p.objectives.removeSecret, onClick: () => sendAndClose({ kind: 'secret', playerId: open.playerId, points: -1 }) },
          ]}
        />
      )
    case 'zero':
      return <PlayerPicker game={game} title={p.action.zeroTitle} onPick={(playerId) => sendAndClose({ kind: 'zero', playerId })} onClose={onClose} />
    case 'receiver':
      return <PlayerPicker game={game} title={p.strategy.received} onPick={(receiver) => sendAndClose({ kind: 'choose', card: open.card, chooser: open.chooser, receiver })} onClose={onClose} />
    case 'speaker':
      return <PlayerPicker game={game} title={p.speaker} exclude={[game.play!.speaker]} onPick={(playerId) => sendAndClose({ kind: 'speaker', playerId })} onClose={onClose} />
    case 'tyrant':
      return <PlayerPicker game={game} title={p.tyrantTitle} exclude={[game.play!.tyrant]} onPick={(playerId) => sendAndClose({ kind: 'tyrant', playerId })} onClose={onClose} />
    case 'edict':
      return <EdictPicker onClose={onClose} onPick={(edict) => (edict === 'censure' ? onOpen({ kind: 'censure', extra: true }) : sendAndClose({ kind: 'edict', edict, extra: true }))} />
    case 'censure':
      return <PlayerPicker game={game} title={p.benediction.censureTitle} onPick={(playerId) => sendAndClose({ kind: 'edict', edict: 'censure', playerId, ...(open.replaces === undefined ? {} : { replaces: open.replaces }), ...(open.extra ? { extra: true } : {}) })} onClose={onClose} />
    case 'addCard':
      return <AddCard game={game} recorder={recorder} playerId={open.playerId} onClose={onClose} />
    case 'finish':
      return <FinishGame game={game} recorder={recorder} onClose={onClose} />
    case 'moveLaw':
      return <PlayerPicker game={game} title={p.laws.moveTo(lawName(open.law))} exclude={[game.play!.laws.find((law) => law.id === open.law)?.holder ?? null]} onPick={(playerId) => sendAndClose({ kind: 'moveLaw', law: open.law, playerId })} onClose={onClose} />
    case 'movePoint':
      return <PlayerPicker game={game} title={p.points.moveTo} exclude={[open.from]} onPick={(to) => sendAndClose({ kind: 'move', position: open.position, from: open.from, playerId: to })} onClose={onClose} />
  }
}
