import type { ReactElement } from 'react'
import { kingById } from '../../worker/twilight/cards.ts'
import { InfoIcon } from '../components/InfoIcon.tsx'
import { copy } from '../copy.ts'
import { inSentence } from '../factions/names.ts'
import { useKingInfo } from './context.ts'
import { kingIcon } from './twilightModel.ts'

export function KingIcon({ kingId, size = 28, expansionIds }: { kingId: string; size?: number; expansionIds?: readonly string[] }): ReactElement {
  const open = useKingInfo()
  const label = copy.twilight.kings.about(inSentence(kingById.get(kingId)?.name ?? kingId))
  return <InfoIcon label={label} src={kingIcon(kingId)} size={size} onOpen={(anchor) => open(kingId, anchor, expansionIds)} />
}
