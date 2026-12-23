// A sea of clouds, worked out as vapor: a camera looks across it and light from
// a low sun has to get through what lies in its way.
import { fbm, noiser, rng } from './land.mjs'

const M = 96
/** Packed round lumps that repeat, big ones with smaller ones on them. */
const lumps = seed => {
  const out = new Float32Array(M * M * M)
  for (const [cells, amount] of [[4, 0.6], [9, 0.28], [18, 0.12]]) {
    const r = rng(seed + cells), P = Float32Array.from({ length: cells ** 3 * 3 }, () => r()), S = M / cells
    for (let z = 0; z < M; z++) for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
      const i = Math.floor(x / S), j = Math.floor(y / S), k = Math.floor(z / S)
      let best = 9
      for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) {
        const o = (((k + c + cells) % cells) * cells * cells + ((j + b + cells) % cells) * cells + ((i + a + cells) % cells)) * 3
        const dx = i + a + P[o] - x / S, dy = j + b + P[o + 1] - y / S, dz = k + c + P[o + 2] - z / S, d = dx * dx + dy * dy + dz * dz
        if (d < best) best = d
      }
      out[(z * M + y) * M + x] += amount * (1 - Math.min(1, Math.sqrt(best)))
    }
  }
  return out
}
const reader = V => (x, y, z) => {
  x = (x - Math.floor(x)) * M; y = (y - Math.floor(y)) * M; z = (z - Math.floor(z)) * M
  const i = x | 0, j = y | 0, k = z | 0, u = x - i, v = y - j, w = z - k
  const a = (k % M) * M, b = ((k + 1) % M) * M, c = j % M, d = (j + 1) % M, e = i % M, f = (i + 1) % M
  const q = (o, p) => { const s = (o + p) * M; return V[s + e] * (1 - u) + V[s + f] * u }
  return (q(a, c) * (1 - v) + q(a, d) * v) * (1 - w) + (q(b, c) * (1 - v) + q(b, d) * v) * w
}

/** Per pixel: how much cloud covers it, sunlight, light from the sky, distance. Row 0 is `top`. */
export function cloudSea({ w, h, top, rows, horizon, fov, eye, sun, seed, tall = 0.07, floor = 0.02, scale = 5 }) {
  const V = reader(lumps(seed)), n = noiser(seed + 3), L = Math.hypot(...sun), [sx, sy, sz] = sun.map(v => v / L)
  const F = w / (2 * fov)
  const crown = (x, z) => floor + tall * Math.max(0, fbm(n, x * scale * 1.1 + 3, z * scale * 1.1 + 9, 3) - 0.3) * 1.9
  const thick = (x, y, z, isFine) => {
    const t = crown(x, z)
    let d = (t - y) / 0.03
    if (d < -1.1) return 0
    d += (V(x * scale, y * scale * 1.25, z * scale) - 0.44) * 2.7
    if (d <= 0) return 0
    if (isFine) d -= (1 - V(x * scale * 3.7 + 0.3, y * scale * 4, z * scale * 3.7)) * 0.42 * Math.max(0, 1 - d * 1.2)
    return d <= 0 ? 0 : Math.min(1, d * 1.6)
  }
  const out = { cover: new Float32Array(w * rows), lit: new Float32Array(w * rows), sky: new Float32Array(w * rows), far: new Float32Array(w * rows) }
  const ceiling = floor + tall * 1.35 + 0.035
  for (let py = 0; py < rows; py++) for (let px = 0; px < w; px++) {
    const dx = (px + 0.5 - w / 2) / F, dy = -(py + top + 0.5 - horizon) / F
    // looking down: start where the ray drops under the highest cloud
    let z = 0.09
    if (dy < 0 && eye > ceiling) z = Math.max(z, (ceiling - eye) / dy)
    let T = 1, lit = 0, sky = 0, far = 0, wt = 0
    for (let i = 0, dz = 0; i < 260 && z < 3.2 && T > 0.015; i++) {
      dz = 0.0026 + z * 0.0062
      const q = z + dz * 0.5, x = 0.5 + dx * q, y = eye + dy * q, d = y > ceiling ? 0 : thick(x, y, q, true)
      if (d > 0) {
        let way = 0
        for (let s = 1, l = 0.006; s <= 6; s++, l *= 1.75) way += thick(x + sx * l, y + sy * l, q + sz * l, false) * l
        const through = Math.exp(-way * 70) * 0.8 + Math.exp(-way * 14) * 0.2, a = 1 - Math.exp(-d * dz * 230)
        lit += T * a * through; sky += T * a * Math.min(1, Math.max(0, (y - floor * 0.2) / (ceiling * 0.8))); far += T * a * q; wt += T * a
        T *= 1 - a
      }
      z += dz
    }
    const o = py * w + px
    out.cover[o] = 1 - T; if (wt > 0) { out.lit[o] = lit / wt; out.sky[o] = sky / wt; out.far[o] = far / wt }
  }
  return out
}
