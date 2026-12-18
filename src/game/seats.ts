export const RADIUS = 35
export const SEAT_HEIGHT = 80
export const SEAT_MAX = 100

export const spacingPercent = (count: number) => 2 * RADIUS * Math.sin(Math.PI / Math.max(count, 2)) * 0.95
export const capPercent = 100 - 2 * RADIUS

export const seatWidth = (count: number, box: number) =>
  Math.min(SEAT_MAX, (box * capPercent) / 100, (box * spacingPercent(count)) / 100)
