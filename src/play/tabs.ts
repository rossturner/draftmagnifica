import type { Mode } from '../../worker/draft/model.ts'

const standard = ['round', 'points', 'map', 'history'] as const
const twilight = ['round', 'points', 'cards', 'map', 'history'] as const
export type PlayTab = (typeof standard)[number] | (typeof twilight)[number]

export const tabs = standard
export const tabsFor = (mode: Mode): readonly PlayTab[] => (mode === 'twilight' ? twilight : standard)
export const icons = { round: 'M12 3a9 9 0 1 0 9 9M12 7v5l3 2', points: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6L12 16.7 6.6 19.6l1.1-6L3.2 9.4l6.1-.8z', cards: 'M9 3h10v14H9zM5 7v14h10', map: 'M7 3h10l5 9-5 9H7l-5-9z', history: 'M4 6h16M4 12h16M4 18h10' }
