import { Box, ButtonBase, Typography } from '@mui/material'
import { copy } from '../copy.ts'
import { systemName } from '../map/labels.ts'
import { type ListedTile, tilesOn } from '../map/scene.ts'
import type { DrawnMap } from './gameMap.ts'
import { type Game, playerIn } from './model.ts'
import { PlayerSentence } from './PlayerName.tsx'

const words = copy.game.map
const row = { display: 'flex', alignItems: 'baseline', justifyContent: 'flex-start', gap: 1, width: '100%', px: 0.5, py: 0.375, textAlign: 'left', borderRadius: 0.5 } as const

function Contents({ game, listed: { tile, seat } }: { game: Game; listed: ListedTile }) {
  const { name, note } = tile.type === 'hyperlane' ? { name: copy.tile.hyperlaneOnly, note: '' } : systemName(tile)
  const owner = playerIn(game, seat)
  return (
    <>
      <Typography component="span" variant="body2" sx={{ width: 40, flexShrink: 0, fontVariantNumeric: 'tabular-nums', color: 'text.secondary' }}>{tile.id}</Typography>
      <Typography component="span" variant="body2" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        {name}
        {note && <Box component="span" sx={{ color: 'text.secondary' }}>{copy.symbols.separator}{note}</Box>}
        {seat !== undefined && (
          <Box component="span" sx={{ color: 'text.secondary' }}>
            {copy.symbols.separator}
            {owner ? <PlayerSentence say={words.homeOf} game={game} playerId={owner.id} /> : copy.map.space.home(seat + 1, undefined)}
          </Box>
        )}
      </Typography>
    </>
  )
}

export function TileList({ game, drawn, last, onChoose }: { game: Game; drawn: DrawnMap; last: string | null; onChoose: (key: string) => void }) {
  return (
    <>
      <Typography variant="h6" component="h3" sx={{ mb: 0.5 }}>{words.tiles}</Typography>
      <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
        {tilesOn(drawn.map, drawn.saved.expansions).map((listed) => {
          const { key, tile } = listed
          return (
            <li key={key ?? tile.id}>
              {key === null ? <Box sx={row}><Contents game={game} listed={listed} /></Box> : (
                <ButtonBase autoFocus={key === last} onClick={() => onChoose(key)} sx={{ ...row, '&:hover': { bgcolor: 'action.hover' }, '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: -2 } }}>
                  <Contents game={game} listed={listed} />
                </ButtonBase>
              )}
            </li>
          )
        })}
      </Box>
    </>
  )
}
