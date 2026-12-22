import { edicts } from '../../worker/twilight/cards-data.ts'
import { copy } from '../copy.ts'
import { ListPicker } from './CardPicker.tsx'

const items = edicts.map((edict) => ({ id: edict.id, name: edict.name, text: edict.text }))

export function EdictPicker({ onPick, onClose }: { onPick: (edict: string) => void; onClose: () => void }) {
  return <ListPicker title={copy.play.edicts.addTitle} items={items} onPick={onPick} onClose={onClose} />
}
