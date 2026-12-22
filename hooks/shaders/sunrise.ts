// Made from art/sunrise.glsl by art/build.mjs: change that file, then run it.
import { abs, atan, buffer, clamp, composer, dot, exp, floor, fract, length, max, min, mix, mod, normalize, picture, pow, shader, shapes, sign, sin, size, smoothstep, step, time, vec2, vec3, vec4 } from 'claude-code/shader'

// Sunrise ships: dawn seen from orbit, and a rocket whose exhaust opens out
// high up and catches the sun before the ground does.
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

function puff(p: vec2): number {
  return 0.6 * (1 - abs(2 * cloud.sample(vec2(p / 8)).x - 1)) + 0.4 * (1 - abs(2 * cloud.sample(vec2(p / 4 + 0.31)).y - 1))
}

function shown(): number {
  return ss(0, 0.4, time) * ss(8.35, 7.6, time)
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

function sunX(A: number): number {
  return spotX(A)
}

function path(u: number, A: number): vec2 {
  let a = vec2(across(0.085, A), 0.93), b = vec2(across(0.13, A), 0.26), e = vec2(across(0.6, A), -0.3)
  return mix(mix(a, b, u), mix(b, e, u), u)
}

function flown(): number {
  return pow(clamp((time - 1.5) / 5, 0, 1), 1.45) * 1.04
}

function dawnAt(): number {
  return ss(0.4, 4.2, time)
}

function sunUp(): number {
  return mix(-0.1, 0.115, ss(0.6, 5.6, time))
}

function tone(c: vec3): vec3 {
  return vec3(pow(1 - exp(-max(c, 0) * 1.22), vec3(0.92)))
}

function around(c: vec2, r: vec2): vec4 {
  let A = size.x / size.y
  return vec4((c.x - r.x) / A, 1 - c.y - r.y, (c.x + r.x) / A, 1 - c.y + r.y)
}

const show = picture(({ uv: uv }) => {
  let A = size.x / size.y, dawn = dawnAt(), Rp = 2.7, ex = sunX(A), sh = sunUp(), peek = ss(-0.03, 0.03, sh)
  let p = vec2(uv.x * A, 1 - uv.y), pc = vec2(A * 0.5, 0.665 + Rp), sdir = normalize(vec2(ex - pc.x, -Rp)), sun = vec2(pc + sdir * (Rp + sh))
  let hgt = length(p - pc) - Rp, sr = length(p - sun), near = exp(-abs(p.x - sun.x) * 1.25)
  let c = vec3(0.012, 0.006, 0.018)
  if (hgt > 0) {
    for (let k = 0; k < 2; k++) {
      let g = vec2(p * (k === 0 ? 36 : 74) + 9), i = floor(g), f = vec2(fract(g) - 0.5)
      let h = grain.sample(vec2((i + 0.5) / 256)), o = grain.sample(vec2((i + vec2(91.5, 57.5)) / 256))
      c = vec3(c + vec3(1, 0.9, 0.88) * ss(0.1, 0, length(f - (o.xy - 0.5) * 0.7)) * step(0.86, h.x) * (0.25 + 0.75 * h.y) * (1 - dawn * 0.75) * ss(0, 0.12, hgt))
    }
    let a = dawn * (0.16 + 1.25 * near), blue = (hgt - 0.034) / 0.01, cir = fbm(vec2(p.x * 2.6 - time * 0.015, hgt * 26))
    c = vec3(c + vec3(0.138, 0.0575, 0.391) * exp(-hgt * 4.6) * a + vec3(0.76, 0.095, 0.285) * exp(-hgt * 11) * a + vec3(1.875, 0.525, 0.125) * exp(-hgt * 27) * a + vec3(2.55, 1.725, 0.825) * exp(-hgt * 95) * a)
    c = vec3(c + vec3(0.055, 0.154, 0.341) * exp(-blue * blue) * a + vec3(0.715, 0.198, 0.132) * ss(0.52, 0.82, cir) * exp(-hgt * 9) * near * dawn)
  } else {
    let dp = -hgt, z = 1 / (dp + 0.17), n = 0
    let g = vec2((p.x - A * 0.5) * z * 1.05, z * 1.5 + time * 0.03)
    n = fbm(vec2(g * 1.25))
    let m = puff(vec2(g * 2.1 + n * 1.6)), m2 = puff(vec2((g + vec2(-0.1 * sign(p.x - sun.x), 0.16)) * 2.1 + n * 1.6)), fine = ss(0, 0.11, dp)
    let ed = mix(0.55, clamp((m - m2) * 2.4 + 0.35, 0, 1.5), fine), cl = mix(0.55, ss(0.5, 0.78, m * 0.62 + n * 0.52), fine), md = mix(0.5, m, fine)
    let sl = dawn * exp(-abs(p.x - sun.x) * 1.15 - dp * 3.6) * (0.35 + 0.65 * peek), gx = (p.x - sun.x) / (0.045 + dp * 0.42)
    let sea = vec3(mix(vec3(0.018, 0.01, 0.032), vec3(0.1, 0.028, 0.075), dawn) + vec3(1.785, 0.651, 0.21) * exp(-gx * gx - dp * 4.2) * (0.4 + 1.1 * fbm(vec2(p.x * 46, dp * 150 - time * 0.7))) * peek)
    let cld = vec3(mix(vec3(0.05, 0.028, 0.07), vec3(0.2, 0.085, 0.15), dawn) * (0.5 + md) + vec3(2.125, 0.625, 0.25) * ed * sl + vec3(0.308, 0.062, 0.09) * sl)
    c = mix(sea, cld, cl * 0.94)
    let cg = vec2(g * 17 + 40), ci = floor(cg)
    let city = step(0.8, grain.sample(vec2((ci + 0.5) / 256)).x) * ss(0.46, 0, length(fract(cg) - 0.5)) * ss(0.52, 0.72, fbm(vec2(g * 2.7 + 9)))
    c = vec3(c + vec3(1.84, 1.09, 0.414) * city * (1 - cl) * (1 - dawn * 0.82) * ss(0, 0.05, dp) + vec3(1.65, 0.495, 0.154) * exp(-dp * 60) * dawn * near)
  }
  let fl = (time - 2.9) / 0.42, flare = peek * (1 + 1.5 * exp(-fl * fl))
  let gd = vec2(p - pc - sdir * (Rp + max(sh, 0.004)))
  let gr = length(gd), an = atan(gd.y, gd.x), ray = pow(0.5 + 0.5 * sin(an * 9 + 1), 9) + 0.6 * pow(0.5 + 0.5 * sin(an * 14 + 2.3), 15)
  c = vec3(c + vec3(3.2, 2.2, 1.1) * ss(0.05, 0.036, sr) * ss(-0.004, 0.006, hgt))
  c = vec3(c + vec3(1.7, 0.95, 0.42) * (0.0026 / (gr * gr + 0.0045)) * flare + vec3(0.4, 0.12, 0.064) * exp(-gr * 2.6) * flare + vec3(1.125, 0.465, 0.225) * exp(-abs(gd.y) * 170 - abs(gd.x) * 2.1) * flare + vec3(0.42, 0.225, 0.108) * ray * exp(-gr * 6.5) * flare)
  let g0 = length((p - path(0, A)) * vec2(1, 1.5))
  c = vec3(c + vec3(2.4, 1.05, 0.35) * exp(-g0 * 12) * ss(1.4, 1.75, time) * exp(-max(0, time - 1.8) * 1.1))
  return vec4(vec4(clamp(tone(c) + (h2(vec2(uv * size + 0.5)) - 0.5) * 0.01, 0, 1), 1) * shown())
})

function line(p: vec2, a: vec2, b: vec2): number {
  let d = vec2(b - a)
  return length(p - a - d * clamp(dot(p - a, d) / max(dot(d, d), 0.000001), 0, 1))
}

// The trail: one curve, drawn in one box.
function trailBox(n: number): vec4 {
  let A = size.x / size.y
  let a = path(0, A), b = path(flown(), A)
  return time < 1.5 ? vec4(0) : vec4(a.x / A - 0.06, 1 - a.y - 0.04, b.x / A + 0.06, min(1 - b.y + 0.06, 1))
}
function trailInk(uv: vec2, n: number): vec4 {
  let A = size.x / size.y, U = flown(), bd = 9, bu = 0
  let p = vec2(uv.x * A, 1 - uv.y), a = path(0, A)
  for (let i = 1; i <= 12; i++) {
    let b = path(U * i / 12, A), e = vec2(b - a)
    let k = clamp(dot(p - a, e) / max(dot(e, e), 0.000001), 0, 1), d = length(p - a - e * k)
    if (d < bd) {
      bd = d
      bu = U * (i - 1 + k) / 12
    }
    a = b
  }
  let age = U - bu, x = bd / ((0.0022 + age * 0.03) * (0.6 + 0.9 * fbm(vec2(vec2(bu * 26, bd * 60) + time * 0.25))))
  let tc = mix(vec3(1.5, 0.55, 0.18), mix(vec3(1.5, 0.48, 0.34), vec3(0.92, 0.86, 1.15), ss(0.15, 0.5, bu)), ss(0, 0.16, age))
  return vec4(tone(vec3(tc * exp(-x * x) * ss(0, 0.02, bu) * (1.25 * exp(-age * 3.2) + 0.22))) * ss(8, 6.2, time) * shown(), 0)
}
const trail = shapes(
  { count: 4, draw: 'strip', instances: 1, cover: 0.5, blend: 'add' },
  (v, n) => {
    const b = trailBox(n)
    return { at: vec2(vec2(mix(b.x, b.z, mod(v, 2)), mix(b.y, b.w, step(1.5, v))) * 2 - 1), a: vec4(n) }
  },
  ({ uv, a }) => trailInk(uv, a.x),
)

function heading(U: number, A: number): vec2 {
  return vec2(normalize(path(U + 0.01, A) - path(U - 0.01, A)))
}

function spread(): number {
  return ss(0.3, 0.62, flown()) * (0.1 + 0.62 * ss(3.4, 6.4, time))
}

// The exhaust, wide open where the air is thin.
function plumeBox(n: number): vec4 {
  let A = size.x / size.y, U = flown(), s = spread()
  let d = heading(U, A)
  return s < 0.01 ? vec4(0) : around(vec2(path(U, A) - d * 0.68 * s), vec2(abs(d) * 0.68 * s + abs(d.yx) * 0.66 * s))
}
function plumeInk(uv: vec2, n: number): vec4 {
  let A = size.x / size.y, U = flown(), s = spread(), lit = ss(0.3, 0.62, U)
  let d = heading(U, A), v = vec2(vec2(uv.x * A, 1 - uv.y) - path(U, A))
  let bb = max(-dot(v, d) / max(s, 0.01), 0), l = abs(dot(v, vec2(-d.y, d.x))), x = l / max(0.62 * pow(bb, 0.55) * s * (1 - 0.12 * bb), 0.001), e1 = (x - 0.94) / 0.085, e2 = (x - 0.55) / 0.1
  let shell = exp(-e1 * e1) + exp(-e2 * e2) * 0.42, fill = ss(1.02, 0.2, x) * 0.34, rip = 0.76 + 0.2 * sin(bb * 30 - time * 5), wis = 0.55 + 0.8 * fbm(vec2(x * 3, bb * 5 - time * 1.4))
  let c = vec3(mix(vec3(0.75, 0.88, 1.45), vec3(1.5, 0.5, 0.42), ss(0.1, 0.95, bb)) * (shell * wis + fill * rip) * exp(-bb * 1.9) * ss(1.35, 0.6, bb) * lit * 1.05)
  return vec4(tone(c) * step(0, -dot(v, d)) * shown(), 0)
}
const plume = shapes(
  { count: 4, draw: 'strip', instances: 1, cover: 0.4, blend: 'add' },
  (v, n) => {
    const b = plumeBox(n)
    return { at: vec2(vec2(mix(b.x, b.z, mod(v, 2)), mix(b.y, b.w, step(1.5, v))) * 2 - 1), a: vec4(n) }
  },
  ({ uv, a }) => plumeInk(uv, a.x),
)

function spotBox(n: number): vec4 {
  let A = size.x / size.y
  return time < 1.35 ? vec4(0) : around(path(flown(), A), vec2(0.17))
}
function spotInk(uv: vec2, n: number): vec4 {
  let A = size.x / size.y, g = length(vec2(uv.x * A, 1 - uv.y) - path(flown(), A))
  return vec4(tone(vec3(vec3(2.3, 1.9, 1.5) * (0.00022 / (g * g + 0.00005)) + vec3(0.55, 0.275, 0.11) * exp(-g * 17))) * ss(1.35, 1.6, time) * ss(0.17, 0.08, g) * shown(), 0)
}
const spot = shapes(
  { count: 4, draw: 'strip', instances: 1, cover: 0.05, blend: 'add' },
  (v, n) => {
    const b = spotBox(n)
    return { at: vec2(vec2(mix(b.x, b.z, mod(v, 2)), mix(b.y, b.w, step(1.5, v))) * 2 - 1), a: vec4(n) }
  },
  ({ uv, a }) => spotInk(uv, a.x),
)

export default shader({ fps: 60, passes: [grain, cloud, show, trail, plume, spot] })
