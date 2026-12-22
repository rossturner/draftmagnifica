import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Card,
  CardContent,
  Chip,
  List,
  ListItem,
  Stack,
  Typography,
} from '@mui/material'
import { copy } from '../copy.ts'
import { FactionIcon } from '../factions/FactionIcon.tsx'
import { inSentence, shortName, useColourName, useFactionName } from '../factions/names.ts'
import { gold, ownRow, playerColours } from '../theme.ts'
import { bySeat, type Game, type GamePlayer, inTwilight, myPlayer, ordinal, seatLabel } from './model.ts'
import { PlayerSentence } from './PlayerName.tsx'
import { ResultIcon } from './ResultIcon.tsx'
import { useResultName } from './useResultName.ts'
import { Components } from '../twilight/Components.tsx'
import { StartGame } from '../play/StartGame.tsx'

const d = copy.game.day
const t = copy.game.table

function useNames() {
  const factionName = useFactionName()
  const colourName = useColourName()
  return {
    faction: (id: string | null | undefined) => (id ? factionName(id) : ''),
    colour: (id: string | null | undefined) => (id ? colourName(id) : ''),
  }
}

function SpeakerSentence({ game, me }: { game: Game; me: GamePlayer }) {
  if (game.setup === 'milty') {
    if (!game.speakerPlayerId) return d.speakerUnset
    return game.speakerPlayerId === me.id ? d.speakerYouMilty : <PlayerSentence say={d.speakerIsMilty} game={game} playerId={game.speakerPlayerId} />
  }
  if (game.speakerPlayerId) return game.speakerPlayerId === me.id ? d.speakerYou : <PlayerSentence say={d.speakerIs} game={game} playerId={game.speakerPlayerId} />
  return game.speakerMode === 'table' ? d.speakerTable : d.speakerUnset
}

function Yours({ game, me }: { game: Game; me: GamePlayer }) {
  const names = useNames()
  const result = me.result!
  const faction = names.faction(result.factionId)
  const colour = names.colour(result.colourId)
  return (
    <Card sx={{ borderColor: gold }}>
      <CardContent>
        <Stack direction="row" spacing={2.5} sx={{ alignItems: 'center', mb: 2 }}>
          <FactionIcon factionId={result.factionId!} size={72} />
          <Box>
            <Typography variant="overline" color="primary">
              {d.youArePlaying}
            </Typography>
            <Typography variant="h4" component="p" sx={{ fontSize: { xs: '1.3rem', sm: '1.7rem' }, lineHeight: 1.2 }}>
              {faction}
            </Typography>
          </Box>
        </Stack>
        <Typography sx={{ mb: 1.5 }}>
          {d.playing(inSentence(faction), colour.toLowerCase(), me.seat!)} <SpeakerSentence game={game} me={me} />
        </Typography>
        {game.setup !== 'milty' && game.method === 'ban_rank' && (
          <Typography color="textSecondary">{result.rankReceived ? d.yourChoice(ordinal(result.rankReceived)) : d.fromLeft}</Typography>
        )}
      </CardContent>
    </Card>
  )
}

function Table({ game }: { game: Game }) {
  const names = useNames()
  const resultName = useResultName()
  const seated = bySeat(game.players)
  return (
    <Box>
      <Typography variant="h5" component="h4" gutterBottom>
        {d.table}
      </Typography>
      <List dense disablePadding aria-label={d.table}>
        {seated.map((player) => {
          const { colourId } = player.result!
          const speaker = game.speakerPlayerId === player.id
          const shown = resultName(player.result) ?? ''
          const label = seatLabel(game, player, { faction: shown, colour: names.colour(colourId) })
          return (
            <ListItem
              key={player.id}
              aria-label={label}
              disableGutters
              divider
              sx={{
                gap: 1.5,
                px: 0.5,
                bgcolor: player.id === game.me?.playerId ? ownRow : 'transparent',
              }}
            >
              <Typography variant="caption" color="textSecondary" sx={{ width: 56, flexShrink: 0 }}>
                {d.seat(player.seat!)}
              </Typography>
              <ResultIcon game={game} player={player} size={32} />
              <Box sx={{ flexGrow: 1 }}>
                <Typography sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                  {player.name}
                  {speaker ? `${copy.symbols.separator}${t.speakerLabel}` : ''}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  {shortName(shown)}
                </Typography>
              </Box>
              <Chip
                size="small"
                variant="outlined"
                label={names.colour(colourId)}
                icon={
                  <Box
                    component="span"
                    sx={{
                      width: 12,
                      height: 12,
                      borderRadius: '50%',
                      bgcolor: playerColours[colourId ?? ''],
                      border: '1px solid rgba(255,255,255,0.6)',
                    }}
                  />
                }
                sx={{ pl: 0.75 }}
              />
            </ListItem>
          )
        })}
      </List>
    </Box>
  )
}

