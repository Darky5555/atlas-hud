// A mountain landscape worked out in three dimensions: ridges, then rain that
// carves them, then a camera and light.
const mod = (n, m) => ((n % m) + m) % m
export const rng = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const G = 256
/** Smooth noise that repeats every 256 cells. */
export const noiser = seed => {
  const r = rng(seed), g = Float32Array.from({ length: G * G }, () => r())
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10)
    const X = mod(i, G), Y = mod(j, G), X1 = (X + 1) % G, Y1 = (Y + 1) % G
    const p = g[Y * G + X], q = g[Y * G + X1], s = g[Y1 * G + X], t = g[Y1 * G + X1]
    return p + (q - p) * u + (s + (t - s) * u - p - (q - p) * u) * v
  }
}
export const fbm = (n, x, y, oct = 5, gain = 0.5) => { let a = 1, s = 0, k = 0; for (let i = 0; i < oct; i++) { s += a * n(x, y); k += a; a *= gain; const t = x * 1.62 - y * 1.21 + 13.7; y = x * 1.21 + y * 1.62 + 7.3; x = t } return s / k }
/** Mountains: each finer layer of noise is held back where the coarser ones are already steep, as worn rock is. */
const rock = (n, x, y, oct = 10) => {
  let a = 1, s = 0, dx = 0, dy = 0, c = 1, d = 0
  const e = 0.01
  for (let i = 0; i < oct; i++) {
    const v = n(x, y), gx = (n(x + e, y) - v) / e, gy = (n(x, y + e) - v) / e
    // turned back to the first layer's axes, so slopes add up
    dx += c * gx + d * gy; dy += c * gy - d * gx
    s += (a * v) / (1 + (dx * dx + dy * dy) * 0.55); a *= 0.5
    const t = 1.6 * x - 1.2 * y; y = 1.2 * x + 1.6 * y; x = t
    const q = c * 0.8 - d * 0.6; d = c * 0.6 + d * 0.8; c = q
  }
  return s
}

/** N by N heights, 0 to about 1. `shape(u, v)` scales the mountains across the ground (v is the way away from us). */
export function terrain({ N = 1024, seed = 1, size = 9, shape = () => 1, drops = 220000, slides = 4 }) {
  const n = noiser(seed), m = noiser(seed + 1), H = new Float32Array(N * N)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, p = u * size, q = v * size
    const wx = fbm(m, p * 0.7, q * 0.7, 3) - 0.5, wy = fbm(m, p * 0.7 + 40, q * 0.7 + 11, 3) - 0.5
    H[y * N + x] = shape(u, v) * rock(n, p + wx * 0.7, q + wy * 0.7)
  }
  // Rain: each drop runs downhill, takes soil where it is fast and leaves it where it slows.
  const r = rng(seed + 2)
  const K = 64
  for (let d = 0; d < drops; d++) {
    let x = 1 + r() * (N - 3), y = 1 + r() * (N - 3), dx = 0, dy = 0, speed = 1, water = 1, soil = 0
    for (let s = 0; s < 48; s++) {
      const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * N + i
      const a = H[o], b = H[o + 1], c = H[o + N], e = H[o + N + 1]
      const gx = (b - a) * (1 - v) + (e - c) * v, gy = (c - a) * (1 - u) + (e - b) * u
      const h = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + e * u * v
      dx = dx * 0.08 - gx * 0.92; dy = dy * 0.08 - gy * 0.92
      const l = Math.hypot(dx, dy)
      if (l < 1e-9) break
      dx /= l; dy /= l; x += dx; y += dy
      if (x < 1 || y < 1 || x >= N - 2 || y >= N - 2) break
      const i2 = x | 0, j2 = y | 0, u2 = x - i2, v2 = y - j2, o2 = j2 * N + i2
      const h2 = H[o2] * (1 - u2) * (1 - v2) + H[o2 + 1] * u2 * (1 - v2) + H[o2 + N] * (1 - u2) * v2 + H[o2 + N + 1] * u2 * v2, dh = h2 - h
      const room = Math.max(-dh * K, 0.01) * speed * water * 0.035
      let put
      if (dh > 0) put = Math.min(dh, soil); else if (soil > room) put = (soil - room) * 0.3; else put = -Math.min((room - soil) * 0.3, -dh)
      soil -= put
      H[o] += put * (1 - u) * (1 - v); H[o + 1] += put * u * (1 - v); H[o + N] += put * (1 - u) * v; H[o + N + 1] += put * u * v
      speed = Math.sqrt(Math.max(0, speed * speed - dh * K * 0.6)); water *= 0.985
    }
  }
  // Loose rock slides until no slope is steeper than it can hold.
  const hold = 0.0125 * (1024 / N)
  for (let k = 0; k < slides; k++) for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const o = y * N + x
    for (const q of [1, -1, N, -N]) { const e = H[o] - H[o + q] - hold; if (e > 0) { H[o] -= e * 0.24; H[o + q] += e * 0.24 } }
  }
  return { H, N }
}

/**
 * Looks across the land. The ground is 1 by 1, `high` tall; the camera stands at
 * (0.5, 0) and looks along v. Gives, per pixel: how far (0 is sky), the light
 * from `sun`, the light from above, and the height.
 */
export function look({ H, N }, { w, h, eye, high, fov, horizon, sun, near = 0.02, far = 1 }) {
  const get = (x, y) => {
    const a = Math.min(N - 1.001, Math.max(0, x * N)), b = Math.min(N - 1.001, Math.max(0, y * N)), i = a | 0, j = b | 0, u = a - i, v = b - j, o = j * N + i
    const i1 = i < N - 1 ? 1 : 0, j1 = j < N - 1 ? N : 0
    return (H[o] * (1 - u) + H[o + i1] * u) * (1 - v) + (H[o + j1] * (1 - u) + H[o + j1 + i1] * u) * v
  }
  const out = { depth: new Float32Array(w * h), key: new Float32Array(w * h), sky: new Float32Array(w * h), high: new Float32Array(w * h) }
  const S = Math.hypot(...sun), [sx, sy, sz] = sun.map(v => v / S)
  for (let px = 0; px < w; px++) {
    const tx = ((px + 0.5) / w - 0.5) * 2 * fov
    let top = h
    for (let z = near, dz; z < far && top > 0; z += dz) {
      dz = 0.00035 + z * 0.0011
      const x = 0.5 + tx * z
      if (x < 0 || x > 1) { if (Math.abs(tx) * z > 0.5) break; continue }
      const g = get(x, z), y = horizon - ((g * high - eye) / z) * (w / (2 * fov)), yi = Math.max(0, Math.ceil(y))
      if (yi >= top) continue
      const e = 0.7 / N + z * 0.0007, nx = (get(x - e, z) - get(x + e, z)) * high, nz = (get(x, z - e) - get(x, z + e)) * high, ny = 2 * e, L = Math.hypot(nx, ny, nz)
      let lit = Math.max(0, (nx * sx + ny * sy + nz * sz) / L)
      // Its own shadow, soft at the edge.
      let shade = 1
      for (let t = 0.004; t < 0.3 && shade > 0; t *= 1.22) { const q = g * high + sy * t - get(x + sx * t, z + sz * t) * high; shade = Math.min(shade, 0.5 + (q / t) * 9) }
      lit *= Math.max(0, Math.min(1, shade))
      const up = ny / L
      for (let k = yi; k < top; k++) { const o = k * w + px; out.depth[o] = z; out.key[o] = lit; out.sky[o] = up; out.high[o] = g }
      top = yi
    }
  }
  return out
}
