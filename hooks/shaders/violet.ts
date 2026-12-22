// Made from art/violet.glsl by art/build.mjs: change that file, then run it.
import { abs, atan, buffer, clamp, composer, cos, dot, exp, floor, fract, length, max, min, mix, mod, normalize, picture, pow, shader, shapes, sin, size, smoothstep, sqrt, step, time, vec2, vec3, vec4 } from 'claude-code/shader'

// Ultraviolet ships: a ship whips round a black hole and is flung out as it fires.
// Light bends round the hole, and that never changes, so the bending is worked
// out once. Each frame only colors what each bent ray hits.
function h1(n: number): number {
  return fract(sin(n * 127.1) * 43758.5453)
}

function h2(q: vec2): number {
  let p = vec2(fract(q * vec2(123.34, 456.21)))
  p = vec2(p + dot(p, p + 45.32))
  return fract(p.x * p.y)
}

// Random numbers. The green lane is the red one moved, so one read gives two layers.
const grain = buffer({ size: [256, 256], once: true, wrap: 'repeat' }, ({ uv: uv }) => {
  let c = vec2(floor(uv * 256))
  let b = vec2(mod(c - vec2(37, 239) + 256, 256))
  return vec4(h2(vec2(c + 0.5)), h2(vec2(b + 0.5)), 0, 1)
})

// Smooth noise, one read.
function ns(p: vec2): number {
  let i = floor(p), f = fract(p)
  f = vec2(f * f * (3 - 2 * f))
  return grain.sample(vec2((i + f + 0.5) / 256)).x
}

function octaves(p: vec2, n: number): number {
  let s = 0, a = 0.5, k = n
  for (let i = 0; i < 5; i++) {
    let q = vec2(p * k), c = floor(q), f = fract(q)
    f = vec2(f * f * (3 - 2 * f))
    let o = i * 31
    s += a * mix(mix(h2(vec2(mod(c, k) + o)), h2(vec2(mod(c + vec2(1, 0), k) + o)), f.x), mix(h2(vec2(mod(c + vec2(0, 1), k) + o)), h2(vec2(mod(c + 1, k) + o)), f.x), f.y)
    a *= 0.5
    k *= 2
  }
  return s
}

// Five layers of noise worked out once, so a scene reads them in one go.
const cloud = buffer({ size: [256, 256], once: true, wrap: 'repeat' }, ({ uv: uv }) => {
  return vec4(octaves(uv, 8), octaves(vec2(uv + 0.37), 8), 0, 1)
})

function fbm(p: vec2): number {
  return cloud.sample(vec2(p / 8)).x
}

function ss(a: number, b: number, x: number): number {
  return smoothstep(a, b, x)
}

function shown(): number {
  return ss(0, 0.5, time) * ss(8.35, 7.6, time)
}

// The part of the window the chat fills, left to right, 0 to 1. The prompt box
// sits in its middle, so where the two ends do not add up, a panel is open
// beside the chat, solid, and the scene keeps clear of it.
function pane(): vec2 {
  let l = composer.x + composer.z - 1
  return l < -0.02 ? vec2(composer.x - 0.01, composer.z + 0.01) : vec2(max(l, 0), 1)
}

function across(k: number, A: number): number {
  let p = pane()
  return mix(p.x, p.y, k) * A
}

// Where the scene's main thing stands: beside the words if there is room, else behind them.
function spotX(A: number): number {
  let r = composer.z, room = pane().y - r
  return A < 0.9 ? 0.5 * A : r > 0.3 && room > 0.12 ? min((r + 1) * 0.5, 0.9) * A : across(0.76, A)
}

function hole(): vec2 {
  return vec2(spotX(size.x / size.y), 0.4)
}

function lean(q: vec2): vec2 {
  return vec2(0.965 * q.x - 0.26 * q.y, 0.26 * q.x + 0.965 * q.y)
}

// Follows one ray past the hole. Keeps where it first (or next) meets the disk,
// how it leaves, and whether it falls in.
function bend(uv: vec2, which: number): vec4 {
  let A = size.x / size.y
  let k = vec2(lean(vec2(vec2(uv.x * A, 1 - uv.y) - hole())) * 2.05)
  let x = vec3(0, 2.05, -11.8), v = normalize(vec3(k.x, -0.17116 - k.y * 0.98524, 0.98524 - k.y * 0.17116))
  let L = vec3(x.y * v.z - x.z * v.y, x.z * v.x - x.x * v.z, x.x * v.y - x.y * v.x)
  let hh = dot(L, L), hits = 0, fell = 0, out1 = 0
  let hit = vec2(0), other = vec2(0)
  for (let i = 0; i < 64; i++) {
    let r2 = dot(x, x), r = sqrt(r2)
    if (r < 1.02) {
      fell = 1
    }
    if (r > 15 && dot(x, v) > 0) {
      out1 = 1
    }
    if (fell < 0.5 && out1 < 0.5) {
      let dt1 = clamp((r - 0.55) * 0.24, 0.09, 2.2)
      v = vec3(v - 1.5 * hh * x / (r2 * r2 * r) * dt1)
      let n = vec3(x + v * dt1)
      if (n.y * x.y < 0) {
        let h = mix(x, n, x.y / (x.y - n.y))
        let d = length(h.xz)
        if (d > 2.6 && d < 14) {
          hits += 1
          if (hits < 1.5) {
            hit = h.xz
          } else {
            if (hits < 2.5) {
              other = h.xz
            }
          }
        }
      }
      x = n
    }
  }
  v = normalize(v)
  let ahead = dot(v, vec3(0, -0.17116, 0.98524))
  let away = vec2(ahead > 0.04 ? vec2(v.x, v.y * 0.98524 + v.z * 0.17116) / ahead : v.xz * 3 + 20)
  return which < 0.5 ? vec4(hit, other) : vec4(away, fell, 1)
}

