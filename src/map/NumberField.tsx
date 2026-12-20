import { TextField } from '@mui/material'
import { useCallback, useEffect, useRef, useState } from 'react'

const within = (text: string, least: number, most: number, places: number) => Math.min(most, Math.max(least, Number((Number(text) || 0).toFixed(places))))

export function NumberField({ label, help, value, blank, least = 0, most, places = 0, onCommit }: { label: string; help?: string; value: number | null; blank: number | null; least?: number; most: number; places?: number; onCommit: (next: number | null) => void }) {
  const [text, setText] = useState(value === null ? '' : String(value))
  const [seen, setSeen] = useState(value)
  if (seen !== value) {
    setSeen(value)
    setText(value === null ? '' : String(value))
  }
  const latest = useRef({ text, value, onCommit })
  useEffect(() => {
    latest.current = { text, value, onCommit }
  })
  const commit = useCallback(() => {
    const now = latest.current
    const next = now.text.trim() === '' ? blank : within(now.text, least, most, places)
    if (next !== now.value) now.onCommit(next)
    return next
  }, [blank, least, most, places])
  useEffect(() => () => void commit(), [commit])
  const finish = () => {
    const next = commit()
    setText(next === null ? '' : String(next))
  }
  return (
    <TextField
      size="small"
      type="number"
      label={label}
      helperText={help}
      value={text}
      onChange={(event) => setText(event.target.value)}
      onBlur={finish}
      onKeyDown={(event) => event.key === 'Enter' && finish()}
      slotProps={{ htmlInput: { min: least, max: most, step: places ? 0.5 : 1 } }}
    />
  )
}
