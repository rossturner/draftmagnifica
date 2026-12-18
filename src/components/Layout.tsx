import { Box, Container, Link, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { Link as RouterLink } from 'react-router'
import { copy, rulesSummaryUrl } from '../copy.ts'
import { SiteBar } from './SiteBar.tsx'

export function Layout({ children, playingAs, width = 'lg' }: { children: ReactNode; playingAs?: string; width?: 'md' | 'lg' }) {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Container maxWidth="lg" disableGutters>
        <SiteBar playingAs={playingAs} />
      </Container>
      <Container component="main" maxWidth={width} sx={{ flexGrow: 1, pt: 3, pb: 4 }}>
        {children}
      </Container>
      <Container
        component="footer"
        maxWidth="lg"
        sx={{ py: 2, borderTop: 1, borderColor: 'divider', display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}
      >
        <Typography variant="caption" color="text.secondary" sx={{ flexGrow: 1 }}>
          {copy.site.fanProject}
        </Typography>
        <Link variant="caption" href={rulesSummaryUrl} target="_blank" rel="noreferrer">
          {copy.site.rulesReferences}
        </Link>
        <Link variant="caption" component={RouterLink} to="/privacy">
          {copy.site.privacy}
        </Link>
        <Link variant="caption" component={RouterLink} to="/terms">
          {copy.site.terms}
        </Link>
      </Container>
    </Box>
  )
}
