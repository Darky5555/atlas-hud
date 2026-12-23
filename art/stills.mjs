// Draws the three resting backgrounds and writes them to hooks/stills.ts:
//   node art/stills.mjs
// Each is one world the skin's launch belongs to: mountains under an aurora, a
// ringed planet in a nebula, a sea of clouds before dawn. They lie behind words
// all day, so nothing in them is bright, sharp and small at once.
// `rest` always shows; `glow` comes up as the job gets further.
import { execFile } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { fbm as cloud, look, noiser, terrain } from './lib/land.mjs'
import { cloudSea } from './lib/clouds.mjs'
import { layer, soften } from './lib/trace.mjs'

const W = 1000
const H = 586
const f1 = n => String(+n.toFixed(1)).replace(/^(-?)0\./, '$1.')
const f0 = n => String(Math.round(n))
const lerp = (a, b, t) => a + (b - a) * t
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const rng = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const hash = (x, y, s) => rng((x * 374761393 + y * 668265263 + s * 1442695) | 0)()
const noise = (x, y, s = 0) => {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j)
  return lerp(lerp(hash(i, j, s), hash(i + 1, j, s), u), lerp(hash(i, j + 1, s), hash(i + 1, j + 1, s), u), v)
}
const fbm = (x, y, s = 0, n = 5) => { let a = 0.5, t = 0, k = 0; for (let i = 0; i < n; i++) { t += a * noise(x, y, s + i * 17); k += a; a *= 0.5; x = x * 2.03 + 5.1; y = y * 2.03 + 1.7 } return t / k }
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
const mix = (a, b, t) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(lerp(v, q[i], clamp(t))).toString(16).padStart(2, '0')).join('') }
const ramp = (stops, t) => { const k = clamp(t) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(k)); return mix(stops[i], stops[i + 1], k - i) }

/** A gradient, given as [offset, color, opacity] stops. */
const stopsOf = stops => stops.map(([o, c, a = 1]) => `<stop offset="${f1(o * 100)}%" stop-color="${c}"${a === 1 ? '' : ` stop-opacity="${+a.toFixed(3)}"`}/>`).join('')
const down = (id, stops, y1 = 0, y2 = 1, unit = '') => `<linearGradient id="${id}" x1="0" x2="0" y1="${y1}" y2="${y2}"${unit}>${stopsOf(stops)}</linearGradient>`
const IN_USER = ' gradientUnits="userSpaceOnUse"'
const line = (id, x1, y1, x2, y2, stops) => `<linearGradient id="${id}" x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}"${IN_USER}>${stopsOf(stops)}</linearGradient>`
const round = (id, cx, cy, r, stops, more = '') => `<radialGradient id="${id}" cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}"${IN_USER}${more}>${stopsOf(stops)}</radialGradient>`
const fill = id => `<rect width="${W}" height="${H}" fill="url(#${id})"/>`
/** Points as a short relative path. */
const path = (pts, isClosed = true) => {
  let x = Math.round(pts[0][0] * 10), y = Math.round(pts[0][1] * 10), s = `M${x / 10} ${y / 10}l`
  let isFirst = true
  for (const [px, py] of pts.slice(1)) {
    const nx = Math.round(px * 10), ny = Math.round(py * 10), a = f1((nx - x) / 10), b = f1((ny - y) / 10)
    if (nx === x && ny === y) continue
    s += (isFirst || a[0] === '-' ? '' : ' ') + a + (b[0] === '-' ? '' : ' ') + b
    isFirst = false; x = nx; y = ny
  }
  return s + (isClosed ? 'z' : '')
}
/** Stars as round dots of one path per brightness: soft, few, none of them sharp. */
const stars = (seed, n, colors, where) => {
  const r = rng(seed), bins = new Map()
  for (let i = 0; i < n * 6 && n > 0; i++) {
    const x = r() * W, y = r() * H, keep = r(), big = r()
    if (keep > where(x, y)) continue
    n--
    const size = big > 0.965 ? 1.9 : big > 0.8 ? 1.25 : 0.8, a = big > 0.965 ? 0.42 : big > 0.8 ? 0.34 : 0.26
    const k = `${size}|${a}|${colors[Math.floor(r() * colors.length)]}`
    bins.set(k, (bins.get(k) ?? '') + `M${f0(x)} ${f0(y)}h0`)
  }
  return [...bins].map(([k, d]) => { const [w, a, c] = k.split('|'); return `<path d="${d}" stroke="${c}" stroke-width="${w}" opacity="${a}" stroke-linecap="round"/>` }).join('')
}

