// Made from art/bug.glsl by art/build.mjs: change that file, then run it.
import { abs, atan, buffer, clamp, cos, dot, exp, floor, fract, length, max, mix, mod, picture, shader, shapes, sin, size, smoothstep, step, time, values, vec2, vec3, vec4 } from 'claude-code/shader'

// A bug: something blows up where the work was. A planet (0, Career Atlas), a
// star (1, Ultraviolet) or a strike on the horizon (2, Sunrise). It is see
// through, so the background of the skin stays under it.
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

const set = values({ kind: [0, 2], x: [0, 1000], y: [0, 586], wide: [1, 100] })
function ss(a: number, b: number, v: number): number {
  return smoothstep(a, b, v)
}

function puff(p: vec2): number {
  return 0.6 * (1 - abs(2 * cloud.sample(vec2(p / 8)).x - 1)) + 0.4 * (1 - abs(2 * cloud.sample(vec2(p / 4 + 0.31)).y - 1))
}

function burn(h: number): vec3 {
  let v = clamp(h, 0, 1.6)
  let c = mix(vec3(0.1, 0.008, 0.004), vec3(0.85, 0.13, 0.02), ss(0, 0.38, v))
  c = mix(c, vec3(1.5, 0.55, 0.09), ss(0.3, 0.68, v))
  c = mix(c, vec3(1.9, 1.25, 0.5), ss(0.62, 0.95, v))
  return mix(c, vec3(2.3, 2.2, 2.1), ss(0.95, 1.35, v))
}

// The background picture is 1000 by 586 and covers the window from the bottom
// middle; the map slides to stay in view (FIT in hooks/scene.ts: keep the two the same).
function unit(): number {
  return max(size.x / 1000, size.y / 586) / size.y
}

function place(): vec2 {
  let A = size.x / size.y, a = clamp(floor(A * 20) / 20, 0.4, 2.8), side = max(0, 500 - 293 * a), top = set.kind > 1.5 ? 0 : 0.5 * max(0, 586 - 1000 / a)
  return vec2(A * 0.5 + (set.x - 500 + side) * unit(), 1 + (set.y + top - 586) * unit())
}

function since(): number {
  return time - (set.kind > 1.5 ? 0.5 : 0)
}

const show = picture(({ uv: uv }) => {
  let t = since(), R = set.wide * unit()
  let p = vec2(uv.x * size.x / size.y, 1 - uv.y), b = place(), q = vec2(p - b)
  let c = vec3(0)
  let al = 0
  if (t < 0) {
    let k = vec2(0.34, -1.05), a = vec2(b + k * (-t / 0.5)), d = vec2(p - a)
    let u = clamp(dot(d, k) / dot(k, k) / 0.55, 0, 1), sd = length(d - k * 0.55 * u), g = length(d), f = 1 - clamp(g / 0.6, 0, 1)
    c = vec3(vec3(2.34, 1.1, 0.39) * exp(-sd * 150 / (0.4 + f * 0.6)) * f + vec3(2.2, 1.9, 1.4) * (0.00035 / (g * g + 0.0001)) + vec3(0.7, 0.245, 0.07) * exp(-g * 9) + vec3(0.35, 0.14, 0.042) * exp(-sd * 26) * f)
    c = vec3(c * step(p.y, b.y + 0.02))
  } else {
    let r = length(q) / R, an = atan(q.y, q.x), gr = 1 - exp(-t * 6), rad = 3.1 * gr + 0.5 * t
    if (r < rad * 1.9 + 0.5) {
      let n = puff(vec2(q / R * 1.15 / (0.45 + gr) + vec2(20, 20 + t * 0.5))), m = fbm(vec2(q / R * 2.6 / (0.5 + gr) - t * 0.7 + n + 30))
      let body = ss(1, 0.35, r / rad + (0.62 - n) * 1.05) * ss(1.5, 0.55, t), heat = 1.5 * exp(-t * 1.9) * (1.25 - r / rad * 0.75) + (m - 0.5) * 0.9 * exp(-t)
      c = vec3(mix(vec3(0.1, 0.085, 0.1) * (0.6 + n), burn(heat), ss(0.12, 0.5, heat)) * body)
      al = body
    }
    c = vec3(c + vec3(2.4, 2, 1.5) * exp(-r * r * 0.35 - t * 9) * ss(0, 0.05, t) + vec3(0.7, 0.252, 0.084) * exp(-r * 0.42 - t * 3))
    let e = vec2(set.kind > 1.5 ? q * vec2(1, 13) : vec2(0.94 * q.x - 0.34 * q.y, (0.34 * q.x + 0.94 * q.y) * 4.2))
    let er = length(e) / R, rr = 13 * (1 - exp(-t * 2.1)), w = 0.16 + t * 0.5, z = (er - rr) / w
    let ring = (exp(-z * z) + 0.45 * exp(-max(0, rr - er) * 1.1) * step(er, rr)) * (0.55 + 0.75 * fbm(vec2(an * 5 + 40, er * 0.8 - t + 20))) * exp(-t * 2.1) * ss(0, 0.05, t)
    c = vec3(c + mix(vec3(1.75, 0.625, 0.2), vec3(1.875, 1.625, 1.25), exp(-z * z * 2.56)) * ring)
    if (set.kind > 0.5 && set.kind < 1.5) {
      c = vec3(c.bgr * vec3(0.95, 0.75, 1.1) + vec3(0.28, 0.02, 0.3) * c.r + vec3(0.495, 0.855, 0.045) * ring)
    }
    if (set.kind > 1.5) {
      let gd = ss(0.012, -0.012, p.y - b.y - 0.008)
      c = vec3(c * mix(0.28, 1, gd))
      al *= gd
    }
  }
  c = vec3(1 - exp(-max(c, 0) * 1.35))
  return vec4(vec4(c, clamp(max(al, max(c.r, max(c.g, c.b))), 0, 1)) * ss(2.7, 1.9, t))
})

