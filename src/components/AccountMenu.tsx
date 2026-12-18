import {
  Alert,
  Avatar,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Menu,
  MenuItem,
  Snackbar,
  TextField,
  Typography,
} from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { answer, api } from '../api.ts'
import { copy } from '../copy.ts'
import { keys, useGames } from '../queries.ts'

export function AccountMenu({ name }: { name: string }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [typed, setTyped] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [newName, setNewName] = useState(name)
  const client = useQueryClient()
  const navigate = useNavigate()
  const { data, isError: gamesFailed } = useGames(deleting)
  const leave = () => {
    client.clear()
    navigate('/')
  }
  const signOut = useMutation({ mutationFn: () => answer(api.auth['sign-out'].$post()), onSuccess: leave })
  const rename = useMutation({
    mutationFn: (displayName: string) => answer(api.auth.me.$put({ json: { displayName } })),
    onSuccess: (me) => {
      client.setQueryData(keys.me, me)
      setRenaming(false)
    },
  })
  const closeRename = () => {
    if (!rename.isPending) setRenaming(false)
  }
  const remove = useMutation({ mutationFn: () => answer(api.auth.me.$delete()), onSuccess: leave })
  const close = () => {
    if (remove.isPending) return
    setDeleting(false)
    setTyped('')
  }
  return (
    <>
      <Chip
        avatar={<Avatar aria-hidden>{name[0]}</Avatar>}
        label={name}
        variant="outlined"
        size="small"
        sx={{ maxWidth: { xs: 160, sm: 280 } }}
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        aria-controls={anchor ? 'account-menu' : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
      />
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)} slotProps={{ list: { id: 'account-menu' } }}>
        <MenuItem
          onClick={() => {
            setAnchor(null)
            setNewName(name)
            rename.reset()
            setRenaming(true)
          }}
        >
          {copy.account.rename}
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchor(null)
            signOut.mutate()
          }}
        >
          {copy.account.signOut}
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchor(null)
            setDeleting(true)
          }}
        >
          {copy.account.delete}
        </MenuItem>
      </Menu>
      <Snackbar open={signOut.isError} anchorOrigin={{ vertical: 'top', horizontal: 'right' }} onClose={() => signOut.reset()} autoHideDuration={8000}>
        <Alert severity="error" onClose={() => signOut.reset()}>
          {signOut.error?.message || copy.site.wentWrong}
        </Alert>
      </Snackbar>
      <Dialog open={renaming} onClose={closeRename} aria-labelledby="rename-title">
        <form
          onSubmit={(event) => {
            event.preventDefault()
            rename.mutate(newName)
          }}
        >
          <DialogTitle id="rename-title">{copy.account.renameTitle}</DialogTitle>
          <DialogContent>
            <Typography sx={{ mb: 2 }}>{copy.account.renameBody}</Typography>
            <TextField
              fullWidth
              size="small"
              label={copy.account.nameLabel}
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              error={!!rename.error}
              helperText={rename.error?.message}
              slotProps={{ htmlInput: { maxLength: 40 } }}
              autoComplete="off"
              autoFocus
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={closeRename} disabled={rename.isPending}>
              {copy.account.cancel}
            </Button>
            <Button type="submit" variant="contained" disabled={rename.isPending}>
              {copy.account.save}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
      <Dialog open={deleting} onClose={close} aria-labelledby="delete-account-title">
        <DialogTitle id="delete-account-title">{copy.account.deleteTitle}</DialogTitle>
        <DialogContent>
          {copy.account.deleteBody.map((text) => (
            <Typography key={text} sx={{ mb: 1.5 }}>
              {text}
            </Typography>
          ))}
          {data && <Typography sx={{ mb: 1.5 }}>{copy.account.created(data.games.length)}</Typography>}
          {gamesFailed && <Typography sx={{ mb: 1.5 }}>{copy.account.createdFailed}</Typography>}
          <Typography sx={{ mb: 1.5 }}>{copy.account.typeToConfirm(copy.account.phrase)}</Typography>
          <TextField
            fullWidth
            size="small"
            label={copy.account.confirmLabel}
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
            {copy.account.keep}
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={typed.trim().toLowerCase() !== copy.account.phrase || remove.isPending}
            onClick={() => remove.mutate()}
          >
            {copy.account.confirm}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
