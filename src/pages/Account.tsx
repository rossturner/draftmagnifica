import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Stack, TextField, Typography } from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { answer, api } from '../api.ts'
import { Layout } from '../components/Layout.tsx'
import { Failed, LoadingCards } from '../components/Loading.tsx'
import { copy } from '../copy.ts'
import { keys, useGames, useMe } from '../queries.ts'

const a = copy.account

export function Account() {
  const me = useMe()
  const organiser = me.data?.organiser
  if (me.data && !organiser) return <Navigate to="/" replace />
  return (
    <Layout width="md">
      <Typography variant="h4" component="h1" sx={{ mb: 3 }}>
        {a.title}
      </Typography>
      {organiser ? (
        <Details name={organiser.displayName} email={organiser.email} />
      ) : me.error ? (
        <Failed error={me.error} retry={() => me.refetch()} />
      ) : (
        <LoadingCards />
      )}
    </Layout>
  )
}

function Details({ name, email }: { name: string; email: string | null }) {
  const client = useQueryClient()
  const navigate = useNavigate()
  const [newName, setNewName] = useState(name)
  const [deleting, setDeleting] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const leave = () => {
    client.clear()
    navigate('/')
  }
  const rename = useMutation({
    mutationFn: (displayName: string) => answer(api.auth.me.$put({ json: { displayName } })),
    onSuccess: (me) => client.setQueryData(keys.me, me),
  })
  const signOut = useMutation({ mutationFn: () => answer(api.auth['sign-out'].$post()), onSuccess: leave })
  return (
    <Stack spacing={4} sx={{ maxWidth: 480 }}>
      <Box
        component="form"
        onSubmit={(event) => {
          event.preventDefault()
          rename.mutate(newName)
        }}
        sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}
      >
        <TextField
          fullWidth
          size="small"
          label={a.nameLabel}
          value={newName}
          onChange={(event) => {
            setNewName(event.target.value)
            rename.reset()
          }}
          error={rename.isError}
          helperText={rename.error?.message ?? (rename.isSuccess ? a.saved : undefined)}
          slotProps={{ htmlInput: { maxLength: 40 } }}
          autoComplete="off"
        />
        <Button type="submit" variant="contained" disabled={rename.isPending}>
          {a.save}
        </Button>
      </Box>
      <Box>
        <Typography variant="overline" color="text.secondary" component="h2">
          {a.email}
        </Typography>
        <Typography>{email ?? a.noEmail}</Typography>
      </Box>
      <Box>
        <Button variant="outlined" onClick={() => setLeaving(true)}>
          {a.signOut}
        </Button>
        <Dialog open={leaving} onClose={() => setLeaving(false)} aria-labelledby="sign-out-title">
          <DialogTitle id="sign-out-title">{a.signOutTitle}</DialogTitle>
          <DialogActions>
            <Button onClick={() => setLeaving(false)}>{a.stay}</Button>
            <Button
              variant="contained"
              disabled={signOut.isPending}
              onClick={() => signOut.mutate(undefined, { onError: () => setLeaving(false) })}
            >
              {a.signOut}
            </Button>
          </DialogActions>
        </Dialog>
        {signOut.isError && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {signOut.error.message || copy.site.wentWrong}
          </Alert>
        )}
      </Box>
      <Divider />
      <Box>
        <Button variant="outlined" color="error" onClick={() => setDeleting(true)}>
          {a.delete}
        </Button>
      </Box>
      {deleting && <DeleteAccount onClose={() => setDeleting(false)} onDeleted={leave} />}
    </Stack>
  )
}

function DeleteAccount({ onClose, onDeleted }: { onClose: () => void; onDeleted: () => void }) {
  const [typed, setTyped] = useState('')
  const { data, isError: gamesFailed } = useGames(true)
  const remove = useMutation({ mutationFn: () => answer(api.auth.me.$delete()), onSuccess: onDeleted })
  const close = () => {
    if (!remove.isPending) onClose()
  }
  return (
    <Dialog open onClose={close} aria-labelledby="delete-account-title">
      <DialogTitle id="delete-account-title">{a.deleteTitle}</DialogTitle>
      <DialogContent>
        {a.deleteBody.map((text) => (
          <Typography key={text} sx={{ mb: 1.5 }}>
            {text}
          </Typography>
        ))}
        {data && <Typography sx={{ mb: 1.5 }}>{a.created(data.games.length)}</Typography>}
        {gamesFailed && <Typography sx={{ mb: 1.5 }}>{a.createdFailed}</Typography>}
        <Typography sx={{ mb: 1.5 }}>{a.typeToConfirm(a.phrase)}</Typography>
        <TextField
          fullWidth
          size="small"
          label={a.confirmLabel}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
        />
        {remove.error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {remove.error.message}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={remove.isPending}>
          {a.keep}
        </Button>
        <Button
          color="error"
          variant="contained"
          disabled={typed.trim().toLowerCase() !== a.phrase || remove.isPending}
          onClick={() => remove.mutate()}
        >
          {a.confirm}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