// Pieces thrown out, each in its own box: where it is, and which way it goes.
function bit(n: number): vec4 {
  let t = max(since(), 0), a = h1(n + 0.3) * 6.283, v = 3 + 9 * h1(n + 9), d = v * (1 - exp(-t * 2.6))
  return vec4(cos(a), sin(a), d, (0.25 + v * 0.16) * exp(-t * 2.2) + 0.03)
}

function bitsBox(n: number): vec4 {
  let k = bit(n)
  let t = since(), R = set.wide * unit(), A = size.x / size.y
  let c = vec2(place() + (k.xy * (k.z - k.w * 0.5) + vec2(0, t * t * 0.9)) * R), r = vec2((abs(k.xy) * k.w * 0.5 + 0.12) * R)
  return t < 0 || t > 1.4 ? vec4(0) : vec4((c.x - r.x) / A, 1 - c.y - r.y, (c.x + r.x) / A, 1 - c.y + r.y)
}
function bitsInk(uv: vec2, n: number): vec4 {
  let k = bit(n)
  let t = since(), R = set.wide * unit()
  let b = place(), p = vec2(uv.x * size.x / size.y, 1 - uv.y), z = vec2((p - b) / R - vec2(0, t * t * 0.9))
  let along = dot(z, k.xy), off = abs(dot(z, vec2(-k.y, k.x))), s = ss(0.075, 0, off) * ss(k.z - k.w, k.z, along) * step(along, k.z) * ss(1.35, 0.3, t) * (1 - 0.5 * h1(n + 4)) * (set.kind > 1.5 ? step(p.y, b.y + 0.012) : 1)
  let c = set.kind > 0.5 && set.kind < 1.5 ? vec3(1.1, 1.3, 1.9) : vec3(1.9, 0.95, 0.35)
  return vec4(1 - exp(-c * s * 1.35), 0)
}
const bits = shapes(
  { count: 4, draw: 'strip', instances: 44, cover: 0.12, blend: 'add' },
  (v, n) => {
    const b = bitsBox(n)
    return { at: vec2(vec2(mix(b.x, b.z, mod(v, 2)), mix(b.y, b.w, step(1.5, v))) * 2 - 1), a: vec4(n) }
  },
  ({ uv, a }) => bitsInk(uv, a.x),
)

export default shader({ fps: 60, passes: [grain, cloud, show, bits] })
