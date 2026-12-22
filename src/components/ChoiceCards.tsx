import { Box, Chip, Radio, RadioGroup, Typography } from '@mui/material'
import { type ReactElement, type ReactNode, useId } from 'react'
import { copy } from '../copy.ts'
import { chosenArt, chosenCard } from '../theme.ts'
import { type ArtName, ChoiceArt } from './ChoiceArt.tsx'

export interface Choice<T extends string> {
  value: T
  title: string
  text: ReactNode
  art: ArtName | ReactElement
  labels?: readonly string[]
  comingLater?: boolean
  disabled?: boolean
  settings?: ReactNode
}

export function ChoiceCards<T extends string>({
  label,
  value,
  onChange,
  choices,
  fourAcross = false,
}: {
  label: string
  value: T
  onChange: (value: T) => void
  choices: Choice<T>[]
  fourAcross?: boolean
}) {
  const id = useId()
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value as T)}
      sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: fourAcross ? { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' } : { xs: '1fr', sm: 'repeat(auto-fill, minmax(240px, 1fr))' } }}
    >
      {choices.map((choice) => {
        const selected = choice.value === value
        const later = !!choice.comingLater
        const dim = later || !!choice.disabled
        const titleId = `${id}-${choice.value}`
        const textId = `${titleId}-text`
        const laterId = `${titleId}-later`
        const labelIds = (choice.labels ?? []).map((_, index) => `${titleId}-label-${index}`)
        const describedBy = [textId, ...labelIds, ...(later ? [laterId] : [])].join(' ')
        const compact = { xs: later ? 'none' : 'block', sm: 'block' }
        return (
          <Box
            key={choice.value}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              border: 1,
              borderColor: selected ? 'primary.main' : 'divider',
              boxShadow: selected ? (theme) => `inset 0 0 0 1px ${theme.palette.primary.main}` : 'none',
              borderRadius: 1,
              bgcolor: selected ? chosenCard : 'background.paper',
              overflow: 'hidden',
            }}
          >
            <Box component="label" sx={{ display: 'flex', flexDirection: 'column', flexGrow: 1, cursor: dim ? 'default' : 'pointer' }}>
              <Box
                aria-hidden="true"
                sx={{
                  height: typeof choice.art === 'string' ? 96 : 'auto',
                  display: { xs: dim ? 'none' : 'grid', sm: 'grid' },
                  placeItems: 'center',
                  borderBottom: 1,
                  borderColor: 'divider',
                  bgcolor: selected ? chosenArt : 'rgba(255,255,255,0.025)',
                  opacity: dim ? 0.35 : selected ? 1 : 0.7,
                }}
              >
                {typeof choice.art === 'string' ? <ChoiceArt name={choice.art} /> : choice.art}
              </Box>
              <Box sx={{ p: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, opacity: dim ? 0.5 : 1 }}>
                  <Radio value={choice.value} disabled={dim} size="small" sx={{ p: 0.5, ml: -0.5 }} slotProps={{ input: { 'aria-labelledby': titleId, 'aria-describedby': describedBy } }} />
                  <Typography id={titleId} sx={{ fontWeight: 700, lineHeight: 1.3 }}>
                    {choice.title}
                  </Typography>
                </Box>
                <Typography id={textId} component="div" variant="body2" color="textSecondary" sx={{ mt: 1, opacity: dim ? 0.5 : 1, display: compact }}>
                  {choice.text}
                </Typography>
                {(later || choice.labels) && (
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1.5 }}>
                    {choice.labels?.map((text, index) => (
                      <Chip key={text} id={labelIds[index]} size="small" variant="outlined" label={text} sx={{ opacity: dim ? 0.5 : 1, display: { xs: dim ? 'none' : 'inline-flex', sm: 'inline-flex' } }} />
                    ))}
                    {later && <Chip id={laterId} size="small" color="primary" variant="outlined" label={copy.form.comingLater} />}
                  </Box>
                )}
              </Box>
            </Box>
            {selected && choice.settings && <Box sx={{ px: 2, pb: 2 }}>{choice.settings}</Box>}
          </Box>
        )
      })}
    </RadioGroup>
  )
}
