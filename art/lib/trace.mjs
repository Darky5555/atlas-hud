// Turns a picture worked out in code (one number per pixel, 0 to 1) into a
// stack of thin vector layers: each covers everything brighter than its level,
// so many faint ones add up to smooth light. The app takes no pictures in a
// background, only shapes.
const dist2 = (p, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0
  return (p[0] - a[0] - dx * t) ** 2 + (p[1] - a[1] - dy * t) ** 2
}
/** Drops the points a line can do without (Ramer, Douglas and Peucker). */
const thin = (pts, eps) => {
  const keep = new Uint8Array(pts.length), todo = [[0, pts.length - 1]]
  keep[0] = keep[pts.length - 1] = 1
  while (todo.length) {
    const [a, b] = todo.pop()
    let far = 0, at = -1
    for (let i = a + 1; i < b; i++) { const d = dist2(pts[i], pts[a], pts[b]); if (d > far) { far = d; at = i } }
    if (at > 0 && far > eps * eps) { keep[at] = 1; todo.push([a, at], [at, b]) }
  }
  return pts.filter((_, i) => keep[i])
}
const areaOf = pts => { let s = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) s += (pts[j][0] - pts[i][0]) * (pts[j][1] + pts[i][1]); return Math.abs(s / 2) }

/** The outlines of everything in `f` (w by h) above `level`. */
export function outlines(f, w, h, level) {
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : f[y * w + x])
  const next = new Map()
  // Edge names: twice the grid place of its middle.
  const key = (x, y) => (y + 4) * (2 * w + 16) + x + 4
  const place = new Map()
  const cut = (x0, y0, a, x1, y1, b) => {
    const k = key(x0 + x1, y0 + y1)
    if (!place.has(k)) { const t = a === -1 || b === -1 ? (a === -1 ? 0 : 1) : (level - a) / (b - a); place.set(k, [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]) }
    return k
  }
  for (let y = -1; y < h; y++) {
    for (let x = -1; x < w; x++) {
      const a = at(x, y), b = at(x + 1, y), c = at(x + 1, y + 1), d = at(x, y + 1)
      const n = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (c > level ? 2 : 0) | (d > level ? 1 : 0)
      if (n === 0 || n === 15) continue
      const T = () => cut(x, y, a, x + 1, y, b), R = () => cut(x + 1, y, b, x + 1, y + 1, c), B = () => cut(x, y + 1, d, x + 1, y + 1, c), L = () => cut(x, y, a, x, y + 1, d)
      const go = (p, q) => next.set(p, q)
      // inside on the right hand
      if (n === 1) go(B(), L()); else if (n === 2) go(R(), B()); else if (n === 3) go(R(), L()); else if (n === 4) go(T(), R())
      else if (n === 5) { go(T(), L()); go(B(), R()) } else if (n === 6) go(T(), B()); else if (n === 7) go(T(), L())
      else if (n === 8) go(L(), T()); else if (n === 9) go(B(), T()); else if (n === 10) { go(L(), B()); go(R(), T()) }
      else if (n === 11) go(R(), T()); else if (n === 12) go(L(), R()); else if (n === 13) go(B(), R()); else if (n === 14) go(L(), B())
    }
  }
  const loops = []
  while (next.size) {
    const [start] = next.keys()
    const loop = []
    let k = start
    while (next.has(k)) { loop.push(place.get(k)); const n = next.get(k); next.delete(k); k = n }
    loops.push(loop)
  }
  return loops
}

/** One path for a level, in quarter units: draw it in a group scaled by 1/4. */
export function layer(f, w, h, level, { x = 0, y = 0, scale = 1, eps = 0.4, least = 6 } = {}) {
  let d = ''
  for (const loop of outlines(f, w, h, level)) {
    if (loop.length < 4) continue
    // Two halves, so a closed line has two fixed ends to thin between.
    const m = loop.length >> 1
    const pts = [...thin(loop.slice(0, m + 1), eps / scale), ...thin([...loop.slice(m), loop[0]], eps / scale).slice(1, -1)].map(([a, b]) => [Math.round((x + a * scale) * 4), Math.round((y + b * scale) * 4)])
    if (pts.length < 3 || areaOf(pts) / 16 < least) continue
    let [px, py] = pts[0]
    d += `M${px} ${py}l`
    let isFirst = true
    for (const [a, b] of pts.slice(1)) {
      const dx = a - px, dy = b - py
      if (dx === 0 && dy === 0) continue
      d += `${isFirst || dx < 0 ? '' : ' '}${dx}${dy < 0 ? '' : ' '}${dy}`
      isFirst = false; px = a; py = b
    }
    d += 'z'
  }
  return d
}

/** A soft copy: three passes of a box blur, near enough a Gaussian. */
export function soften(f, w, h, r) {
  let a = Float32Array.from(f), b = new Float32Array(w * h)
  const pass = (n, m, s, t) => {
    for (let j = 0; j < m; j++) {
      let sum = 0
      const p = i => a[j * t + Math.max(0, Math.min(n - 1, i)) * s]
      for (let i = -r; i <= r; i++) sum += p(i)
      for (let i = 0; i < n; i++) { b[j * t + i * s] = sum / (2 * r + 1); sum += p(i + r + 1) - p(i - r) }
    }
    ;[a, b] = [b, a]
  }
  if (r < 1) return a
  for (let k = 0; k < 3; k++) { pass(w, h, 1, w); pass(h, w, w, 1) }
  return a
}
