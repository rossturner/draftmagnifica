import { Avatar, Box, Card, CardContent, Typography, useMediaQuery, useTheme } from '@mui/material'
import { copy } from '../copy.ts'
import { FactionIcon } from '../factions/FactionIcon.tsx'
import { shortName, useColourName, useFactionName } from '../factions/names.ts'
import { colourRing, gold, navy, outline } from '../theme.ts'
import { capPercent, RADIUS, SEAT_MAX, spacingPercent } from './seats.ts'
import { assigning, drafting, type Game, type GamePlayer, seatLabel } from './model.ts'

const t = copy.game.table

function Seat({ game, player, angle, width, crowded, radiusY }: { game: Game; player: GamePlayer; angle: number; width: string; crowded: boolean; radiusY: number }) {
  const factionName = useFactionName()
  const colourName = useColourName()
  const factionId = player.result?.factionId
  const colourId = player.result?.colourId
  const you = player.id === game.me?.playerId
  const speaker = game.speakerPlayerId === player.id
  const done = player.submitted || !!factionId
  const label = seatLabel(game, player, {
    faction: factionId ? factionName(factionId) : null,
    colour: colourId ? colourName(colourId) : null,
  })
  return (
    <Box
      component="li"
      aria-label={label}
      style={{
        left: `${(50 + RADIUS * Math.sin(angle)).toFixed(3)}%`,
        top: `${(50 - radiusY * Math.cos(angle)).toFixed(3)}%`,
      }}
      sx={{
        position: 'absolute',
        transform: 'translate(-50%, -50%)',
        width,
        textAlign: 'center',
        overflowWrap: 'anywhere',
        listStyle: 'none',
      }}
    >
      {factionId ? (
        <Box sx={{ display: 'inline-flex', p: '3px', borderRadius: '50%', bgcolor: navy, ...colourRing(colourId) }}>
          <FactionIcon factionId={factionId} size={36} />
        </Box>
      ) : (
        <Avatar
          aria-hidden
          sx={{
            mx: 'auto',
            width: 44,
            height: 44,
            fontWeight: 700,
            fontSize: '1rem',
            bgcolor: drafting(game) && done ? gold : 'transparent',
            color: drafting(game) && done ? navy : 'text.primary',
            border: '1px solid rgba(255,255,255,0.35)',
          }}
        >
          {drafting(game) && done ? copy.symbols.tick : player.seat}
        </Avatar>
      )}
      <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.2, mt: 0.5, fontSize: '0.8rem' }}>
        {player.name}
        {you ? t.you : ''}
      </Typography>
      {factionId && (
        <Typography variant="caption" sx={{ display: { xs: crowded ? 'none' : 'block', sm: 'block' }, lineHeight: 1.2 }}>
          {shortName(factionName(factionId))}
        </Typography>
      )}
      {speaker && (
        <Typography variant="caption" color="primary" sx={{ display: 'block', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
          {t.speakerLabel}
        </Typography>
      )}
    </Box>
  )
}

export function SeatingRing({ game }: { game: Game }) {
  const seated = game.players.filter((p) => p.seat !== null).sort((a, b) => a.seat! - b.seat!)
  const narrow = useMediaQuery(useTheme().breakpoints.down('sm'))
  const crowded = seated.length > 6
  const stretch = crowded && narrow ? 1.3 : 1
  const width = `min(${SEAT_MAX}px, ${capPercent}%, ${spacingPercent(seated.length).toFixed(1)}%)`
  return (
    <Box sx={{ position: 'relative', width: 'min(440px, 100%)', aspectRatio: `1 / ${stretch}`, mx: 'auto', mt: 1, mb: 3 }}>
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: '19%',
          borderRadius: '50%',
          border: `1px solid ${outline}`,
          background: 'radial-gradient(circle, rgba(226,180,90,0.10), transparent 70%)',
        }}
      />
      <Box component="ul" aria-label={t.seats} sx={{ m: 0, p: 0 }}>
        {seated.map((player, index) => (
          <Seat key={player.id} game={game} player={player} angle={(2 * Math.PI * index) / seated.length} width={width} crowded={crowded} radiusY={stretch > 1 ? 36 : RADIUS} />
        ))}
      </Box>
    </Box>
  )
}

export function TableCard({ game }: { game: Game }) {
  const seated = game.players.some((p) => p.seat !== null)
  const done = game.players.filter((p) => p.submitted).length
  const assigned = assigning(game)
  return (
    <Card>
      <CardContent>
        <Typography variant="h5" component="h2" gutterBottom>
          {t.title}
        </Typography>
        {seated ? (
          <>
            <Typography color="text.secondary" sx={{ mb: 1.5 }}>
              {t.clockwise}
            </Typography>
            <SeatingRing game={game} />
            {drafting(game) && (
              <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
                {!assigned && <span>{t.tick} </span>}
                <span>{(assigned ? t.progressAssigned : t.progress)(done, game.players.length)}</span>
              </Typography>
            )}
          </>
        ) : (
          <Typography color="text.secondary">{t.randomLater}</Typography>
        )}
      </CardContent>
    </Card>
  )
}
