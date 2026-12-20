import { Box, ButtonBase, TextField, Typography } from '@mui/material'
import { useState } from 'react'
import { Failed, LoadingCards } from '../components/Loading.tsx'
import { copy } from '../copy.ts'
import { useBusy } from '../live/busy.ts'
import { FactionIcon } from '../factions/FactionIcon.tsx'
import { shortName } from '../factions/names.ts'
import { useCatalogue } from '../queries.ts'
import { chosenTile, gold } from '../theme.ts'
import type { Game } from './model.ts'

const c = copy.game.grid

export function FactionGrid({
  game,
  only,
  unavailable,
  selected,
  onSelect,
}: {
  game: Game
  only?: readonly string[]
  unavailable: (factionId: string) => string | null
  selected: readonly string[]
  onSelect: (factionId: string) => void
}) {
  const [search, setSearch] = useState('')
  useBusy(search !== '')
  const { data: catalogue, error, refetch } = useCatalogue()
  if (!catalogue) return error ? <Failed error={error} retry={() => void refetch()} /> : <LoadingCards count={1} />
  const wanted = search.trim().toLowerCase()
  const inGame = (expansionId: string) => expansionId === 'base' || game.expansionIds.includes(expansionId)
  const groups = catalogue.expansions
    .map((expansion) => ({
      expansion,
      factions: catalogue.factions.filter(
        (f) =>
          f.expansionId === expansion.id &&
          inGame(f.expansionId) &&
          (!only || only.includes(f.id)) &&
          f.name.toLowerCase().includes(wanted),
      ),
    }))
    .filter((group) => group.factions.length > 0)
  return (
    <Box>
      <TextField
        size="small"
        fullWidth
        type="search"
        placeholder={c.search}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        slotProps={{ htmlInput: { 'aria-label': c.search } }}
        sx={{ mb: 1 }}
      />
      <Typography variant="body2" color="textSecondary" sx={{ mb: 1.5 }}>
        {copy.faction.readAbout}
      </Typography>
      {groups.length === 0 && <Typography color="textSecondary">{c.none}</Typography>}
      {groups.map(({ expansion, factions }) => (
        <Box key={expansion.id} sx={{ mb: 2 }}>
          <Typography variant="overline" color="textSecondary" component="h4">
            {expansion.name}
          </Typography>
          <Box
            component="ul"
            aria-label={expansion.name}
            sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 1, p: 0, m: 0, listStyle: 'none' }}
          >
            {factions.map((faction) => {
              const reason = unavailable(faction.id)
              const chosen = selected.includes(faction.id)
              const name = shortName(faction.name)
              return (
                <Box
                  component="li"
                  key={faction.id}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    pl: 1,
                    minHeight: 48,
                    borderRadius: 1,
                    border: `1px solid ${chosen ? gold : 'rgba(255,255,255,0.2)'}`,
                    bgcolor: chosen ? chosenTile : 'transparent',
                    opacity: reason ? 0.45 : 1,
                  }}
                >
                  <FactionIcon factionId={faction.id} />
                  <ButtonBase
                    aria-label={reason ? `${name}, ${reason}` : name}
                    aria-pressed={chosen}
                    aria-disabled={reason ? true : undefined}
                    onClick={() => !reason && onSelect(faction.id)}
                    sx={{ flexGrow: 1, justifyContent: 'flex-start', textAlign: 'left', p: 1, pl: 0, minHeight: 48, borderRadius: 1, cursor: reason ? 'default' : 'pointer' }}
                  >
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
                        {name}
                      </Typography>
                      {reason && (
                        <Typography variant="caption" sx={{ lineHeight: 1.2, display: 'block', '&::first-letter': { textTransform: 'uppercase' } }}>
                          {reason}
                        </Typography>
                      )}
                    </Box>
                  </ButtonBase>
                </Box>
              )
            })}
          </Box>
        </Box>
      ))}
    </Box>
  )
}