const disk = buffer({ float: 16, once: true, filter: 'nearest' }, ({ uv: uv }) => {
  return bend(uv, 0)
})

const rays = buffer({ float: 16, once: true, filter: 'nearest' }, ({ uv: uv }) => {
  return bend(uv, 1)
})

// The glowing disk where a ray meets it: color, and how solid.
function glow(h: vec2): vec4 {
  let d = length(h)
  if (d < 2.7) {
    return vec4(0)
  }
  let turn1 = atan(h.y, h.x) + time * 5.2 / (d * sqrt(d)) + 2
  let u = vec2(cos(turn1), sin(turn1))
  let n = 0.62 * fbm(vec2(u * d * 0.62 + d * 1.1 + 24)) + 0.38 * fbm(vec2(d * 2.2 + 8, 8 + 2.5 * u.x)) + 0.1 * u.y * (ns(vec2(u * d * 3 + 60)) - 0.5)
  let hot = pow(3.2 / d, 1.55), dop = 1 - 0.62 * (h.x / d) * sqrt(3 / d), den = ss(2.7, 3.3, d) * ss(13.5, 5, d) * ss(0.28, 0.8, n)
  let c = mix(vec3(0.3, 0.045, 0.85), vec3(0.95, 0.38, 1.35), ss(0.12, 0.45, hot))
  c = mix(c, vec3(1.5, 1.35, 1.75), ss(0.45, 0.95, hot))
  c = mix(c, vec3(0.55, 1.5, 0.18), 0.3 * ss(0.62, 0.8, n) * ss(0.75, 0.3, hot))
  return vec4(c * (0.35 + 2.7 * hot) * dop * dop * 1.35, den)
}

function ship(a: number): vec2 {
  let u = clamp((a - 1.2) / 2.7, 0, 1), th = 3.35 + u * u * 11.4, r = mix(1.75, 0.235, pow(u, 0.62))
  let q = vec2(vec2(cos(th), sin(th) * 0.36) * r)
  q = vec2(0.965 * q.x + 0.26 * q.y, -0.26 * q.x + 0.965 * q.y)
  let v = max(a - 3.9, 0)
  return vec2(q + vec2(-1.25, -0.42) * (v * 0.35 + v * v * 2.4))
}

function line(p: vec2, a: vec2, b: vec2): number {
  let d = vec2(b - a)
  return length(p - a - d * clamp(dot(p - a, d) / max(dot(d, d), 0.000001), 0, 1))
}

function tone(c: vec3): vec3 {
  return vec3(pow(1 - exp(-max(c, 0) * 1.3), vec3(0.9)))
}

const show = picture(({ uv: uv }) => {
  let A = size.x / size.y, on = ss(0.35, 1.9, time) * ss(7.6, 6.4, time), since = time - 3.92
  let q = vec2(vec2(uv.x * A, 1 - uv.y) - hole())
  let r0 = length(q)
  let hits = disk.sample(uv), ray = rays.sample(uv), a = glow(hits.xy), b = glow(hits.zw)
  let c = vec3(0)
  if (ray.z < 0.5) {
    let u = ray.xy
    for (let k = 0; k < 2; k++) {
      let g = vec2(u * (k === 0 ? 17 : 35) + 100), i = floor(g), f = vec2(fract(g) - 0.5)
      let h = grain.sample(vec2((i + 0.5) / 256)), o = grain.sample(vec2((i + vec2(91.5, 57.5)) / 256))
      c = vec3(c + mix(vec3(0.75, 0.7, 1), vec3(1, 0.95, 0.9), h.y) * ss(0.11, 0, length(f - (o.xy - 0.5) * 0.7)) * step(0.84, h.x) * (0.3 + 0.9 * o.x))
    }
    let n = fbm(vec2(u * vec2(0.62, 0.7) + 11)), m = fbm(vec2(u * 1.4 + n * 2 + 30))
    c = vec3(c + mix(vec3(0.03, 0.012, 0.075), vec3(0.22, 0.05, 0.36), ss(0.35, 0.8, n)) * (0.35 + m) * 0.75 + vec3(0.02, 0.05, 0.22) * ss(0.5, 0.8, m) * 0.5)
  }
  let bs = b.a * on, as = a.a * on
  c = vec3(c * (1 - bs * 0.72) + b.rgb * bs)
  c = vec3(c * (1 - as * 0.72) + a.rgb * as)
  c = vec3(c + vec3(0.42, 0.14, 0.85) * on * 0.16 * exp(-r0 * 3))
  if (since > 0) {
    let z = r0 - since * 1.15
    c = vec3(c + vec3(0.75, 0.6, 1.4) * exp(-z * z * 2600) * exp(-since * 2) * 0.9 + vec3(0.5, 0.9, 0.2) * exp(min(z, 0) * 16) * step(z, 0) * exp(-since * 2.4) * 0.28)
  }
  return vec4(vec4(tone(c), 1) * shown())
})

