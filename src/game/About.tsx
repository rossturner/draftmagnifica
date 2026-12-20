import { Accordion, AccordionDetails, AccordionSummary, Box, Typography } from '@mui/material'
import { choosesCardsEach } from '../../worker/play/state.ts'
import { copy } from '../copy.ts'
import { useCatalogue } from '../queries.ts'
import type { Game } from './model.ts'

const a = copy.game.about
const f = copy.form

export function About({ game }: { game: Game }) {
  const { data: catalogue } = useCatalogue()
  const expansions = game.expansionIds.map((id) => catalogue?.expansions.find((e) => e.id === id)?.name ?? id)
  const rows: [string, string[]][] = [
    [a.players, [String(game.players.length)]],
    [a.expansions, expansions.length ? expansions : [a.baseOnly]],
    [a.factions, game.method === 'dealt_sets' ? [a.selection(game.setSize ?? 0), ...(game.setsVisible ? [] : [a.offersHidden])] : [game.method === 'assigned' ? f.assigned : f.cards.factions.ban_rank.title]],
    [a.systems, [a.systemsBy[game.systemMode]]],
    [a.seats, [game.seatMode === 'random' ? f.seatsRandom : f.seatsManual]],
    [a.speaker, [{ draft: f.speakerDraft, random: f.speakerRandom, organiser: f.speakerOrganiser, table: f.speakerTable }[game.speakerMode]]],
    [f.victoryPoints, [String(game.victoryPoints)]],
    ...(choosesCardsEach(game.players.length) ? [[f.cardsEach, [game.cardsEach === 1 ? f.oneEach : f.twoEach]] as [string, string[]]] : []),
    [a.colours, [{ faction: f.cards.colours.faction.title, players: f.cards.colours.players.title, random: f.coloursRandom }[game.colourMode]]],
  ]
  return (
    <Accordion variant="outlined" disableGutters slotProps={{ heading: { component: 'h2' }, region: { 'aria-label': a.title, 'aria-labelledby': undefined } }} sx={{ borderRadius: 1, '&::before': { display: 'none' } }}>
      <AccordionSummary expandIcon={<span aria-hidden>{copy.symbols.expand}</span>} aria-controls="about-game" id="about-game-header">
        <Typography variant="h6" component="span">
          {a.title}
        </Typography>
      </AccordionSummary>
      <AccordionDetails id="about-game">
        <Box component="dl" sx={{ m: 0 }}>
          {rows.map(([label, values]) => (
            <Box key={label} sx={{ py: 1, borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
              <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>{label}</Typography>
              {values.map((value) => <Typography key={value} component="dd" variant="body2" sx={{ m: 0 }}>{value}</Typography>)}
            </Box>
          ))}
        </Box>
      </AccordionDetails>
    </Accordion>
  )
}
