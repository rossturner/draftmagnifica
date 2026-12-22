import { Box, Button, Typography } from '@mui/material'
import { useId, useMemo, useState } from 'react'
import { homesOf } from '../../worker/draft/map.ts'
import { homesInOrder } from '../../worker/map/moves.ts'
import { spaceKey } from '../../worker/map/spaces.ts'
import { kindsOf } from '../../worker/milty/draft.ts'
import { copy } from '../copy.ts'
import { GameMapView, LargeMap, MapActions } from '../game/GameMap.tsx'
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

export function MiltySeats({ game, drawn, wide, busy, onPick, onSystem }: { game: Game; drawn: SeatsMap; wide: boolean; busy: boolean; onPick: (pick: Pick) => void; onSystem: (key: string) => void }) {
  const heading = useId()
  const [enlarged, setEnlarged] = useState(false)
  const board = (select: (key: string | null) => void, open: string[]) => (
    <Box sx={{ minWidth: 0 }}>
      <GameMapView
        drawn={drawn}
        height={wide ? 'clamp(340px, calc(100vh - 460px), 720px)' : 300}
        onSelect={select}
        open={open}
        controls="below"
        actions={<MapActions game={game} drawn={drawn} onEnlarge={() => setEnlarged(true)} />}
      />
      {enlarged && <LargeMap game={game} drawn={drawn} onClose={() => setEnlarged(false)} />}
    </Box>
  )
  const { find } = systemsOn(drawn.map, drawn.saved.expansions)
  if (!kindsOf(game).includes('seat')) {
    return (
      <Box component="section" aria-labelledby={heading}>
        <Typography id={heading} variant="h6" component="h3" sx={{ mb: 1 }}>{words.mapTitle}</Typography>
        {board((key) => key && find(key) && onSystem(key), [])}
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
      <Box sx={{ display: 'grid', gridTemplateColumns: wide ? '7fr 5fr' : 'minmax(0, 1fr)', gap: wide ? 3 : 1.5, alignItems: 'start' }}>
        {board(select, canTake ? free.map((f) => f.key) : [])}
        <Box component="ol" sx={{ listStyle: 'none', p: 0, m: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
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
    </Box>
  )
}
