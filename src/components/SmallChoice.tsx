import { FormControl, FormControlLabel, FormLabel, Radio, RadioGroup, Typography } from '@mui/material'
import { useId } from 'react'

export function SmallChoice<T extends string>({ label, value, onChange, choices }: { label: string; value: T; onChange: (value: T) => void; choices: { value: T; title: string; text: string }[] }) {
  const id = useId()
  return (
    <FormControl>
      <FormLabel id={id} sx={{ typography: 'body2', fontWeight: 700, mb: 0.5 }}>{label}</FormLabel>
      <RadioGroup aria-labelledby={id} value={value} onChange={(event) => onChange(event.target.value as T)} sx={{ gap: 1 }}>
        {choices.map((choice) => (
          <FormControlLabel
            key={choice.value}
            value={choice.value}
            control={<Radio size="small" sx={{ p: 0.5, mr: 0.5 }} slotProps={{ input: { 'aria-labelledby': `${id}-${choice.value}`, 'aria-describedby': `${id}-${choice.value}-text` } }} />}
            label={
              <>
                <Typography id={`${id}-${choice.value}`} variant="body2" sx={{ pt: 0.5, fontWeight: 600 }}>{choice.title}</Typography>
                <Typography id={`${id}-${choice.value}-text`} variant="body2" color="text.secondary">{choice.text}</Typography>
              </>
            }
            sx={{ alignItems: 'flex-start', ml: -0.5, mr: 0 }}
          />
        ))}
      </RadioGroup>
    </FormControl>
  )
}
