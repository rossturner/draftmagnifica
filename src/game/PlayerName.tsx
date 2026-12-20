import { Box } from '@mui/material'
import { Fragment } from 'react'
import { factionIcon } from '../factions/links.ts'
import { ringed } from '../theme.ts'
import type { Game, GamePlayer } from './model.ts'

const SIZE = '1.2em'
const PLACE = '\uFFFC'

export function PlayerIcon({ player }: { player: GamePlayer }) {
  const { factionId, colourId } = player.result ?? {}
  if (!factionId) return null
  return (
    <Box component="span" aria-hidden sx={{ ...ringed(colourId, 2), p: '1px', mr: 0.5, verticalAlign: 'middle' }}>
      <Box component="img" src={factionIcon(factionId)} alt="" sx={{ width: SIZE, height: SIZE, objectFit: 'contain' }} />
    </Box>
  )
}

export function PlayerName({ game, playerId, name }: { game: Game; playerId: string; name?: string }) {
  const player = game.players.find((p) => p.id === playerId)
  const shown = name ?? player?.name ?? ''
  if (!player?.result?.factionId) return shown
  const firstWord = shown.split(' ', 1)[0]!
  return (
    <>
      <Box component="span" sx={{ whiteSpace: 'nowrap' }}><PlayerIcon player={player} />{firstWord}</Box>
      {shown.slice(firstWord.length)}
    </>
  )
}

export function PlayerSentence({ say, ...player }: { say: (name: string) => string; game: Game; playerId: string; name?: string }) {
  return say(PLACE).split(PLACE).map((part, i) => <Fragment key={i}>{i > 0 && <PlayerName {...player} />}{part}</Fragment>)
}
