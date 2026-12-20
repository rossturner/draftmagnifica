import { AppBar, Avatar, Button, Chip, Container, Link, Popover, Toolbar } from '@mui/material'
import { useState } from 'react'
import { Link as RouterLink } from 'react-router'
import { copy, rulesSummaryUrl } from '../copy.ts'
import { useMe } from '../queries.ts'
import { SignInButtons } from './SignInButtons.tsx'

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
          <Button color="inherit" size="small" component={RouterLink} to="/boards">
            {copy.site.map}
          </Button>
          <Button color="inherit" size="small" href={rulesSummaryUrl} target="_blank" rel="noreferrer">
            {copy.site.rules}
          </Button>
          {organiser && (
            <Button color="inherit" size="small" component={RouterLink} to="/maps">
              {copy.site.myMaps}
            </Button>
          )}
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
          {organiser && (
            <Chip
              component={RouterLink}
              to="/account"
              clickable
              avatar={<Avatar aria-hidden>{organiser.displayName[0]}</Avatar>}
              label={organiser.displayName}
              variant="outlined"
              size="small"
              sx={{ maxWidth: { xs: 160, sm: 280 } }}
            />
          )}
          {(me || isError) && !organiser && !playingAs && <SignInPopout />}
        </Toolbar>
      </Container>
    </AppBar>
  )
}

function SignInPopout() {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <>
      <Button variant="outlined" size="small" aria-haspopup="dialog" onClick={(event) => setAnchor(event.currentTarget)}>
        {copy.site.signIn}
      </Button>
      <Popover
        open={anchor !== null}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { p: 2, mt: 1 } } }}
      >
        <SignInButtons stacked />
      </Popover>
    </>
  )
}
