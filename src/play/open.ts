import { createContext, useContext } from 'react'

export type Open =
  | { kind: 'points' }
  | { kind: 'law' }
  | { kind: 'reveal'; stage?: 1 | 2 }
  | { kind: 'objective'; id: string }
  | { kind: 'change'; id: string }
  | { kind: 'secret'; playerId: string }
  | { kind: 'zero' }
  | { kind: 'receiver'; card: string; chooser: string }
  | { kind: 'speaker' }
  | { kind: 'finish' }
  | { kind: 'moveLaw'; law: string }
  | { kind: 'movePoint'; position: number; from: string }

const OpenContext = createContext<(open: Open) => void>(() => {})
export const OpenProvider = OpenContext.Provider
export const useOpen = () => useContext(OpenContext)
