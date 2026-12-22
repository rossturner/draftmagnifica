import { Box, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { homeSystemWithPlanetsOf } from '../../worker/map/build.ts'
import { type Tile, tiles } from '../../worker/map/tiles.ts'
import { objectiveById } from '../../worker/play/cards.ts'
import { cardById, KELERES, kingById, referenceById } from '../../worker/twilight/cards.ts'
import { extrasFor, piecesFor, removedCards } from '../../worker/twilight/components.ts'
import { InfoText } from '../components/InfoText.tsx'
import { copy, joined } from '../copy.ts'
import { FactionIcon } from '../factions/FactionIcon.tsx'
import { shortName, useColourName, useFactionName } from '../factions/names.ts'
import { bySeat, type Game, type GamePlayer } from '../game/model.ts'
import { PlayerSentence } from '../game/PlayerName.tsx'
import { systemName } from '../map/labels.ts'
import { SystemInfo } from '../map/SystemInfo.tsx'
import { StartGame } from '../play/StartGame.tsx'
import { blackEdge, gold, playerColours } from '../theme.ts'
import { CardInfo } from './CardInfo.tsx'
import { CardIcon } from './CardParts.tsx'
import { KingIcon } from './KingIcon.tsx'
import { byType, unitsText } from './twilightModel.ts'

const d = copy.twilight.day
const kinds = copy.twilight.cards.kind

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <Box component="li" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 0.75, borderTop: 1, borderColor: 'divider' }}>
      <Box component="span" sx={{ width: 32, height: 32, flexShrink: 0, display: 'grid', placeItems: 'center' }}>
        {icon}
      </Box>
      <Box component="span" sx={{ minWidth: 0 }}>
        <Typography component="span" variant="body2" color="textSecondary" sx={{ display: 'block' }}>
          {label}
        </Typography>
        <Typography component="span" sx={{ display: 'block', fontWeight: 600, lineHeight: 1.35 }}>
          {children}
        </Typography>
      </Box>
    </Box>
  )
}

function HomeInfo({ tile, text }: { tile: Tile; text: string }) {
  const partners = (worm: string) => tiles.filter((other) => other.faction === tile.faction && other.id !== tile.id && other.worm.includes(worm))
  return (
    <InfoText text={text} title={systemName(tile).name} label={d.aboutHome(text)} width={340}>
      <SystemInfo named lines={false} tile={tile} partners={partners} expansions={[]} />
    </InfoText>
  )
}

