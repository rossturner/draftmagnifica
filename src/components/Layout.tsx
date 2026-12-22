import { Box, Container, Link, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { Link as RouterLink } from 'react-router'
import { copy, rulesSummaryUrl, sourceCodeUrl } from '../copy.ts'
import { SiteBar } from './SiteBar.tsx'

export function Layout({ children, playingAs, width = 'lg' }: { children: ReactNode; playingAs?: string; width?: 'md' | 'lg' | false }) {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <SiteBar playingAs={playingAs} />
      <Container component="main" maxWidth={width} disableGutters={!width} sx={{ flexGrow: 1, ...(width && { pt: 3, pb: 4 }) }}>
        {children}
      </Container>
      <Box component="footer" sx={{ borderTop: 1, borderColor: 'divider' }}>
        <Container maxWidth="lg" sx={{ py: 2, display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
          <Typography variant="caption" color="textSecondary" sx={{ flexGrow: 1 }}>
            {copy.site.fanProject}
          </Typography>
          <Link variant="caption" href={rulesSummaryUrl} target="_blank" rel="noreferrer">
            {copy.site.rulesReferences}
          </Link>
          <Link variant="caption" href={sourceCodeUrl} target="_blank" rel="noreferrer">
            {copy.site.sourceCode}
          </Link>
          <Link variant="caption" component={RouterLink} to="/privacy">
            {copy.site.privacy}
          </Link>
          <Link variant="caption" component={RouterLink} to="/terms">
            {copy.site.terms}
          </Link>
        </Container>
      </Box>
    </Box>
  )
}
