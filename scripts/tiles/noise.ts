export type RGB = number[]
export const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
export const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
export function hash(x: number, y: number, z: number, s: number) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
function vnoise(x: number, y: number, z: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z)
  let a = x - xi, b = y - yi, c = z - zi
  a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c)
  const l = (p: number, q: number, t: number) => p + (q - p) * t
  return l(l(l(hash(xi, yi, zi, s), hash(xi + 1, yi, zi, s), a), l(hash(xi, yi + 1, zi, s), hash(xi + 1, yi + 1, zi, s), a), b), l(l(hash(xi, yi, zi + 1, s), hash(xi + 1, yi, zi + 1, s), a), l(hash(xi, yi + 1, zi + 1, s), hash(xi + 1, yi + 1, zi + 1, s), a), b), c)
}
export function fbm(x: number, y: number, z: number, s: number, o = 5) { let a = 0.5, f = 1, v = 0, n = 0; for (let i = 0; i < o; i++) { v += a * vnoise(x * f, y * f, z * f, s + i * 17); n += a; a *= 0.5; f *= 2.03 } return v / n }
export const mixc = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
export const scale = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k]
export function rampE(list: RGB[], t: number): RGB { if (list.length < 2) return list[0].slice(); const n = list.length - 1, x = clamp(t) * n, i = Math.min(n - 1, Math.floor(x)); return mixc(list[i], list[i + 1], smooth(0.2, 0.8, x - i)) }