// ---------------------------------------------------------------- Career Atlas
const PAY = ['#2f66c4', '#2193c4', '#22b8a0', '#6fc65a', '#e0b23a', '#e8703a']

/** Faint layers of light, one for each step of brightness in `f`. */
const lights = (f, w, h, levels, paint, opacity, opts = {}) =>
  `<g transform="scale(.25)" fill="${paint}" fill-opacity="${opacity}" fill-rule="evenodd">${levels.map(l => { const d = layer(f, w, h, l, opts); return d && `<path d="${d}"/>` }).join('')}</g>`
const steps = (n, from, to, bend = 1) => Array.from({ length: n }, (_, i) => lerp(from, to, (i / (n - 1)) ** bend))

/** Where the rocket stands: left of the words, whether a side panel is open or not. */
const PAD = [176, 522]

function atlas() {
  let defs = '', s = '', glow = ''
  defs += down('a0', [[0, '#0b1120'], [0.45, '#0e1a2c'], [0.72, '#12293a'], [1, '#143240']])
  s += fill('a0')
  // The aurora: two curtains in the colors of the pay map, blue in the west to amber in the east.
  const curtain = (seed, base, height, alpha, from, to, id) => {
    const N = 14
    for (let i = 0; i < N; i++) {
      const c = ramp(PAY, i / (N - 1))
      defs += down(`${id}${i}`, [[0, c, 0], [0.45, c, 0.16], [0.86, c, 0.62], [0.96, c, 0.5], [1, c, 0]])
    }
    let g = ''
    for (let x = from; x < to; x += 7) {
      const t = (x - from) / (to - from), fold = fbm(x / 70, 1.3, seed, 4), ray = fbm(x / 13, 7.1, seed + 40, 3)
      const y = base(x) + (fold - 0.5) * 46, h = height * (0.45 + 0.95 * fbm(x / 46, 3.3, seed + 9, 3)) * (0.7 + 0.6 * ray)
      const a = alpha * smooth(0, 0.12, t) * smooth(1, 0.86, t) * (0.3 + 1.25 * ray * fold * 1.6)
      if (a < 0.02) continue
      g += `<path d="M${f1(x)} ${f0(y)}l${f1((x - 480) * 0.02 * (h / 100))} ${f0(-h)}h17L${f1(x + 15)} ${f0(y)}z" fill="url(#${id}${Math.round(clamp(x / W) * (N - 1))})" opacity="${a.toFixed(2)}"/>`
    }
    return g
  }
  defs += '<filter id="ab" x="-2%" y="-5%" width="104%" height="110%"><feGaussianBlur stdDeviation="3.2 1.2"/></filter>'
  const arc = x => 292 - 74 * Math.sin(clamp((x + 60) / 1120) * Math.PI) + 16 * Math.sin(x / 88)
  const high = x => 190 - 40 * Math.sin(clamp((x - 100) / 1000) * Math.PI) + 14 * Math.sin(x / 61 + 1)
  s += stars(11, 120, ['#cfe0ff', '#ffffff', '#ffe9c4'], (x, y) => smooth(330, 40, y) * (0.35 + 0.9 * fbm(x / 160 + y / 260, y / 120, 5)))
  s += `<g filter="url(#ab)" opacity=".34">${curtain(3, arc, 190, 1, -20, 1010, 'c')}</g>`
  glow += `<g filter="url(#ab)" opacity=".42">${curtain(21, high, 150, 1, 60, 1010, 'd')}</g>`
  for (let i = 0; i < 6; i++) defs += round(`w${i}`, 60 + i * 178, 330, 210, [[0, PAY[i], 0.2], [0.5, PAY[i], 0.07], [1, PAY[i], 0]])
  s += `<g opacity=".8">${[0, 1, 2, 3, 4, 5].map(i => fill(`w${i}`)).join('')}</g>`
  // The land: a real one, seen through a long lens, lit from the right where the aurora is gold.
  const w = W, h = H
  const land = terrain({ seed: 13, N: 1500, drops: 260000, size: 9, shape: (u, v) => 0.35 + 0.75 * smooth(0.08, 0.5, v) })
  const c = look(land, { w, h, eye: 0.058, high: 0.062, fov: 0.3, horizon: 338, sun: [0.8, 0.34, 0.1] })
  const ground = new Float32Array(w * h), mist = new Float32Array(w * h), snow = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const z = c.depth[i]
    if (!z) continue
    ground[i] = 1
    const m = 1 - Math.exp(-z * 0.9 - z * 5 * Math.exp(-c.high[i] * 8))
    mist[i] = m
    snow[i] = c.key[i] * (0.35 + 0.65 * smooth(0.35, 0.75, c.high[i])) * (1 - m) * smooth(h + 60, 470, Math.floor(i / w)) + 0.12 * c.sky[i] * (1 - m) * smooth(0.45, 0.8, c.high[i])
  }
  // Carry the land's edge up into the sky, so the layers run past it and one clip cuts them all clean.
  for (let x = 0; x < w; x++) for (let y = h - 2; y >= 0; y--) { const o = y * w + x; if (!ground[o]) { mist[o] = mist[o + w]; snow[o] = snow[o + w] * 0.97 } }
  defs += line('al', 0, 0, 1000, 0, PAY.map((p, i) => [i / 5, mix(p, '#ffffff', 0.3)])).replace(/x2="1000"/, 'x2="4000"')
  defs += line('am', 0, 0, 4000, 0, ['#2a5c9c', '#227a9a', '#1f8a86', '#3d7f6a', '#6d7150', '#8a5f48'].map((p, i) => [i / 5, p]))
  defs += `<clipPath id="ld"><path transform="scale(.25)" d="${layer(ground, w, h, 0.5, { eps: 0.35 })}"/></clipPath>`
  defs += line('ag', 0, 300, 0, H, [[0, '#0b1828'], [1, '#070e19']])
  s += `<g clip-path="url(#ld)"><path d="M0 200h1000v386H0z" fill="url(#ag)"/>`
  s += lights(mist, w, h, steps(12, 0.1, 0.86), 'url(#am)', 0.052, { eps: 0.6, least: 22 })
  s += lights(soften(snow, w, h, 1), w, h, steps(8, 0.05, 0.6, 1.2), 'url(#al)', 0.062, { eps: 0.52, least: 12 })
  // Low mist, so the land sinks away behind the message box.
  defs += line('ah', 0, 400, 0, H, [[0, '#0b1523', 0], [0.55, '#0a1420', 0.5], [1, '#08111c', 0.88]])
  s += '<path d="M0 400h1000v186H0z" fill="url(#ah)"/></g>'
  let front = ''
  // The next launch, waiting on its pad with the floodlights on.
  const [x, y] = PAD
  defs += round('pl', x, y - 12, 46, [[0, '#ffe2b0', 0.34], [0.35, '#ffcf8a', 0.12], [1, '#ffcf8a', 0]])
  defs += line('pb', x - 9, 0, x + 9, 0, [[0, '#5d6b80'], [0.45, '#b9c4d2'], [0.75, '#98a5b6'], [1, '#4f5c70']])
  const beam = (to, w2) => `M${f1(x + to * 0.5)} ${y}L${f1(x + to - w2)} ${y - 62}h${w2 * 2}z`
  defs += line('pw', 0, y - 62, 0, y, [[0, '#cfe4ff', 0], [1, '#cfe4ff', 0.2]])
  front += '<g class="low" opacity=".42">'
  front += `<path d="${beam(-34, 7)}${beam(30, 6)}" fill="url(#pw)"/><circle cx="${x}" cy="${y - 12}" r="46" fill="url(#pl)"/>`
  const lattice = Array.from({ length: 8 }, (_, i) => `M${x + 9} ${f1(y - i * 4.4)}l4-4.400M${x + 13} ${f1(y - i * 4.4)}l-4-4.400`).join('').replaceAll('4.400', '4.4')
  front += `<path d="M${x + 9} ${y}v-38h4v38${lattice}M${x + 9} ${y - 30}h-5M${x + 9} ${y - 17}h-3" fill="none" stroke="#7d5a4c" stroke-width=".7"/><circle cx="${x + 11}" cy="${y - 39.5}" r="1.1" fill="#ff6b5c"/>`
  front += `<path d="M${x - 14} ${y}h30l3 5h-36z" fill="#0a121d"/><g fill="url(#pb)"><path d="M${x - 3} ${y - 1}v-26c0-5 1.300-8 3-10 1.700 2 3 5 3 10v26z"/><path d="M${x - 6.4} ${y - 1}v-16c0-2.500.700-4 1.500-5 .8 1 1.500 2.500 1.500 5v16zM${x + 3.4} ${y - 1}v-16c0-2.500.700-4 1.500-5 .8 1 1.500 2.500 1.500 5v16z"/></g>`.replace(/(\.\d)00/g, '$1')
  front += `<path d="M${x - 3} ${y - 24}h6" stroke="#e0b23a" stroke-width="1"/><path d="M${x - 3} ${y - 22.8}h6" stroke="#22b8a0" stroke-width="1"/><path d="M${x - 3} ${y - 21.6}h6" stroke="#2f7fd0" stroke-width="1"/><path d="M${x - 6.4} ${y - 1}l-2.200 0 2.200-6zM${x + 6.4} ${y - 1}l2.200 0-2.200-6z" fill="#b5492c"/>`.replaceAll('.200', '.2')
  front += '</g>'
  return { defs, rest: s, glow, front }
}

