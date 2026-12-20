import { Alert, Box, Button, ButtonBase, List, ListItem, Stack, Typography } from '@mui/material'
import { useState } from 'react'
import { answer, api } from '../api.ts'
import { copy } from '../copy.ts'
import { FactionIcon } from '../factions/FactionIcon.tsx'
import { inSentence, shortName, useFactionName } from '../factions/names.ts'
import { useBusy } from '../live/busy.ts'
import { chosenTile, gold } from '../theme.ts'
import { ColourChoice, Refused } from './BanRank.tsx'
import { type Game, onlyOneLeft, playerName } from './model.ts'
import type { Change } from './useChange.ts'

const h = copy.game.selection
const P = ({ children }: { children: string }) => <Typography sx={{ mb: 1.5 }}>{children}</Typography>

export function HandEditor({
  game,
  playerId,
  hand,
  change,
  initial,
  initialColours,
  onDone,
}: {
  game: Game
  playerId: string
  hand: readonly string[]
  change: Change
  initial?: string | null
  initialColours?: string[]
  onDone?: () => void
}) {
  const [selected, setSelected] = useState<string | null>(initial ?? null)
  const [colourIds, setColourIds] = useState<string[]>(initialColours ?? [])
  useBusy(selected !== (initial ?? null) || colourIds.join() !== (initialColours ?? []).join())
  const name = useFactionName()
  const own = playerId === game.me?.playerId
  const send = () =>
    change.mutate(
      () =>
        answer(
          api.games[':gameId'].players[':playerId'].pick.$put({
            param: { gameId: game.id, playerId },
            json: { factionId: selected!, colourIds },
          }),
        ),
      { onSuccess: onDone },
    )
  return (
    <Box>
      {onlyOneLeft(game, playerId) && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {own ? h.last : h.lastFor(playerName(game, playerId))}
        </Alert>
      )}
      <Refused change={change} />
      <Typography variant="body2" color="textSecondary" sx={{ mb: 1.5 }}>
        {copy.faction.readAbout}
      </Typography>
      <Box
        component="ul"
        aria-label={own ? h.yours : h.theirs}
        sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 1.5, mb: 2, p: 0, mt: 0, listStyle: 'none' }}
      >
        {hand.map((factionId) => (
          <Box
            component="li"
            key={factionId}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 1,
              p: 2,
              borderRadius: 1,
              border: `2px solid ${selected === factionId ? gold : 'rgba(255,255,255,0.2)'}`,
              bgcolor: selected === factionId ? chosenTile : 'transparent',
            }}
          >
            <FactionIcon factionId={factionId} size={72} />
            <ButtonBase
              aria-label={shortName(name(factionId))}
              aria-pressed={selected === factionId}
              onClick={() => setSelected(factionId)}
              sx={{ minHeight: 48, px: 1, borderRadius: 1, textAlign: 'center' }}
            >
              <Typography variant="h6" component="span" sx={{ fontSize: '0.95rem', lineHeight: 1.2 }}>
                {shortName(name(factionId))}
              </Typography>
            </ButtonBase>
          </Box>
        ))}
      </Box>
      <ColourChoice game={game} own={own} colourIds={colourIds} onChange={setColourIds} />
      <Button variant="contained" disabled={!selected || change.isPending} onClick={send}>
        {selected ? h.chooseFaction(inSentence(name(selected))) : h.choose}
      </Button>
    </Box>
  )
}

export function OtherHands({ game, everyone }: { game: Game; everyone?: boolean }) {
  const others = game.players.filter((p) => (everyone || p.id !== game.me?.playerId) && p.set)
  const title = everyone ? h.all : h.others
  if (others.length === 0) return null
  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="overline" color="primary" component="h4">
        {title}
      </Typography>
      <List dense disablePadding aria-label={title}>
        {others.map((player) => (
          <ListItem key={player.id} aria-label={player.name} disableGutters divider sx={{ gap: 1.5 }}>
            <Typography sx={{ width: 80, fontWeight: 700 }}>{player.name}</Typography>
            <Stack direction="row" spacing={1}>
              {player.set!.map((factionId) => (
                <FactionIcon key={factionId} factionId={factionId} size={32} />
              ))}
            </Stack>
          </ListItem>
        ))}
      </List>
    </Box>
  )
}

export function Picking({ game, change }: { game: Game; change: Change }) {
  const [editing, setEditing] = useState(false)
  const mine = game.me!
  const name = useFactionName()
  const chosen = mine.pick && !editing
  return (
    <Box>
      {chosen ? (
        <>
          <P>{h.chosen(inSentence(name(mine.pick!)))}</P>
          <Button variant="outlined" size="small" onClick={() => setEditing(true)}>
            {h.change}
          </Button>
        </>
      ) : (
        <>
          <P>{h.what}</P>
          <P>{game.setsVisible ? h.visible : h.hidden}</P>
          <HandEditor
            game={game}
            playerId={mine.playerId}
            hand={mine.set}
            change={change}
            initial={mine.pick}
            initialColours={mine.colourRanking}
            onDone={() => setEditing(false)}
          />
        </>
      )}
      <OtherHands game={game} />
    </Box>
  )
}
