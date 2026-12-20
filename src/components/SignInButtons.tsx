import { Button, Stack } from '@mui/material'
import { copy } from '../copy.ts'
import { DiscordMark, GoogleMark } from '../pages/brands.tsx'

export function SignInButtons({ stacked = false, toMap = false, onLeave }: { stacked?: boolean; toMap?: boolean; onLeave?: () => void }) {
  const to = toMap ? '?to=map' : ''
  return (
    <Stack direction={stacked ? 'column' : { xs: 'column', sm: 'row' }} spacing={1.5} sx={{ justifyContent: 'center' }}>
      <Button
        size="large"
        href={`/api/auth/google/start${to}`}
        onClick={onLeave}
        startIcon={<GoogleMark />}
        sx={{
          bgcolor: '#131314',
          color: '#E3E3E3',
          border: '1px solid #8E918F',
          fontFamily: '"Roboto", sans-serif',
          fontWeight: 500,
          px: 2.5,
          '&:hover': { bgcolor: '#1F1F20' },
        }}
      >
        {copy.home.google}
      </Button>
      <Button
        size="large"
        href={`/api/auth/discord/start${to}`}
        onClick={onLeave}
        startIcon={<DiscordMark />}
        sx={{ bgcolor: '#5865F2', color: '#FFFFFF', px: 2.5, '&:hover': { bgcolor: '#4752C4' } }}
      >
        {copy.home.discord}
      </Button>
    </Stack>
  )
}