// ----------------------------------------------------------------- Ultraviolet
const norm = v => { const l = Math.hypot(...v); return v.map(n => n / l) }
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
/** How much of the ring there is, by distance from the planet's middle in its own widths. */
const ringAt = (() => {
  const n = noiser(77)
  return r => {
    if (r < 1.24 || r > 2.28) return 0
    const inner = smooth(1.24, 1.5, r) * 0.42, mid = smooth(1.5, 1.56, r) * 0.55
    const gap = 1 - 0.93 * smooth(1.93, 1.945, r) * smooth(2.025, 2.01, r)
    const grain = 0.62 + 0.38 * cloud(n, r * 34, 2.5, 3) + 0.3 * (cloud(n, r * 9, 8.5, 2) - 0.5)
    return clamp((inner + mid) * gap * grain * smooth(2.28, 2.25, r) * (r > 2.02 ? 0.72 : 1))
  }
})()

function violet() {
  let defs = '', s = '', glow = ''
  const w = W, h = H, X = 318, Y = 402, R = 212, ROLL = -0.36, TILT = 0.2
  defs += line('v0', 0, H, W, 0, [[0, '#150a2b'], [0.5, '#1a0f36'], [1, '#120a26']])
  s += fill('v0')
  // The nebula: folded clouds of light with dark lanes through them.
  const n = noiser(5), m = noiser(9)
  const neb = new Float32Array(w * h), rose = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / 210, v = y / 210
    const a = cloud(n, u, v, 4), b = cloud(n, u + 5.2, v + 1.3, 4)
    const c = cloud(n, u + 2.6 * a, v + 2.6 * b, 5), d = 1 - Math.abs(2 * cloud(m, u * 1.1 + 3.2 * c, v * 1.1 + a * 2.6, 6) - 1) * 2.1
    // a river of it from the lower left to the upper right
    const t = (y - (560 - x * 0.62)) / 210, river = Math.exp(-t * t * 1.1)
    const lane = smooth(0.42, 0.6, cloud(m, u * 2.1 + 2 * b, v * 2.1 + 2 * c + 7, 5))
    neb[y * w + x] = river * (0.16 + 1.3 * smooth(0.1, 0.98, d)) * (0.35 + 0.65 * lane)
    rose[y * w + x] = river * smooth(0.46, 0.78, c) * smooth(0.25, 0.95, d) * (0.4 + 0.6 * lane)
  }
  const nebStops = ['#3a49c8', '#5a45d6', '#8b4be0', '#b04bd0', '#6a5cf0', '#3f7ae0']
  defs += line('vn', 0, 0, 4000, 0, nebStops.map((p, i) => [i / 5, p]))
  defs += line('vr', 0, 0, 4000, 0, [[0, '#ff5aa8'], [0.6, '#e85ad0'], [1, '#ff7ab0']])
  s += lights(soften(neb, w, h, 2), w, h, steps(12, 0.07, 1.0), 'url(#vn)', 0.048, { eps: 0.95, least: 90 })
  s += lights(soften(rose, w, h, 2), w, h, steps(6, 0.06, 0.6), 'url(#vr)', 0.042, { eps: 0.95, least: 90 })
  s += stars(31, 170, ['#e6dcff', '#ffffff', '#ffd6f0', '#bcd0ff'], (x, y) => { const t = (y - (560 - x * 0.62)) / 210; return 0.25 + 0.75 * Math.exp(-t * t) })
  // The planet: a ball lit from the right, its bands bent round it, the ring's shadow across its face.
  const axis = norm([Math.sin(-ROLL) * -1 * Math.sqrt(1 - TILT * TILT), Math.cos(ROLL) * Math.sqrt(1 - TILT * TILT), TILT]), sun = norm([0.78, 0.36, 0.3])
  const ball = new Float32Array(w * h), warm = new Float32Array(w * h)
  const g = noiser(23)
  const east = norm([axis[1], -axis[0], 0]), third = [axis[1] * east[2] - axis[2] * east[1], axis[2] * east[0] - axis[0] * east[2], axis[0] * east[1] - axis[1] * east[0]]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = (x + 0.5 - X) / R, b = -(y + 0.5 - Y) / R
    const q = Math.hypot(a, b)
    if (q > 1.03) continue
    if (q > 0.999) { a *= 0.999 / q; b *= 0.999 / q }
    const p = [a, b, Math.sqrt(1 - Math.min(0.998, a * a + b * b))]
    const lat = dot(p, axis), lon = Math.atan2(dot(p, east), dot(p, third))
    const swirl = cloud(g, lon * 2.2 + 9, lat * 7 + 3, 5) - 0.5, eddy = cloud(g, lon * 5 + swirl * 3, lat * 22 + 40, 4) - 0.5
    const band = cloud(g, 3.1, lat * 5.4 + swirl * 0.5 + 20, 3) * 0.75 + cloud(g, 7.7, lat * 17 + swirl * 1.1 + eddy * 0.5 + 50, 3) * 0.4
    let light = smooth(-0.1, 0.95, dot(p, sun))
    // Toward the sun from here, does the ring stand in the way?
    const k = -lat / dot(sun, axis)
    if (k > 0) { const at = Math.hypot(...p.map((v, i) => v + sun[i] * k)); light *= 1 - 0.85 * ringAt(at) }
    const o = y * w + x
    ball[o] = light * (0.42 + 0.95 * smooth(0.3, 0.85, band)) * (0.62 + 0.38 * p[2])
    warm[o] = light * smooth(0.5, 0.36, band)
  }
  defs += `<clipPath id="vp"><circle cx="${X}" cy="${Y}" r="${R}"/></clipPath>`
  const ringPart = isFront => {
    const N = 64, by = new Map(), k = isFront ? 0 : 1
    for (let i = 0; i < N; i++) {
      const at = lerp(1.24, 2.28, i / N), to = lerp(1.24, 2.28, (i + 1.04) / N), a = Math.round(ringAt((at + to) / 2) * 25) / 25
      if (a < 0.04) continue
      const [o, q] = [to * R, at * R]
      by.set(a, (by.get(a) ?? '') + `M${f1(-o)} 0A${f1(o)} ${f1(o * TILT)} 0 0 ${k} ${f1(o)} 0H${f1(q)}A${f1(q)} ${f1(q * TILT)} 0 0 ${1 - k} ${f1(-q)} 0z`)
    }
    return `<g transform="translate(${X} ${Y}) rotate(${f1((ROLL * 180) / Math.PI)})" fill="url(#${isFront ? 'vf' : 'vb'})">${[...by].map(([a, d]) => `<path d="${d}" opacity="${a}"/>`).join('')}</g>`
  }
  // The planet's shadow falls across the far side of the ring, away from the sun.
  defs += line('vb', -484, 0, 484, 0, [[0, '#6a55b8', 0.42], [0.22, '#6a55b8', 0.36], [0.34, '#1b1038', 0.2], [0.5, '#1b1038', 0.2], [0.7, '#8f78dc', 0.5], [1, '#a48ee6', 0.52]])
  defs += line('vf', -484, 0, 484, 0, [[0, '#6a55b8', 0.42], [0.4, '#7c67cc', 0.5], [0.72, '#9a84e6', 0.56], [1, '#a48ee6', 0.52]])
  s += ringPart(false)
  defs += round('va', X, Y, R * 1.16, [[0, '#8a5cff', 0], [0.845, '#8a5cff', 0], [0.862, '#a98bff', 0.34], [0.9, '#8a5cff', 0.12], [1, '#8a5cff', 0]])
  defs += line('vm', X - R * 0.2, Y + R * 0.1, X + R, Y - R * 0.45, [[0, '#fff', 0], [1, '#fff', 1]])
  defs += `<mask id="vl"><rect width="1000" height="586" fill="url(#vm)"/></mask>`
  s += `<circle cx="${X}" cy="${Y}" r="${f1(R * 1.16)}" fill="url(#va)" mask="url(#vl)"/><circle cx="${X}" cy="${Y}" r="${R}" fill="#0c0619"/><g clip-path="url(#vp)">`
  defs += line('vc', (X - R) * 4, (Y + R) * 4, (X + R) * 4, (Y - R) * 4, [[0, '#4a35b0'], [0.5, '#7a55e0'], [0.8, '#a884ff'], [1, '#d9c4ff']])
  s += lights(soften(ball, w, h, 1), w, h, steps(18, 0.012, 1.0, 1.35), 'url(#vc)', 0.038, { eps: 0.5, least: 14 })
  s += lights(soften(warm, w, h, 1), w, h, steps(5, 0.14, 0.72), '#ff5cc0', 0.026, { eps: 0.45, least: 12 })
  s += '</g>' + ringPart(true)
  // A moon, a long way off.
  defs += line('vo', 868, 92, 893, 82, [[0, '#0f081f'], [0.45, '#2c1f55'], [1, '#c9b8f4']])
  s += '<circle cx="880" cy="88" r="12.5" fill="url(#vo)" opacity=".75"/>'
  // The sun reaching the ring: lime at its edge as the job gets further.
  defs += line('vg', -480, 0, 480, 0, [[0, '#c9f25a', 0], [0.55, '#c9f25a', 0.05], [0.86, '#d8ff70', 0.5], [1, '#c9f25a', 0.15]])
  const edge = (r, sw, o) => [0, 1].map(k => `<path d="M${f1(-r * R)} 0A${f1(r * R)} ${f1(r * R * TILT)} 0 0 ${k} ${f1(r * R)} 0" stroke-width="${sw}" opacity="${o}"/>`)
  const front = [edge(2.262, 1.3, 0.9)[0], edge(1.93, 1.1, 0.6)[0]].join('')
  const behind = [edge(2.262, 1.1, 0.7)[1], edge(1.93, 0.9, 0.5)[1]].join('')
  glow += `<g transform="translate(${X} ${Y}) rotate(${f1((ROLL * 180) / Math.PI)})" fill="none" stroke="url(#vg)">${front}</g>`
  defs += `<clipPath id="vq"><path d="M0 0h1000v586H0zM${X - R} ${Y}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0-${2 * R} 0z" clip-rule="evenodd"/></clipPath>`
  glow += `<g clip-path="url(#vq)"><g transform="translate(${X} ${Y}) rotate(${f1((ROLL * 180) / Math.PI)})" fill="none" stroke="url(#vg)">${behind}</g></g>`
  defs += round('vh', X + R * 0.86, Y - R * 0.44, 240, [[0, '#c7a6ff', 0.26], [0.4, '#9a6bff', 0.09], [1, '#9a6bff', 0]])
  glow += fill('vh')
  // The gas behind the planet lights up as the job gets further, and its edge with it.
  defs += round('vy', 500, 270, 430, [[0, '#d95cff', 0.3], [0.35, '#a04dff', 0.2], [0.7, '#5b4dff', 0.09], [1, '#5b4dff', 0]])
  defs += round('vz', 880, 90, 300, [[0, '#6f7bff', 0.3], [0.5, '#6a5cff', 0.12], [1, '#6a5cff', 0]])
  glow = fill('vy') + fill('vz') + glow
  return { defs, rest: s, glow }
}

