import { Card, CardContent, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { gold } from '../theme.ts'

export function Panel({ title, now, children }: { title: string; now?: boolean; children: ReactNode }) {
  return (
    <Card component="section" aria-label={title} sx={now ? { borderColor: gold } : undefined}>
      <CardContent>
        <Typography variant="h5" component="h2" sx={{ mb: 1.5 }}>{title}</Typography>
        {children}
      </CardContent>
    </Card>
  )
}