function around(c: vec2, r: vec2): vec4 {
  let A = size.x / size.y
  return vec4((c.x - r.x) / A, 1 - c.y - r.y, (c.x + r.x) / A, 1 - c.y + r.y)
}

function beamsBox(n: number): vec4 {
  return time < 3.8 || time > 6.2 ? vec4(0) : around(hole(), vec2(0.4, 1.1))
}
function beamsInk(uv: vec2, n: number): vec4 {
  let q = lean(vec2(vec2(uv.x * size.x / size.y, 1 - uv.y) - hole()))
  let jet = ss(3.86, 4.02, time) * ss(6.1, 4.6, time), ja = abs(q.y), jx = abs(q.x), reach = ss(3.86, 4.25, time) * 2.4, w = 0.007 + ja * 0.035, n1 = fbm(vec2(jx / w * 0.6 + 9, 40 + ja * 5 - time * 5))
  let tip = ss(reach, reach - 0.3, ja) * ss(0.045, 0.1, ja), x = jx / w
  let c = vec3(vec3(1, 1.75, 0.45) * exp(-x * sqrt(x)) * (0.9 + 0.5 * n1) * tip * jet * 1.5 * exp(-ja) + vec3(2) * exp(-x * x * 8.6) * jet * tip * exp(-ja * 0.9))
  c = vec3(c + vec3(0.45, 0.75, 0.18) * jet * exp(-jx * 13 - ja * 2.2) * 0.45 * ss(0.36, 0.2, jx))
  return vec4(tone(c) * shown(), 0)
}
const beams = shapes(
  { count: 4, draw: 'strip', instances: 1, cover: 0.5, blend: 'add' },
  (v, n) => {
    const b = beamsBox(n)
    return { at: vec2(vec2(mix(b.x, b.z, mod(v, 2)), mix(b.y, b.w, step(1.5, v))) * 2 - 1), a: vec4(n) }
  },
  ({ uv, a }) => beamsInk(uv, a.x),
)

function trailBox(n: number): vec4 {
  let a = ship(max(1.2, time - (n - 1) / 32 - 0.01)), b = ship(max(1.2, time - n / 32 - 0.01))
  return time < 1.25 || time > 5.4 ? vec4(0) : around(vec2(hole() + (n < 0.5 ? ship(time) : (a + b) * 0.5)), vec2(n < 0.5 ? vec2(0.16) : abs(a - b) * 0.5 + 0.022))
}
function trailInk(uv: vec2, n: number): vec4 {
  let p = vec2(vec2(uv.x * size.x / size.y, 1 - uv.y) - hole()), s = ship(time)
  let al = ss(1.2, 1.5, time) * ss(5.4, 5, time), u = clamp((time - 1.2) / 2.7, 0, 1), far = step(sin(3.35 + u * u * 11.4), 0) * step(length(s), 0.3) * step(time, 3.9)
  let c = vec3(0)
  if (n < 0.5) {
    let g = length(p - s)
    c = vec3((vec3(1.7, 2.1, 1.1) * (0.00022 / (g * g + 0.00006)) + vec3(0.5, 1, 0.2) * exp(-g * 22) * 0.5) * (1 - far * 0.8) * ss(0.16, 0.06, g))
  } else {
    let d = line(p, ship(max(1.2, time - (n - 1) / 32 - 0.01)), ship(max(1.2, time - n / 32 - 0.01))), f = 1 - n / 20
    c = vec3(vec3(0.75, 1.6, 0.22) * (ss(0.0042 * f + 0.001, 0, d) * 0.8 + 0.05 * ss(0.022, 0, d)) * f * (1 - far * 0.85))
  }
  return vec4(tone(c) * al * shown(), 0)
}
const trail = shapes(
  { count: 4, draw: 'strip', instances: 20, cover: 0.6, blend: 'add' },
  (v, n) => {
    const b = trailBox(n)
    return { at: vec2(vec2(mix(b.x, b.z, mod(v, 2)), mix(b.y, b.w, step(1.5, v))) * 2 - 1), a: vec4(n) }
  },
  ({ uv, a }) => trailInk(uv, a.x),
)

export default shader({ fps: 60, passes: [grain, cloud, disk, rays, show, beams, trail] })
