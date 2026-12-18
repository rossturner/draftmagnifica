import { Box, ToggleButton, ToggleButtonGroup } from '@mui/material'
import { DatePicker } from '@mui/x-date-pickers/DatePicker'
import dayjs from 'dayjs'
import { copy } from '../copy.ts'
import type { FormValues } from '../pages/gameForm.ts'

const f = copy.form

type DateValues = Pick<FormValues, 'dateKind' | 'day' | 'month'>

export function PlannedDate({
  values,
  set,
  error,
}: {
  values: DateValues
  set: (changes: Partial<DateValues>) => void
  error?: string
}) {
  const textField = { error: !!error, helperText: error }
  return (
    <Box sx={{ mb: 2 }}>
      <ToggleButtonGroup
        exclusive
        size="small"
        aria-label={f.date}
        value={values.dateKind}
        onChange={(_, kind) => kind && set({ dateKind: kind })}
        sx={{ mb: values.dateKind === 'none' ? 0 : 2, display: 'flex' }}
      >
        <ToggleButton value="none">{f.noDate}</ToggleButton>
        <ToggleButton value="month">{f.monthOnly}</ToggleButton>
        <ToggleButton value="day">{f.exactDay}</ToggleButton>
      </ToggleButtonGroup>
      {values.dateKind === 'day' && (
        <DatePicker
          label={f.date}
          value={values.day ? dayjs(values.day) : null}
          onChange={(day) => set({ day: day?.isValid() ? day.format('YYYY-MM-DD') : '' })}
          slotProps={{ textField }}
        />
      )}
      {values.dateKind === 'month' && (
        <DatePicker
          label={f.month}
          views={['year', 'month']}
          openTo="month"
          format="MMMM YYYY"
          value={values.month ? dayjs(`${values.month}-01`) : null}
          onChange={(month) => set({ month: month?.isValid() ? month.format('YYYY-MM') : '' })}
          slotProps={{ textField }}
        />
      )}
    </Box>
  )
}
