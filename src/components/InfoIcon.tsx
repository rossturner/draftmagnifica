import { Box } from '@mui/material'
import type { KeyboardEvent, MouseEvent } from 'react'

export function InfoIcon({ label, src, size, onOpen }: { label: string; src: string; size: number; onOpen: (anchor: HTMLElement) => void }) {
  const show = (event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>) => {
    event.stopPropagation()
    event.preventDefault()
    onOpen(event.currentTarget)
  }
  return (
    <Box
      component="span"
      role="button"
      tabIndex={0}
      aria-label={label}
      title={label}
      onClick={show}
      onMouseDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') show(event)
      }}
      sx={{ display: 'inline-flex', flexShrink: 0, cursor: 'pointer', borderRadius: '50%', '&:focus-visible': { outline: 2, outlineColor: 'primary.main' } }}
    >
      <img src={src} alt="" width={size} height={size} style={{ objectFit: 'contain' }} />
    </Box>
  )
}
