import { createContext, useContext } from 'react'

export type OpenFactionInfo = (factionId: string, anchor: HTMLElement) => void

export const FactionInfoContext = createContext<OpenFactionInfo>(() => {})

export const useFactionInfo = () => useContext(FactionInfoContext)