function How({ game }: { game: Game }) {
  const names = useNames()
  const hand = game.method === 'dealt_sets'
  const ranked = game.method === 'ban_rank'
  const mode = game.speakerMode
  const speakerHow = mode === 'table' ? d.speakerTable : game.speakerPlayerId ? d.speakerHow[mode] : d.speakerUnset
  const priority = (player: GamePlayer) => player.result!.priorityPosition ?? Number.MAX_SAFE_INTEGER
  const order = [...game.players].sort((a, b) => priority(a) - priority(b))
  return (
    <Accordion
      variant="outlined"
      disableGutters
      slotProps={{
        heading: { component: 'div' },
        region: { 'aria-label': d.how, 'aria-labelledby': undefined },
      }}
      sx={{ borderRadius: 1, '&::before': { display: 'none' } }}
    >
      <AccordionSummary expandIcon={<span aria-hidden>{copy.symbols.expand}</span>} aria-controls="how-assigned" id="how-assigned-header">
        <Typography variant="h6" component="h4">
          {d.how}
        </Typography>
      </AccordionSummary>
      <AccordionDetails id="how-assigned">
        <Typography sx={{ mb: 1.5 }}>{game.method === 'assigned' ? d.assignedBody : hand ? d.selectionBody : d.howBody}</Typography>
        {hand && game.colourMode === 'players' && <Typography sx={{ mb: 1.5 }}>{d.selectionColours}</Typography>}
        <Typography sx={{ mb: 1.5 }}>{speakerHow}</Typography>
        {ranked && (
          <List dense disablePadding aria-label={d.order}>
            {order.map((player, index) => {
              const banned = player.joinedAfterBans
                ? d.joinedLate
                : player.ban?.factionId
                  ? d.banned(inSentence(names.faction(player.ban.factionId)))
                  : d.didNotBan
              const rank = player.result!.rankReceived
              return (
                <ListItem
                  key={player.id}
                  aria-label={`${index + 1}: ${player.name}, ${banned}`}
                  disableGutters
                  divider
                  sx={{ gap: 1.5, alignItems: 'flex-start', flexWrap: 'wrap' }}
                >
                  <Typography sx={{ width: 20, color: 'text.secondary' }}>{index + 1}</Typography>
                  <Box sx={{ width: 110 }}>
                    <Typography sx={{ fontWeight: 700, lineHeight: 1.2 }}>{player.name}</Typography>
                    <Typography
                      variant="caption"
                      color="textSecondary"
                      sx={{
                        '&::first-letter': { textTransform: 'uppercase' },
                        display: 'block',
                      }}
                    >
                      {banned}
                    </Typography>
                    {player.result!.drawPosition && (
                      <Typography variant="caption" color="textSecondary" sx={{ display: 'block' }}>
                        {d.inDraw(ordinal(player.result!.drawPosition))}
                      </Typography>
                    )}
                  </Box>
                  <Box>
                    <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 0.75 }}>
                      {player.ranking?.factionIds.map((factionId, at) => (
                        <Box
                          key={factionId}
                          sx={{
                            display: 'inline-flex',
                            p: '2px',
                            borderRadius: '50%',
                            border: `2px solid ${rank === at + 1 ? gold : 'transparent'}`,
                            opacity: rank === at + 1 ? 1 : 0.55,
                          }}
                        >
                          <FactionIcon factionId={factionId} size={26} />
                        </Box>
                      ))}
                    </Stack>
                    <Typography variant="caption" color="textSecondary">
                      {rank ? d.assigned(ordinal(rank)) : d.choseFromLeft}
                    </Typography>
                  </Box>
                </ListItem>
              )
            })}
          </List>
        )}
      </AccordionDetails>
    </Accordion>
  )
}

export function GameDay({ game }: { game: Game }) {
  const me = myPlayer(game)
  return (
    <Stack spacing={3}>
      {inTwilight(game) ? (
        <Components game={game} />
      ) : (
        <>
          <StartGame game={game} />
          {me?.result?.factionId && <Yours game={game} me={me} />}
          <Table game={game} />
          {game.setup !== 'milty' && <How game={game} />}
        </>
      )}
    </Stack>
  )
}
