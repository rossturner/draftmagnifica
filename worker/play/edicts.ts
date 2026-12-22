import type { EdictResolved } from './model.ts'

export const tyrantEdictOf = <E extends EdictResolved>(edicts: readonly E[], round: number): E | undefined => edicts.find((e) => !e.extra && e.round === round)
