import { Box, Card, Chip, Stack, Typography } from '@mui/material'
import { boardBySlug } from '../../worker/map/boards.ts'
import { TabbedPage } from '../components/TabbedPage.tsx'
import { copy } from '../copy.ts'
import { factionIcon } from '../factions/links.ts'
import { shortName, useFactionName } from '../factions/names.ts'
import type { DrawnMap } from '../game/gameMap.ts'
import { BoardThumb } from '../map/BoardThumb.tsx'
import { BoardView } from '../map/BoardView.tsx'
import { SystemTile } from '../map/SystemTile.tsx'
import { sliceLetter } from '../milty/miltyModel.ts'
import { SlicePicture } from '../milty/SlicePicture.tsx'
import { ObjectivesPanel } from '../play/ObjectivesPanel.tsx'
import { Panel } from '../play/Panel.tsx'
import { Totals } from '../play/PointsTab.tsx'
import { icons, tabs } from '../play/tabs.ts'
import { useRecord } from '../play/useRecord.ts'
import { Wide } from '../screen/Wide.tsx'
import { chosenTile, cinzel, navy } from '../theme.ts'
import { assigned, building, chosen, finished, game, hand, layouts, offered, open, ranked, screen, slices } from './example.ts'
import { Picture, Scaled, WhenNear } from './Picture.tsx'

const h = copy.home
const option = (on: boolean) => ({ flex: '1 1 0', minWidth: 0, borderRadius: 1, border: 2, borderColor: on ? 'primary.main' : 'rgba(255,255,255,0.18)', bgcolor: on ? chosenTile : 'transparent' })

const FactionImage = ({ factionId, size }: { factionId: string; size: number }) => <img src={factionIcon(factionId)} alt="" width={size} height={size} style={{ objectFit: 'contain' }} />

function Board({ drawn, open }: { drawn: DrawnMap; open?: readonly string[] }) {
  return (
    <Scaled width={1100} height={1100}>
      <Box sx={{ height: '100%', '&& > div': { bgcolor: 'transparent' } }}>
        <BoardView named map={drawn.map} expansions={drawn.saved.expansions} seats={drawn.seats} open={open} controls="none" />
      </Box>
    </Scaled>
  )
}

export function FinishedMap() {
  return (
    <Picture label={h.pictures.finished} sx={{ aspectRatio: '1' }}>
      <Board drawn={finished} />
    </Picture>
  )
}

export function RankedFactions() {
  const name = useFactionName()
  return (
    <Picture label={h.pictures.ranked} sx={{ mt: 'auto' }}>
      {ranked.map((factionId, i) => (
        <Box key={factionId} sx={{ display: 'flex', alignItems: 'center', gap: 1.75, py: 1, borderTop: 1, borderColor: 'divider' }}>
          <Typography sx={{ width: 18, fontFamily: cinzel, fontWeight: 700, color: 'primary.main' }}>{i + 1}</Typography>
          <FactionImage factionId={factionId} size={38} />
          <Typography sx={{ flexGrow: 1 }}>{shortName(name(factionId))}</Typography>
          {factionId === assigned && <Chip size="small" color="primary" label={h.assigned} />}
        </Box>
      ))}
    </Picture>
  )
}

export function OfferedFactions() {
  const name = useFactionName()
  return (
    <Picture label={h.pictures.offered} sx={{ my: 'auto' }}>
      <Box sx={{ display: 'flex', gap: 1.25 }}>
        {offered.map((factionId) => (
          <Stack key={factionId} spacing={1.5} sx={{ ...option(factionId === chosen), alignItems: 'center', py: 2.5, px: 0.75, textAlign: 'center' }}>
            <FactionImage factionId={factionId} size={72} />
            <Typography variant="h6" component="p" sx={{ fontSize: { xs: '0.8rem', md: '1rem' }, lineHeight: 1.25 }}>{shortName(name(factionId))}</Typography>
          </Stack>
        ))}
      </Box>
    </Picture>
  )
}

export function BuildingMap() {
  return (
    <Picture label={h.pictures.building} sx={{ aspectRatio: '1' }}>
      <WhenNear><Board drawn={building} open={open} /></WhenNear>
    </Picture>
  )
}

