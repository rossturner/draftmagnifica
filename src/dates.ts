const exact = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const month = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

export const formatDay = (timestamp: string) => day.format(new Date(timestamp))

function parts(date: string): [number, number, number | undefined] {
  const [y, m, d] = date.split('-').map(Number)
  return [y!, m!, d]
}

export function formatDate(plannedDate: string | null): string | null {
  if (!plannedDate) return null
  const [y, m, d] = parts(plannedDate)
  return d === undefined ? month.format(new Date(y, m - 1, 1)) : exact.format(new Date(y, m - 1, d)).replace(',', '')
}

export function daysToGo(plannedDate: string | null, today: Date): number | null {
  if (!plannedDate) return null
  const [y, m, d] = parts(plannedDate)
  if (d === undefined) return null
  const from = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  const days = Math.round((Date.UTC(y, m - 1, d) - from) / 86_400_000)
  return days < 0 ? null : days
}
