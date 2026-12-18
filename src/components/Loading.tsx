import { Alert, Button, Skeleton, Stack } from '@mui/material'
import { copy } from '../copy.ts'

export function LoadingCards({ count = 3 }: { count?: number }) {
  return (
    <Stack spacing={1.5} aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} variant="rounded" height={84} />
      ))}
    </Stack>
  )
}

export function Failed({ error, retry }: { error: Error; retry?: () => void }) {
  return (
    <Alert
      severity="error"
      action={
        retry && (
          <Button color="inherit" size="small" onClick={retry}>
            {copy.site.tryAgain}
          </Button>
        )
      }
    >
      {error.message || copy.site.wentWrong}
    </Alert>
  )
}
