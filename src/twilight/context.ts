import { createContext, useContext } from 'react'

export type OpenKingInfo = (kingId: string, anchor: HTMLElement, expansionIds?: readonly string[]) => void

export const KingInfoContext = createContext<OpenKingInfo>(() => {})

export const useKingInfo = () => useContext(KingInfoContext)