function Pile({ game, player, pieces }: { game: Game; player: GamePlayer; pieces: string }) {
  const factionName = useFactionName()
  const colourName = useColourName()
  const { kingId, colourId, homeId } = player.result!
  const assigned = game.twilight!.revealed?.[player.id]
  const king = kingById.get(kingId ?? '')
  const home = homeId ? homeSystemWithPlanetsOf(homeId) : undefined
  const mine = player.id === game.me?.playerId
  const drawn = assigned?.home === KELERES
  const chosen = game.twilight!.starting?.[player.id] ?? []
  const units = referenceById.get(assigned?.units ?? '')?.startingUnits
  return (
    <Box component="section" aria-label={player.name} sx={{ border: 1, borderColor: mine ? gold : 'divider', borderRadius: 1, px: 1.75, pt: 1.75, pb: 1 }}>
      <Typography variant="h6" component="h3" sx={{ fontSize: 17, fontWeight: 700 }}>
        {player.name}
        {mine ? copy.game.table.you : ''}
      </Typography>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
        {d.seat(player.seat!, game.speakerPlayerId === player.id)}
      </Typography>
      <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {kingId && (
          <Row icon={<KingIcon kingId={kingId} size={30} expansionIds={game.expansionIds} />} label={d.sheet}>
            {king?.name}
          </Row>
        )}
        <Row icon={<Box aria-hidden component="span" sx={{ width: 14, height: 14, borderRadius: '50%', bgcolor: playerColours[colourId ?? ''] ?? playerColours.grey, boxShadow: colourId === 'black' ? `0 0 0 1.5px ${blackEdge}` : 'none' }} />} label={d.pieces}>
          {pieces === colourId ? d.piecesText(colourName(pieces)) : d.piecesInstead(colourName(pieces), colourName(colourId ?? '').toLowerCase())}
        </Row>
        {homeId && home && (
          <>
            <Row icon={<FactionIcon factionId={homeId} size={30} />} label={drawn ? d.homeDrawn(home.id) : d.home(home.id)}>
              <HomeInfo tile={home} text={shortName(factionName(homeId))} />
            </Row>
            <Row icon={<FactionIcon factionId={homeId} size={30} />} label={home.planets.length > 1 ? d.planets : d.planet}>
              <HomeInfo tile={home} text={home.planets.map((planet) => planet.name).join(', ')} />
            </Row>
          </>
        )}
        {units && (
          <Row icon={null} label={d.units}>
            {unitsText(units)}
          </Row>
        )}
        {byType(chosen).map((id) => {
          const card = cardById.get(id)
          return (
            <Row key={id} icon={card?.origin ? <CardIcon card={card.origin} size={30} /> : kingId ? <KingIcon kingId={kingId} size={26} expansionIds={game.expansionIds} /> : null} label={kinds[card?.type ?? ''] ?? ''}>
              <CardInfo card={id} expansionIds={game.expansionIds} />
            </Row>
          )
        })}
      </Box>
    </Box>
  )
}

function List({ items }: { items: ReactNode[] }) {
  return (
    <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </Box>
  )
}

function Table({ game }: { game: Game }) {
  const { objectives, starting } = game.twilight!
  const pok = game.expansionIds.includes('pok')
  const homes = game.players.flatMap((p) => (p.result?.homeId ? [p.result.homeId] : []))
  const extras = [...new Set(extrasFor(homes, Object.values(starting ?? {}).flat()))]
  const names = objectives.map((id) => objectiveById.get(id)?.name ?? id)
  const removed = removedCards(game.expansionIds).map((card) => card.name)
  return (
    <Box>
      <Typography variant="h6" component="h3" gutterBottom>
        {d.table}
      </Typography>
      <List
        items={[
          d.objectives(joined(names)),
          d.strategy,
          d.decks,
          d.tokens,
          d.technologies,
          game.speakerPlayerId && <PlayerSentence say={d.speaker} game={game} playerId={game.speakerPlayerId} />,
          d.cardDecks,
          d.secrets(pok),
          pok ? d.relics : d.removed(joined(removed)),
          !pok && d.mechs,
        ].filter(Boolean)}
      />
      {extras.length > 0 && (
        <>
          <Typography variant="h6" component="h3" sx={{ mt: 2.5 }} gutterBottom>
            {d.extras}
          </Typography>
          <List items={extras.map((extra) => d.extra[extra])} />
        </>
      )}
    </Box>
  )
}

export function Components({ game }: { game: Game }) {
  const seated = bySeat(game.players).filter((p) => p.result)
  const ordered = [...seated.filter((p) => p.id === game.me?.playerId), ...seated.filter((p) => p.id !== game.me?.playerId)]
  const pieces = piecesFor(seated.map((p) => ({ id: p.id, colourId: p.result!.colourId ?? '' })), game.expansionIds)
  return (
    <Box>
      <Typography sx={{ mb: 2 }}>{d.intro}</Typography>
      {(game.isOrganiser || !game.build?.turn) && (
        <Box sx={{ mb: 2.5 }}>
          <StartGame game={game} />
        </Box>
      )}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 1.5, mb: 3 }}>
        {ordered.map((player) => (
          <Pile key={player.id} game={game} player={player} pieces={pieces[player.id]!} />
        ))}
      </Box>
      <Table game={game} />
    </Box>
  )
}