export function SystemHand() {
  return (
    <Card sx={{ p: 2 }}>
      <Typography sx={{ fontWeight: 600, mb: 1.5 }}>{h.place}</Typography>
      <Picture label={h.pictures.hand}>
        <WhenNear sx={{ display: 'flex', gap: 1.25, minHeight: 80 }}>
          {hand.map((id, i) => <Box key={id} sx={{ ...option(i === 0), p: 1 }}><SystemTile id={id} named /></Box>)}
        </WhenNear>
      </Picture>
    </Card>
  )
}

export function Slices() {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' }, gap: { xs: 1.5, md: 2.25 } }}>
      {slices.map(({ tiles, chosenBy }, i) => (
        <Card key={tiles[0]} sx={{ p: { xs: 1.5, md: 2.25 }, ...(chosenBy ? {} : { borderColor: 'primary.main' }) }}>
          <Typography variant="h6" component="h3" sx={{ mb: 1.5, fontSize: { xs: '1rem', md: '1.2rem' } }}>{copy.milty.slice(sliceLetter(i))}</Typography>
          <Picture label={h.pictures.slice}>
            <WhenNear sx={{ aspectRatio: '600 / 624', display: 'flex', justifyContent: 'center' }}><SlicePicture tiles={tiles} style="milty" width={340} /></WhenNear>
          </Picture>
          <Typography variant="body2" color="textSecondary" sx={{ mt: 1.5 }}>{chosenBy ? h.chosenBy(chosenBy) : h.notChosen}</Typography>
        </Card>
      ))}
    </Box>
  )
}

function PhonePage() {
  const recorder = useRecord(game)
  return (
    <Box sx={{ p: 2, height: '100%', bgcolor: navy }}>
      <TabbedPage title={game.title} label={copy.play.tabsLabel} tabs={tabs} labels={copy.play.tabs} icons={icons} tab="points" onTab={() => {}} details={() => null}>
        <Stack spacing={3}>
          <Totals game={game} recorder={recorder} />
          <Panel title={copy.play.objectives.title}><ObjectivesPanel game={game} recorder={recorder} /></Panel>
        </Stack>
      </TabbedPage>
    </Box>
  )
}

const device = { bgcolor: '#05070C', border: '1px solid #4A5470' }

export function Screens() {
  return (
    <Box sx={{ position: 'relative', pr: { md: '19.5%' }, pb: { md: 3.5 }, display: { xs: 'flex', md: 'block' }, flexDirection: 'column', alignItems: 'center', gap: 3 }}>
      <Picture label={h.pictures.screen} sx={{ ...device, width: '100%', borderRadius: 1.5, p: { xs: 0.75, md: 1.5 } }}>
        <WhenNear sx={{ aspectRatio: '16 / 9' }}><Scaled width={1600} height={900}><Wide screen={screen} width={1600} height={900} /></Scaled></WhenNear>
      </Picture>
      <Picture label={h.pictures.phone} sx={{ ...device, borderRadius: '28px', p: '7px', boxShadow: '0 18px 40px rgba(0,0,0,.6)', width: { xs: '62%', md: '20.5%' }, maxWidth: 280, position: { md: 'absolute' }, right: 0, bottom: 0 }}>
        <WhenNear sx={{ aspectRatio: '390 / 800', borderRadius: '21px', overflow: 'hidden' }}><Scaled width={390} height={800}><PhonePage /></Scaled></WhenNear>
      </Picture>
    </Box>
  )
}

export function Layouts() {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))', md: 'repeat(6, minmax(0, 1fr))' }, gap: 1.75 }}>
      {layouts.map((slug) => {
        const { spaces, seats } = boardBySlug.get(slug)!
        return (
          <Card key={slug} sx={{ bgcolor: '#070910', textAlign: 'center' }}>
            <BoardThumb spaces={spaces} />
            <Typography variant="body2" color="textSecondary" sx={{ pb: 1.5 }}>{h.players(seats)}</Typography>
          </Card>
        )
      })}
    </Box>
  )
}