// --------------------------------------------------------------------- Sunrise
function sunrise() {
  let defs = '', s = '', glow = ''
  const w = W, h = H, SUN = 262, LINE = 352
  defs += down('s0', [[0, '#170c1c'], [0.28, '#291229'], [0.44, '#41162f'], [0.55, '#5e2236'], [0.605, '#6e2c30'], [1, '#4a1a30']])
  s += fill('s0')
  // High thin cloud, lit from underneath.
  const n = noiser(15), high = new Float32Array(w * h)
  for (let y = 0; y < LINE; y++) for (let x = 0; x < w; x++) {
    const far = 40 / (LINE + 26 - y), u = (x - 420) * far * 0.09, v = far * 26
    const a = cloud(n, u * 0.7, v * 0.9, 4), c = cloud(n, u * 1.2 + a * 2.2, v * 2.4 + a * 1.6 + 5, 6)
    high[y * w + x] = smooth(0.46, 0.82, c) * smooth(0, 70, y) * smooth(LINE, LINE - 40, y) * (0.45 + 0.55 * Math.exp(-(((x - SUN) / 520) ** 2)))
  }
  defs += round('sc', SUN * 4, LINE * 4, 3000, [[0, '#ffb070'], [0.3, '#ff7a62'], [0.65, '#c4447a'], [1, '#6c2c70']])
  s += lights(soften(high, w, h, 2), w, h, steps(8, 0.07, 0.7), 'url(#sc)', 0.044, { eps: 0.75, least: 46 })
  defs += round('sg', SUN, LINE, 470, [[0, '#ffb46a', 0.3], [0.1, '#ff8a4c', 0.2], [0.35, '#e8504f', 0.09], [1, '#c43a5c', 0]], ` gradientTransform="translate(0 ${LINE * 0.45}) scale(1 .55)"`)
  s += fill('sg')
  // The sea of clouds under us, the sun just below its far edge.
  const top = 250, rows = h - top
  const c = cloudSea({ w, h, top, rows, horizon: LINE - 6, fov: 0.42, eye: 0.17, sun: [-0.36, 0.17, 0.55], seed: 4, scale: 3.2, tall: 0.1 })
  const lit = new Float32Array(w * rows), shade = new Float32Array(w * rows)
  for (let i = 0; i < w * rows; i++) {
    const x = i % w, near = Math.exp(-(((x - SUN) / 460) ** 2)), m = 1 - Math.exp(-c.far[i] * 0.55)
    lit[i] = c.lit[i] * (0.5 + 0.5 * near) * (1 - 0.35 * m)
    shade[i] = 0.7 * c.sky[i] * (1 - m) + 0.75 * m
  }
  const sea = soften(c.cover, w, rows, 1)
  for (let x = 0; x < w; x++) for (let y = rows - 2; y >= 0; y--) { const o = y * w + x; if (c.cover[o] < 0.6) { lit[o] = lit[o + w]; shade[o] = shade[o + w] } }
  const at = { y: top }
  defs += `<clipPath id="sl"><path transform="scale(.25)" d="${layer(sea, w, rows, 0.5, { eps: 0.4, least: 30, ...at })}"/></clipPath>`
  defs += line('sd', 0, LINE - 20, 0, h, [[0, '#3a1535'], [0.4, '#22102b'], [1, '#140919']])
  defs += round('sh', SUN * 4, LINE * 4, 2700, [[0, '#d8684e'], [0.35, '#a83e58'], [0.7, '#6c2f70'], [1, '#452a66']])
  defs += round('sk', SUN * 4, LINE * 4, 3000, [[0, '#ffb878'], [0.25, '#ff8a5c'], [0.6, '#de5a84'], [1, '#8e52b0']])
  s += `<g clip-path="url(#sl)"><path d="M0 200h1000v386H0z" fill="url(#sd)"/>`
  s += lights(soften(shade, w, rows, 2), w, rows, steps(6, 0.16, 0.7), 'url(#sh)', 0.05, { eps: 0.8, least: 60, ...at })
  s += lights(soften(lit, w, rows, 1), w, rows, steps(12, 0.05, 0.78, 1.1), 'url(#sk)', 0.04, { eps: 0.6, least: 22, ...at })
  defs += line('sf', 0, 430, 0, h, [[0, '#170a1b', 0], [1, '#170a1b', 0.8]])
  s += '<path d="M0 430h1000v156H0z" fill="url(#sf)"/></g>'
  // As the job gets further the sun nears the edge: first its edge, then the whole sky.
  defs += round('su', SUN, LINE + 14, 330, [[0, '#ffc27a', 0.36], [0.12, '#ff9a55', 0.26], [0.34, '#ff6f48', 0.12], [1, '#ff5a50', 0]], ` gradientTransform="translate(0 ${(LINE + 14) * 0.5}) scale(1 .5)"`)
  defs += round('sy', 420, LINE + 30, 640, [[0, '#ff8a5c', 0.17], [0.5, '#d8508a', 0.07], [1, '#d8508a', 0]])
  glow += `${fill('su')}${fill('sy')}`
  return { defs, rest: s, glow }
}

