import { Button, Popover } from '@mui/material'
import { type ReactNode, useState } from 'react'
import { infoPopover } from './infoPopover.ts'

export function TextButton({ text, label, onOpen }: { text: string; label: string; onOpen: (anchor: HTMLElement) => void }) {
  return (
    <Button
      variant="text"
      color="inherit"
      onClick={(event) => onOpen(event.currentTarget)}
      aria-label={label}
      sx={{ minHeight: 40, p: 0, justifyContent: 'flex-start', textAlign: 'left', fontWeight: 600, textDecoration: 'underline', textDecorationColor: 'rgba(226,180,90,0.6)', textUnderlineOffset: 4 }}
    >
      {text}
    </Button>
  )
}

export function InfoText({ text, title, label, width, children }: { text: string; title: string; label: string; width: number; children: ReactNode }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <>
      <TextButton text={text} label={label} onOpen={setAnchor} />
      <Popover open={!!anchor} anchorEl={anchor} onClose={() => setAnchor(null)} {...infoPopover(title, width)}>
        {children}
      </Popover>
    </>
  )
}
