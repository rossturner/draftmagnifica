import { Accordion, AccordionDetails, AccordionSummary, Avatar, Box, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { copy } from '../copy.ts'
import { gold, navy, outline } from '../theme.ts'
import { useCardName } from '../twilight/useCardName.ts'
import { type Game, type StepKey, stepsOf } from './model.ts'

export function Steps({ game, render }: { game: Game; render: (key: StepKey, state: 'now' | 'done') => ReactNode }) {
  const cardName = useCardName()
  const { steps, at, also } = stepsOf(game, cardName)
  return (
    <Box>
      {steps.map((step, index) => {
        const state = index === also ? 'now' : index < at ? 'done' : index === at ? 'now' : 'later'
        const content = state === 'later' ? null : render(step.key, state)
        const later = state === 'later'
        return (
          <Accordion
            key={`${game.stage}-${at}-${step.key}-${state}`}
            variant="outlined"
            disableGutters
            defaultExpanded={state === 'now'}
            disabled={later || !content}
            slotProps={{ region: { 'aria-label': step.title, 'aria-labelledby': undefined } }}
            sx={{ mb: 1.5, borderColor: state === 'now' ? gold : outline, borderRadius: 1, '&::before': { display: 'none' } }}
          >
            <AccordionSummary expandIcon={content ? <span aria-hidden>{copy.symbols.expand}</span> : null} aria-controls={`step-${step.key}`} id={`step-${step.key}-header`}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, width: '100%' }}>
                <Avatar
                  aria-hidden
                  sx={{
                    width: 30,
                    height: 30,
                    fontSize: '0.9rem',
                    fontWeight: 700,
                    bgcolor: later ? 'transparent' : gold,
                    color: later ? 'text.secondary' : navy,
                    border: later ? '1px solid rgba(255,255,255,0.35)' : 'none',
                  }}
                >
                  {state === 'done' ? copy.symbols.tick : index + 1}
                </Avatar>
                <Typography variant="h6" component="span" sx={{ flexGrow: 1 }}>
                  {step.title}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  {state === 'done' ? step.summary : later ? copy.game.notStarted : (step.now ?? '')}
                </Typography>
              </Box>
            </AccordionSummary>
            <AccordionDetails id={`step-${step.key}`}>{content}</AccordionDetails>
          </Accordion>
        )
      })}
    </Box>
  )
}
