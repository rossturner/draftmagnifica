import { AppBar, Avatar, Button, Chip, Container, Link, Toolbar } from '@mui/material'
import { Link as RouterLink } from 'react-router'
import { copy, rulesSummaryUrl } from '../copy.ts'
import { useMe } from '../queries.ts'
import { AccountMenu } from './AccountMenu.tsx'

export function SiteBar({ playingAs }: { playingAs?: string }) {
  const { data: me, isError } = useMe()
  const organiser = me?.organiser ?? null
  return (
    <AppBar position="static">
      <Container maxWidth="lg" disableGutters>
        <Toolbar sx={{ gap: 1, flexWrap: 'wrap', py: { xs: 1, sm: 0 } }}>
          <Link
            component={RouterLink}
            to="/"
            variant="h6"
            underline="none"
            color="inherit"
            sx={{ flexGrow: 1, fontSize: { xs: '1rem', sm: '1.25rem' } }}
          >
            {copy.site.name}
          </Link>
          <Button color="inherit" size="small" href={rulesSummaryUrl} target="_blank" rel="noreferrer">
            {copy.site.rules}
          </Button>
          {organiser && (
            <Button color="inherit" size="small" component={RouterLink} to="/games">
              {copy.site.myGames}
            </Button>
          )}
          {playingAs && !organiser && (
            <Chip
              avatar={<Avatar aria-hidden>{playingAs[0]}</Avatar>}
              label={copy.game.playingAs(playingAs)}
              variant="outlined"
              size="small"
            />
          )}
          {organiser && <AccountMenu name={organiser.displayName} />}
          {(me || isError) && !organiser && !playingAs && (
            <Button variant="outlined" size="small" component={RouterLink} to="/">
              {copy.site.signIn}
            </Button>
          )}
        </Toolbar>
      </Container>
    </AppBar>
  )
}
