import { Box, Button, Typography } from '@mui/material'
import { useId, useMemo } from 'react'
import { homesOf } from '../../worker/draft/map.ts'
import { homesInOrder } from '../../worker/map/moves.ts'
import { spaceKey } from '../../worker/map/spaces.ts'
import { kindsOf } from '../../worker/milty/draft.ts'
import { copy } from '../copy.ts'
import { GameMapView } from '../game/GameMap.tsx'
import { gameMap } from '../game/gameMap.ts'
import { type Game, playerName } from '../game/model.ts'
import { systemsOn } from '../map/scene.ts'
import { acting, factionOf, type Pick, sliceLetter, sliceOf, takenBy } from './miltyModel.ts'

const words = copy.milty

function useDrawn(game: Game) {
  return useMemo(() => {
    const drawn = gameMap(game)
    if (!drawn) return null
    const players = game.players.map((p) => ({ seat: p.seat, result: { factionId: factionOf(game, p.id) } }))
    const seats = drawn.seats.map((seat, i) => (i === 0 && kindsOf(game).includes('seat') ? { ...seat, name: seat.name ? seat.name + copy.symbols.separator + words.speaker : words.speaker } : seat))
    return { ...drawn, seats, map: { ...drawn.map, homes: homesOf({ players }, drawn.map.spaces) } }
  }, [game])
}

export type SeatsMap = NonNullable<ReturnType<typeof useDrawn>>
export { useDrawn as useSeatsMap }

export function MiltySeats({ game, drawn, height, busy, onPick, onSystem }: { game: Game; drawn: SeatsMap; height: number; busy: boolean; onPick: (pick: Pick) => void; onSystem: (key: string) => void }) {
  const heading = useId()
  const { find } = systemsOn(drawn.map, drawn.saved.expansions)
  if (!kindsOf(game).includes('seat')) {
    return (
      <Box component="section" aria-labelledby={heading}>
        <Typography id={heading} variant="h6" component="h3" sx={{ mb: 1 }}>{words.mapTitle}</Typography>
        <GameMapView drawn={drawn} height={height} onSelect={(key) => key && find(key) && onSystem(key)} open={[]} />
        <Typography variant="body2" color="textSecondary" sx={{ mt: 1.5 }}>{words.seatsFromPriority}</Typography>
      </Box>
    )
  }
  const homes = homesInOrder(drawn.map.spaces)
  const turn = acting(game)
  const canTake = !!turn?.needs.includes('seat')
  const free = homes.flatMap((home, seat) => (takenBy(game, 'seat', seat) ? [] : [{ key: spaceKey(home), seat }]))
  const select = (key: string | null) => {
    if (!key) return
    const seat = free.find((f) => f.key === key)?.seat
    if (canTake && seat !== undefined) {
      if (!busy) onPick({ kind: 'seat', seat })
    } else if (find(key)) onSystem(key)
  }
  return (
    <Box component="section" aria-labelledby={heading}>
      <Typography id={heading} variant="h6" component="h3" sx={{ mb: 1 }}>{words.seatsTitle}</Typography>
      <GameMapView drawn={drawn} height={height} onSelect={select} open={canTake ? free.map((f) => f.key) : []} />
      <Box component="ol" sx={{ listStyle: 'none', p: 0, m: 0, mt: 1.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
        {homes.map((_, seat) => {
          const player = takenBy(game, 'seat', seat)
          const slice = player ? sliceOf(game, player.id) : null
          return (
            <Box key={seat} component="li" sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, minHeight: 32 }}>
              <Typography sx={{ fontWeight: 700, minWidth: 56 }}>{words.seat(seat + 1)}</Typography>
              {seat === 0 && <Typography variant="body2" color="primary" sx={{ fontWeight: 700 }}>{words.speaker}</Typography>}
              <Box sx={{ flexGrow: 1 }} />
              {player ? (
                <Typography variant="body2" color="textSecondary">
                  {words.takenBy(playerName(game, player.id))}
                  {slice !== null && copy.symbols.separator + words.slice(sliceLetter(slice))}
                </Typography>
              ) : canTake && <Button size="small" variant="outlined" disabled={busy} onClick={() => onPick({ kind: 'seat', seat })}>{words.take.seat(seat + 1)}</Button>}
            </Box>
          )
        })}
      </Box>
    </Box>
  )
}