// ----------------------------------------------------------------- write it out
const DRAW = { atlas, violet, sunrise }
export const still = name => DRAW[name]()
/** Each world in its own process: the clouds alone take a quarter of a minute. */
const inParallel = async () => {
  const run = promisify(execFile), here = fileURLToPath(import.meta.url)
  const out = await Promise.all(Object.keys(DRAW).map(k => run(process.execPath, [here, '--one', k], { maxBuffer: 1e8 })))
  return Object.fromEntries(Object.keys(DRAW).map((k, i) => [k, JSON.parse(out[i].stdout)]))
}

if (process.argv[2] === '--one') process.stdout.write(JSON.stringify(still(process.argv[3])))
else if (process.argv[1]?.endsWith('stills.mjs')) {
  const all = await inParallel()
  for (const [k, v] of Object.entries(all)) console.log(k, 'defs', v.defs.length, 'rest', v.rest.length, 'glow', v.glow.length)
  if (!process.argv.includes('--dry')) {
    const q = v => `'${v.replaceAll("'", "\\'")}'`
    writeFileSync(new URL('../hooks/stills.ts', import.meta.url), `// Made by art/stills.mjs: change that and run it again.\nexport const STILLS = {\n${Object.entries(all).map(([k, v]) => `  ${k}: {\n    rest: ${q(`<defs>${v.defs}</defs>${v.rest}`)},\n    glow: ${q(v.glow)},\n    front: ${q(v.front ?? '')},\n  },`).join('\n')}\n} as const\n`)
  }
}
