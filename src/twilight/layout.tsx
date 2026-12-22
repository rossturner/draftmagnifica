import { Box, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { paper } from '../theme.ts'

export function SideBySide({ children }: { children: ReactNode }) {
  return <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '230px minmax(0, 1fr)' }, alignItems: 'start', gap: 2 }}>{children}</Box>
}

export type Kept = { card: string; automatic: boolean }

export function Side({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box component="aside" aria-label={label} sx={{ alignSelf: 'flex-start', border: 1, borderColor: 'rgba(226,180,90,0.4)', borderRadius: 1, bgcolor: '#0F1524', p: 1.75, position: { md: 'sticky' }, top: { md: 16 } }}>
      <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700, mb: 1 }}>
        {label}
      </Typography>
      {children}
    </Box>
  )
}

export function StickyBar({ children }: { children: ReactNode }) {
  return <Box sx={{ position: 'sticky', bottom: 0, zIndex: 2, mt: 1.75, py: 1.5, bgcolor: paper, borderTop: 1, borderColor: 'divider', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 16px' }}>{children}</Box>
}

export function Dot({ colour }: { colour: string }) {
  return <Box aria-hidden component="span" sx={{ width: 11, height: 11, flexShrink: 0, borderRadius: '50%', bgcolor: colour }} />
}

export function CardGroup({ title, note, noteColour, children }: { title: string; note: string; noteColour: 'primary' | 'error' | 'textSecondary'; children: ReactNode }) {
  return (
    <Box component="section" aria-label={title}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '2px 12px', mb: 1 }}>
        <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700 }}>
          {title}
        </Typography>
        <Typography variant="body2" color={noteColour}>
          {note}
        </Typography>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(290px, 100%), 1fr))', gap: 1.25 }}>{children}</Box>
    </Box>
  )
}
