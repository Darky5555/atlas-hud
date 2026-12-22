// Made from art/atlas.glsl by art/build.mjs: change that file, then run it.
import { abs, atan, buffer, clamp, composer, dot, exp, floor, fract, length, max, min, mix, mod, normalize, picture, pow, shader, shapes, sin, size, smoothstep, sqrt, step, time, vec2, vec3, vec4 } from 'claude-code/shader'

// Career Atlas ships: a rocket leaves the pad at night, climbs through the
// clouds, then turns over in one long arc and becomes the last star of the map.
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

function h3(c: vec3): number {
  return h2(vec2(c.xy + vec2(c.z * 37 + 0.5, c.z * 17 + 0.5)))
}

function cube(p: vec3, k: number): number {
  let q = vec3(p * k), c = floor(q), f = fract(q)
  f = vec3(f * f * (3 - 2 * f))
  let a = mod(c, k), b = vec3(mod(c + 1, k))
  let lo = mix(mix(h3(a), h3(vec3(b.x, a.y, a.z)), f.x), mix(h3(vec3(a.x, b.y, a.z)), h3(vec3(b.x, b.y, a.z)), f.x), f.y)
  let hi = mix(mix(h3(vec3(a.x, a.y, b.z)), h3(vec3(b.x, a.y, b.z)), f.x), mix(h3(vec3(a.x, b.y, b.z)), h3(b), f.x), f.y)
  return mix(lo, hi, f.z)
}

// A block of 3D noise as 64 slices, each beside the one above it.
const block = buffer({ size: [256, 256], once: true }, ({ uv: uv }) => {
  let g = vec2(uv * 8), c = floor(g), f = vec2(fract((fract(g) * 32 - 1) / 30 + 1))
  let z = (c.y * 8 + c.x) / 64
  let a = vec3(f, z), b = vec3(f, fract(z + 0.015625))
  return vec4(0.62 * cube(a, 8) + 0.38 * cube(a, 16), 0.62 * cube(b, 8) + 0.38 * cube(b, 16), 0, 1)
})

function soft(q: vec3): number {
  let u = vec3(fract(q / 8))
  let z = u.z * 64, s = min(floor(z), 63), row = floor(s / 8)
  let v = block.sample(vec2((vec2(s - row * 8, row) * 32 + 1 + u.xy * 30) / 256))
  return mix(v.x, v.y, z - s)
}

function n3(x: vec3): number {
  let i = floor(x), f = fract(x)
  f = vec3(f * f * (3 - 2 * f))
  let g = grain.sample(vec2((i.xy + vec2(37, 239) * i.z + f.xy + 0.5) / 256))
  return mix(g.y, g.x, f.z)
}

// ---------- the clock: lit at 1 s, off the pad at 1.95, turning from 3.9 ----------
function ss(a: number, b: number, x: number): number {
  return smoothstep(a, b, x)
}

function climb(): number {
  return 0.93 * pow(max(time - 1.95, 0), 2.4)
}

function baseY(): number {
  return 0.775 - 0.095 * ss(2.25, 3.7, time)
}

function camera(): number {
  return time < 3.9 ? climb() + baseY() - 0.775 : 4.524 + 1.056 * (1 - exp((3.9 - time) * 5.38))
}

function thrust(): number {
  return ss(1, 1.14, time) * (0.8 + 0.2 * ss(1.75, 2.05, time))
}

function light(): number {
  return thrust() * (1 - 0.3 * ss(5, 6.5, time)) * ss(7.1, 6.5, time)
}

function aurora(): number {
  return ss(4, 5.5, time)
}

function spread(): number {
  return time < 1 ? 0 : 1 - exp((1 - time) * 1.05)
}

// Beside the conversation where there is room, else to the right.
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

function padX(A: number): number {
  return spotX(A)
}

// ---------- the way it flies: one arc, up and over ----------
function arc(u: number, A: number, ex: number): vec2 {
  let v = 1 - u
  return vec2(v * v * v * vec2(ex, 0.68) + 3 * v * v * u * vec2(ex, 0.02) + 3 * v * u * u * vec2(across(0.62, A), 0) + u * u * u * vec2(across(0.13, A), 0.15))
}

function along(u: number, A: number, ex: number): vec2 {
  let v = 1 - u
  return vec2(v * v * vec2(0, -0.66) + 2 * v * u * vec2(across(0.62, A) - ex, -0.02) + u * u * vec2(across(0.13, A) - across(0.62, A), 0.15))
}

function flown(): number {
  let s = clamp((time - 3.9) / 3.1, 0, 1)
  return s * s * (3 - 2 * s)
}

function burn(h: number): vec3 {
  let x = clamp(h, 0, 1.6)
  let c = mix(vec3(0.1, 0.008, 0.004), vec3(0.85, 0.13, 0.02), ss(0, 0.38, x))
  c = mix(c, vec3(1.5, 0.55, 0.09), ss(0.3, 0.68, x))
  c = mix(c, vec3(1.9, 1.25, 0.5), ss(0.62, 0.95, x))
  return mix(c, vec3(2.3, 2.2, 2.1), ss(0.95, 1.35, x))
}

// The six pay colors, 0 to 1.
function pay(x0: number): vec3 {
  let x = clamp(x0, 0, 1) * 5
  let c = mix(vec3(0.1, 0.27, 0.95), vec3(0.03, 0.58, 0.9), ss(0, 1, x))
  c = mix(c, vec3(0.04, 0.88, 0.58), ss(1, 2, x))
  c = mix(c, vec3(0.52, 0.95, 0.1), ss(2, 3, x))
  c = mix(c, vec3(1.15, 0.72, 0.08), ss(3, 4, x))
  return mix(c, vec3(1.2, 0.3, 0.08), ss(4, 5, x))
}

function tone(c: vec3): vec3 {
  return vec3(pow(1 - exp(-max(c, 0) * 1.28), vec3(0.88)))
}

function shown(): number {
  return ss(0, 0.35, time) * ss(8.35, 7.6, time)
}

function shrink(u: number): number {
  return 0.86 / (1 + 11 * pow(u, 1.6))
}

function place(A: number, ex: number): vec2 {
  return time < 3.9 ? vec2(ex, baseY()) : arc(flown(), A, ex)
}

// ---------- smoke on the pad, then the clouds ----------
// Each walks one half: in front of the rocket (0) or behind it (1).
function padSmoke(eye: vec3, rd: vec3, j: number, behind: number, A: number, ex: number): vec4 {
  let cam = camera(), lit = light(), grow = spread(), alt = climb(), mid = 2.4 / rd.z, from = behind > 0.5 ? mid : 1.15, len = (behind > 0.5 ? 4.3 : mid) - from
  let k = 2.5 / (0.5 + 0.62 * grow), Rf = 0.12 + 2.7 * grow, gap = 15 * thrust() * ss(2.2, 0.6, alt), a0 = len / 14 * 17, T = 1, fire = 0.155 + alt - 0.12
  let sum = vec3(0), S = vec3(0, max(fire, 0.07), 0)
  for (let i = 0; i < 14; i++) {
    let w = vec3(eye + rd * (from + len * (i + j) / 14))
    let hx = w.x + (A * 0.5 - ex) * min(w.z, 0) / 2.4, r = length(w.xz * vec2(0.8, 1))
    let top = (0.1 + 0.17 * grow + 0.46 * exp(-r * 1.9) * grow) * clamp((Rf - r) * 1.7, 0, 1)
    let base = (top - w.y) / 0.15 - (1 - grow) * 1.2 - 4 * clamp((r - Rf) * 1.8 + 1, 0, 1) - gap * exp(-hx * hx * 34) * clamp((0.22 - w.z) * 4.2, 0, 1)
    if (base > -1.9 && T > 0.02 && w.y > 0) {
      let q = vec3(w * k - vec3(0, time * 0.32, 0))
      let n = soft(q), n2 = n * 0.76 + 0.16 * n3(vec3(q * 4.3)) + 0.08 * n3(vec3(q * 8.9 + 5)), d = clamp((base + (n2 - 0.47) * 6.2) * 0.8, 0, 1)
      if (d > 0.01) {
        let L = vec3(S - w)
        let l = length(L), deep = clamp(0.5 + (n2 - 0.36) * 3.4, 0.45, 1.5)
        let s1 = clamp((n - soft(vec3(q + L * (0.085 * k / max(l, 0.05))))) * 3.8 + 0.36, 0, 1.35) * deep, s2 = clamp((n - soft(vec3(q + vec3(-0.042, 0.066, -0.031) * k))) * 3.4 + 0.42, 0, 1.3) * deep
        let fl = min(lit / (0.1 + l * l * 2.9), 7), a = 1 - exp(-d * a0)
        let c = vec3(vec3(0.02, 0.032, 0.05) * deep + vec3(0.136, 0.192, 0.256) * s2 + burn(1.25 - l * 2.3 + (n2 - 0.5) * 1.6) * clamp(1.2 - l * 1.9, 0, 1) * lit * 2.4)
        c = vec3(c + mix(vec3(1.5, 0.36, 0.07), vec3(1.7, 1, 0.48), clamp(fl * 0.2 * s1, 0, 1)) * fl * (0.16 + 0.95 * s1) * 0.8)
        sum = vec3(sum + T * c * a)
        T *= 1 - a
      }
    }
  }
  return vec4(sum, T)
}

function deckSmoke(eye: vec3, rd: vec3, j: number, behind: number, px: number, at: vec2, A: number, ex: number): vec4 {
  let cam = camera(), lit = light(), aur = aurora(), mid = 2.4 / rd.z, ya = (6.25 - eye.y) / rd.y, yb = (4.7 - eye.y) / rd.y, from = max(min(ya, yb), 0.25), to = min(max(ya, yb), 12), big = shrink(flown())
  from = behind > 0.5 ? max(from, mid) : from
  let len = max((behind > 0.5 ? to : min(to, mid)) - from, 0), gap = 2.8 * ss(3.85, 4.15, time) * (1 - 0.6 * ss(4.6, 6.5, time)), T = 1, last = from
  let sum = vec3(0), S = vec3(at.x - ex, cam + 0.93 - at.y - 0.12 * big, 0), haze = vec3(vec3(0.03, 0.055, 0.085) + pay(px / A) * aur * 0.045), own = vec3(pay(px / A) * aur * 0.17)
  for (let i = 0; i < 14; i++) {
    let f = (i + j) / 14, s = from + len * f * mix(1, 0.35 + 0.65 * f, behind), step1 = s - last
    last = s
    let w = vec3(eye + rd * s)
    let base = min((5.52 - w.y) / 0.26, (w.y - 4.72) / 0.22) - gap * exp(-dot(w.xz, w.xz) * 5)
    if (base > -1.9 && T > 0.02 && len > 0) {
      let q = vec3(w * vec3(1.25, 1.9, 1.25) + vec3(time * 0.1, 0, time * 0.05))
      let n = soft(q), n2 = n * 0.76 + 0.16 * n3(vec3(q * 4.3 + 40)) + 0.08 * n3(vec3(q * 8.9 + 60)), d = clamp((base + (n2 - 0.47) * 6.4) * 0.6, 0, 1)
      if (d > 0.01) {
        let L = vec3(S - w)
        let l = length(L), deep = clamp(0.5 + (n2 - 0.36) * 3.4, 0.45, 1.5), near = exp(-l * 1.25)
        let s1 = clamp((n - soft(vec3(q + L * vec3(0.19, 0.285, 0.19) / max(l, 0.05)))) * 4 + 0.36, 0, 1.35) * deep, s2 = clamp((n - soft(vec3(q + vec3(-0.094, 0.222, -0.068)))) * 3.5 + 0.42, 0, 1.3) * deep
        let fl = min(lit / (0.1 + l * l * 2.4) * mix(1, 0.35 * big, aur), 7), a = 1 - exp(-d * max(step1, 0.004) * 8)
        let c = vec3(vec3(0.02, 0.032, 0.05) * deep + vec3(0.105, 0.149, 0.198) * s2 + own * s2 + vec3(1.5, 0.62, 0.24) * near * lit * (1 - aur) * (0.52 + 1.35 * s1))
        c = vec3(c + mix(vec3(1.5, 0.36, 0.07), vec3(1.7, 1, 0.48), clamp(fl * 0.2 * s1, 0, 1)) * fl * (0.16 + 0.95 * s1) * 0.38)
        sum = vec3(sum + T * mix(c, haze, 1 - exp(-max(0, s - 2) * 0.16)) * a)
        T *= 1 - a
      }
    }
  }
  return vec4(sum, T)
}

function smoke(uv: vec2, behind: number): vec4 {
  let A = size.x / size.y, cam = camera(), ex = padX(A)
  let p = vec2(uv.x * A, 1 - uv.y)
  let wy = cam + 0.93 - p.y, j = fract(52.9829189 * fract(dot(floor(uv * size * 0.125), vec2(0.06711056, 0.00583715))))
  let eye = vec3(A * 0.5 - ex, cam + 0.1 + 0.24 * ss(2.4, 3.9, time), -2.4), rd = vec3(normalize(vec3(p.x - ex, wy, 0) - eye))
  let s = vec4(0, 0, 0, 1)
  if (cam > 2.6) {
    s = deckSmoke(eye, rd, j, behind, p.x, place(A, ex), A, ex)
  } else {
    if (time > 1 && cam < 2.3 && wy < 1.3) {
      s = padSmoke(eye, rd, j, behind, A, ex)
    }
  }
  let a = 1 - s.a
  return vec4(tone(vec3(s.rgb / max(a, 0.001))) * a, a)
}

const front = buffer({ scale: 0.125 }, ({ uv: uv }) => {
  return smoke(uv, 0)
})

const back = buffer({ scale: 0.125 }, ({ uv: uv }) => {
  return smoke(uv, 1)
})

// The smoke is an eighth of the size: nine reads round it off again.
function behind(uv: vec2): vec4 {
  let e = vec2(8 / size)
  let s = vec4(0.25 * back.sample(uv))
  s = vec4(s + 0.125 * (back.sample(vec2(uv + vec2(e.x, 0))) + back.sample(vec2(uv - vec2(e.x, 0))) + back.sample(vec2(uv + vec2(0, e.y))) + back.sample(vec2(uv - vec2(0, e.y)))))
  return vec4(s + 0.0625 * (back.sample(vec2(uv + e)) + back.sample(vec2(uv - e)) + back.sample(vec2(uv + vec2(e.x, -e.y))) + back.sample(vec2(uv + vec2(-e.x, e.y)))))
}

function before(uv: vec2): vec4 {
  let e = vec2(8 / size)
  let s = vec4(0.25 * front.sample(uv))
  s = vec4(s + 0.125 * (front.sample(vec2(uv + vec2(e.x, 0))) + front.sample(vec2(uv - vec2(e.x, 0))) + front.sample(vec2(uv + vec2(0, e.y))) + front.sample(vec2(uv - vec2(0, e.y)))))
  return vec4(s + 0.0625 * (front.sample(vec2(uv + e)) + front.sample(vec2(uv - e)) + front.sample(vec2(uv + vec2(e.x, -e.y))) + front.sample(vec2(uv + vec2(-e.x, e.y)))))
}

// ---------- the rocket ----------
function tank(nx: number, y: number, base: vec3, gloss: number, th: number): vec3 {
  let z = sqrt(max(0, 1 - nx * nx)), k = max(nx * -0.767 + z * 0.634, 0), b = max(nx * 0.965 + z * 0.262, 0)
  let c = vec3(base * (0.045 + 0.82 * k * vec3(0.86, 0.94, 1.05) + 0.2 * b * vec3(0.6, 0.8, 1.1)) + gloss * pow(k, 26) * vec3(0.9, 0.95, 1))
  return vec3(c + base * vec3(1.6, 0.62, 0.2) * th * (exp(-y * 5) * 1.15 + 0.045) * (0.45 + 0.75 * (1 - z)))
}

// q: across, and up from the engines. gone: seconds since the side tanks let go.
function rocket(q: vec2, e1: number, th: number, gone: number): vec4 {
  let c = vec3(0)
  let a = 0
  for (let i = 0; i < 3; i++) {
    let sd = i === 0 ? -1 : i === 1 ? 1 : 0, core = 1 - abs(sd)
    let cx = sd * (0.0655 + gone * 0.13 + gone * gone * 0.1), x = q.x - cx, y = q.y + abs(sd) * gone * gone * 0.95
    x += sd * gone * 0.55 * (y - 0.2)
    let R0 = mix(0.0275, 0.0365, core), top = mix(0.415, 0.565, core), tip = mix(0.515, 0.765, core), r = R0
    if (core > 0.5) {
      r = mix(r, 0.0445, ss(0.535, 0.565, y))
      if (y > 0.655) {
        let u = (y - 0.655) / 0.11
        r = 0.0445 * sqrt(max(0, 1 - u * u * u)) * (1 - 0.12 * u)
      }
    } else {
      if (y > top) {
        let u = (y - top) / 0.1
        r = R0 * sqrt(max(0, 1 - pow(u, 1.7)))
      }
    }
    let e = ss(r + e1, r - e1, abs(x)) * step(0, y) * step(y, tip)
    if (e > 0) {
      let nx = clamp(x / max(r, 0.001), -1, 1), ang = atan(nx, sqrt(max(0.0001, 1 - nx * nx)))
      let base = vec3(vec3(0.9, 0.91, 0.93) * mix(0.42, 1, ss(-0.02, 0.17, y + 0.03 * ns(vec2(ang * 4, y * 20)))))
      base = vec3(base * (0.93 + 0.1 * ns(vec2(ang * 3 + sd * 7 + 9, y * 34))) * (1 - 0.42 * ss(0.0016 + e1 * 0.5, 0.0004, abs(mod(y + 0.013, 0.071) - 0.0355))))
      if (core > 0.5) {
        base = mix(base, vec3(0.045, 0.05, 0.065), ss(0.392 - e1, 0.392 + e1, y) * ss(0.436 + e1, 0.436 - e1, y))
        let bi = (y - 0.452) / 0.0125
        if (bi > 0 && bi < 6) {
          base = vec3(mix(base, pay(floor(bi) / 5) * 0.95, ss(0, 0.12, fract(bi)) * ss(1, 0.88, fract(bi))))
        }
        let m = abs(vec2(ang * 0.0445, y - 0.625))
        let star = max(ss(0.0035 + e1 * 0.4, 0.001, m.x + pow(m.y, 0.62) * 0.055 - 0.004), ss(0.0035 + e1 * 0.4, 0.001, m.y + pow(m.x, 0.62) * 0.055 - 0.004))
        base = mix(base, vec3(0.95, 0.62, 0.14), star * step(length(m), 0.025))
        base = mix(base, vec3(0.05, 0.055, 0.07), step(ang, -0.05) * step(y, 0.205) * step(0.075, y) * 0.94)
      } else {
        base = mix(base, sd < 0 ? pay(0.36) : pay(0.8), ss(0.362 - e1, 0.362 + e1, y) * ss(0.392 + e1, 0.392 - e1, y))
        base = mix(base, vec3(0.05, 0.055, 0.07), ss(0.055 + e1, 0.055 - e1, y))
        base = vec3(base * (1 - 0.6 * ss(0.0045, 0.003, abs(ang * R0 + 0.004 * sd)) * step(0.07, y) * step(y, 0.34)))
      }
      c = mix(c, tank(nx, y, base, 0.28, th), e)
      a = max(a, e)
    }
    let yy = -y / 0.026
    if (yy > 0 && yy < 1) {
      let bx = clamp(floor(x / (R0 * 0.62) + 0.5), -1, 1) * R0 * 0.62, br = mix(0.0048, 0.0105, sqrt(yy)), be = ss(br + e1, br - e1, abs(x - bx))
      c = vec3(mix(c, tank(clamp((x - bx) / br, -1, 1), 0, vec3(0.34, 0.36, 0.42), 0.5, th) + vec3(1.4, 0.5, 0.14) * th * yy * yy, be))
      a = max(a, be)
    }
  }
  let fx = abs(q.x) - 0.092 - gone * 0.2, fn = ss(e1, -e1, fx - 0.04 * ss(0.105, 0, q.y)) * ss(-e1, e1, fx) * step(-0.012, q.y) * step(q.y, 0.105) * step(gone, 0)
  c = vec3(mix(c, vec3(0.55, 0.1, 0.05) * (q.x < 0 ? 0.95 : 0.4) + vec3(1.5, 0.55, 0.18) * th * 0.38, fn))
  return vec4(c, max(a, fn))
}

// The fire: x across, d down from the bells. side: how much the outer two still burn.
function fire(x: number, d: number, len: number, side: number): vec4 {
  let w = mix(0.04, 0.08, side) + 0.05 * ss(0, 0.5, d) + 0.05 * d
  let a = fbm(vec2(x / w * 1.5 + 9, d * 5 - time * 5.5)), b = fbm(vec2(vec2(x / w * 2.6 + 3, d * 8 - time * 8) + a * 1.7))
  let e = abs(x) / (w * (0.74 + 0.62 * (b - 0.36) * ss(0.02, 0.4, d) + 0.1)), fall = ss(len, len * 0.25, d)
  let I = exp(-pow(e, 3.4) * 1.3) * fall * ss(-0.004, 0.006, d), jets = 0, dia = 0
  for (let i = 0; i < 3; i++) {
    let on = i === 1 ? 1 : side, jw = (i === 1 ? 0.026 : 0.02) * (1 + d * 1.5)
    let jx = x - (i - 1) * 0.0655 * (1 - 0.35 * ss(0, 0.5, d)), g = exp(-jx * jx / (jw * jw)) * on, cc = 1 - abs(fract(d / 0.062) - 0.5) * 2
    jets += g
    dia += g * g * g * cc * cc * cc * exp(-d * 6)
  }
  let heat = I * (0.62 + 0.36 * b) + 0.62 * jets * exp(-d * 2.3) * fall
  let c = vec3(burn(heat) + vec3(0.55, 0.85, 1.5) * jets * exp(-d * 9) * 0.55 + vec3(1.4, 1.35, 1.3) * dia * 0.8)
  let al = clamp(I * 1.3 + jets * exp(-d * 2.6) * fall, 0, 1)
  return vec4(vec4(c * ss(0, 0.25, al), al) * step(-0.004, d))
}

function line(p: vec2, a: vec2, b: vec2): number {
  let d = vec2(b - a)
  return length(p - a - d * clamp(dot(p - a, d) / max(dot(d, d), 0.000001), 0, 1))
}

// Star i of the map: where it is, and when the rocket passes it.
function mapStar(i: number, A: number, ex: number): vec3 {
  let n = i, u = i > 5 ? 1 : 0.12 + 0.145 * n, off = (mod(n, 2) < 0.5 ? 1 : -1) * (i > 5 ? 0 : 0.042 - 0.002 * n)
  let d = normalize(along(u, A, ex))
  let s = i > 5 ? 0.96 : 0.213 + 0.107 * n
  return vec3(arc(u, A, ex) + vec2(-d.y, d.x) * off, 3.9 + 3.1 * s)
}

function shine(since: number): number {
  return since < 0 ? 0 : 0.35 + 0.95 * exp(-since * 1.9)
}

// ---------- everything soft, drawn small ----------
const sky = buffer({ scale: 0.32 }, ({ uv: uv }) => {
  let A = size.x / size.y, cam = camera(), ex = padX(A), lit = light(), aur = aurora(), th = thrust(), grow = spread(), u0 = flown(), big = shrink(u0), pad = ss(1.7, 0.6, cam)
  let p = vec2(uv.x * A, 1 - uv.y), at = place(A, ex)
  let wy = cam + 0.93 - p.y, x = p.x - ex, up = ss(0.5, 5, cam), shore = 0.83 + cam * 0.3
  let c = mix(vec3(0.006, 0.012, 0.03), mix(vec3(0.03, 0.06, 0.105), vec3(0.012, 0.03, 0.06), up), ss(0, 0.85, p.y))
  c = vec3(c + vec3(0.02, 0.055, 0.075) * ss(0.4, 0.8, fbm(vec2(p * vec2(1.4, 2.4) + vec2(4, 40 - cam * 0.12)))) * (0.5 + 0.5 * up))
  if (aur > 0) {
    for (let k = 0; k < 2; k++) {
      let fk = k, xx = p.x * (1.05 - 0.12 * fk) + fk * 1.7 + 2, fold = fbm(vec2(xx * 1.25 + time * 0.1, fk * 5 + time * 0.07))
      let hh = 0.47 - 0.13 * fk + (fold - 0.5) * 0.62 + 0.05 * sin(xx * 3 + time * 0.5 + fk) - p.y, rn = ns(vec2(xx * 15 + fold * 22, time * 0.5 + fk * 3))
      let ray = (0.3 + 0.85 * rn * rn + 0.3 * ns(vec2(xx * 52 + fold * 50, time * 0.8))) * ss(0.22, 0.62, fbm(vec2(xx * 1.9 + 7 * fk + 3, time * 0.16)))
      let I = ss(-0.012, 0.035, hh) * exp(-max(hh, 0) * (5 + fk * 1.2)) * ray, on = ss(0, 0.45, aur * 2.3 - abs(p.x - ex) / A * 1.55 - fk * 0.12), edge = (hh - 0.012) / 0.014
      let pc = pay(p.x / A + (fold - 0.5) * 0.22)
      c = vec3(c + (mix(pc, vec3(0.45, 0.16, 0.85), 0.65 * ss(0.08, 0.55, hh)) * I * (k === 0 ? 1 : 0.5) + vec3(0.8, 1, 0.9) * exp(-edge * edge) * ray * 0.13) * on * 0.8)
    }
    let bd = 9, bu = 0
    let a = arc(0, A, ex)
    for (let i = 1; i <= 10; i++) {
      let b = arc(u0 * i / 10, A, ex), e = vec2(b - a)
      let k = clamp(dot(p - a, e) / max(dot(e, e), 0.000001), 0, 1), d = length(p - a - e * k)
      if (d < bd) {
        bd = d
        bu = (i - 1 + k) / 10
      }
      a = b
    }
    let age = 1 - bu, tl = bd / ((0.004 + 0.016 * age + 0.018 * big * bu) * (0.55 + 0.9 * fbm(vec2(bu * 12 * u0, bd * 40 - time * 0.2 + 9))))
    c = vec3(c + mix(vec3(1.8, 1, 0.38), pay(p.x / A) * 0.8 + 0.12, ss(0, 0.35, age)) * exp(-tl * tl) * ss(0, 0.1, bu) * (exp(-age * 3) + 0.26) * ss(8.2, 7, time))
  } else {
    if (pad > 0) {
      let dp = max(p.y - shore, 0)
      let gr = vec3(vec3(0.01, 0.016, 0.026) + vec3(1.5, 0.55, 0.16) * lit * exp(-abs(x) * 2.2) * (0.3 + 0.45 * ns(vec2(x * 22 / (dp + 0.1) * 0.12 + 90, p.y * 150 - time * 1.5))) * 0.75)
      gr = vec3(gr + vec3(0.25, 0.33, 0.42) * exp(-x * x * 26) * (1 - grow) * (0.25 + 0.5 * ns(vec2(x * 40 + 90, p.y * 170))) * 0.55)
      c = vec3(mix(c, gr, ss(shore - 0.002, shore + 0.002, p.y)) + vec3(0.06, 0.054, 0.06) * exp(-abs(p.y - shore) * 26))
      for (let i = 0; i < 2; i++) {
        let s = i === 0 ? -1 : 1
        let q = vec2(x - s * 0.42, wy - 0.035), dr = vec2(-s * 0.305, 0.952)
        let al = dot(q, dr), of = (q.x * dr.y - q.y * dr.x) / (0.008 + max(al, 0) * 0.085)
        c = vec3(c + (vec3(0.42, 0.58, 0.78) * exp(-of * of) * step(0, al) * exp(-al * 2.1) * 0.24 * (1 - 0.55 * th) + vec3(1.5, 1.7, 2) * (0.000035 / (dot(q, q) + 0.00006))) * pad)
      }
      let low = exp(-max(wy, 0) * 26) * ss(-0.02, 0.02, wy), out1 = abs(x) / (0.08 + 0.55 * grow)
      c = vec3(c + burn(1.35 - out1 * 0.9 + 0.5 * (ns(vec2(x * 16 + 50, wy * 30 - time * 5)) - 0.5)) * exp(-out1 * out1 * 1.6) * low * th * 1.2)
    }
  }
  let rush = ss(0.8, 1.8, cam) * ss(5, 4.2, cam)
  let w = ss(0.52, 0.8, fbm(vec2(p.x * 1.7 + 3, wy * 1.15))) * 0.6 + ss(0.55, 0.85, fbm(vec2(p.x * 3.6, wy * 1.9 + 9))) * 0.3
  c = vec3(mix(c, vec3(0.1, 0.15, 0.2) + vec3(1.2, 0.47, 0.15) * lit * exp(-length((p - at) * vec2(1, 0.6)) * 2.6), w * rush * 0.8))
  let dir = time < 3.9 ? vec2(0, -1) : normalize(along(u0, A, ex))
  let ld = length(p - at + dir * 0.1 * big)
  c = vec3(c + vec3(1, 0.4, 0.12) * lit * (0.42 * exp(-ld * 3.4 / big) + 0.1 * exp(-ld * 1.3)) * mix(1, 0.5, aur) + vec3(0.2, 0.9, 0.32) * exp(-(time - 1.06) * (time - 1.06) * 156) * exp(-ld * 9))
  return vec4(tone(c), 1)
})

const show = picture(({ uv: uv }) => {
  let bk = behind(uv)
  let c = vec3(sky.sample(uv).rgb * (1 - bk.a) + bk.rgb + (h2(vec2(uv * size * 2 + 0.5)) - 0.5) * 0.008)
  return vec4(vec4(clamp(c, 0, 1), 1) * shown())
})

// ---------- everything sharp, drawn in its own small box ----------
function around(c: vec2, r: vec2): vec4 {
  let A = size.x / size.y
  return vec4((c.x - r.x) / A, 1 - c.y - r.y, (c.x + r.x) / A, 1 - c.y + r.y)
}

function starAt(n: number): vec3 {
  let cam = camera(), s = h1(n + 3)
  return vec3(h1(n) * size.x / size.y, fract(h1(n + 77) + cam * (0.02 + 0.05 * s)) * 1.1 - 0.05, s)
}

function starsBox(n: number): vec4 {
  let s = starAt(n)
  return around(s.xy, vec2(s.z > 0.93 ? 0.011 : 0.005))
}
function starsInk(uv: vec2, n: number): vec4 {
  let s = starAt(n)
  let A = size.x / size.y, cam = camera(), r = length(vec2(uv.x * A, 1 - uv.y) - s.xy), dim = ss(0.86 + cam * 0.3, 0.8 + cam * 0.3, s.y)
  let c = vec3(mix(vec3(0.7, 0.84, 1), vec3(1, 0.88, 0.72), fract(s.z * 7)) * (ss(0.0024, 0.0004, r) * (0.4 + 0.75 * s.z * s.z) + 0.4 * exp(-r * 420) * step(0.93, s.z)))
  return vec4(c * dim * (0.55 + 0.45 * ss(0.5, 5, cam)) * (1 - back.sample(uv).a) * shown(), 0)
}
const stars = shapes(
  { count: 4, draw: 'strip', instances: 240, cover: 0.05, blend: 'add' },
  (v, n) => {
    const b = starsBox(n)
    return { at: vec2(vec2(mix(b.x, b.z, mod(v, 2)), mix(b.y, b.w, step(1.5, v))) * 2 - 1), a: vec4(n) }
  },
  ({ uv, a }) => starsInk(uv, a.x),
)

function towerBox(n: number): vec4 {
  let ex = padX(size.x / size.y), cam = camera()
  return cam > 1.7 ? vec4(0) : around(vec2(ex - 0.03, 0.93 + cam - 0.44), vec2(0.235, 0.46))
}
function towerInk(uv: vec2, n: number): vec4 {
  let A = size.x / size.y, e1 = 0.6 / size.y, ex = padX(A), x = uv.x * A - ex, wy = camera() + uv.y - 0.07, lit = light(), th = thrust(), alt = climb(), tx = x + 0.205
  let fy = abs(fract(wy / 0.06) - 0.5), ln = min(abs(abs(tx) - 0.03), min(fy * 0.06, abs(abs(tx) - fy * 0.06)))
  let m = ss(0.003 + e1, 0.003 - e1, ln) * step(abs(tx), 0.033) * step(wy, 0.83) * step(0, wy), arms = abs(fract((wy - 0.3) / 0.17 + 0.5) - 0.5) * 0.17
  m = max(m, ss(0.0055 + e1, 0.0055 - e1, arms) * step(0.03, tx) * step(tx, 0.102 - 0.075 * ss(1.75, 2.1, time)) * step(0.25, wy) * step(wy, 0.7))
  let c = vec3(vec3(0.075, 0.095, 0.125) * (1.25 - min(wy, 1.2)) + vec3(0.93, 0.32, 0.093) * lit * exp(-length(vec2(tx - 0.2, wy - alt * 0.6)) * 2.6))
  let ax = abs(x), leg = min(abs(ax - 0.165) - 0.012, abs(ax - 0.115) - 0.006), st = max(ss(e1, -e1, max(ax - 0.185, abs(wy - 0.125) - 0.012)), ss(e1, -e1, max(leg, wy - 0.125))) * step(0.07, ax) * step(-0.012, wy)
  c = vec3(mix(c, vec3(0.04, 0.052, 0.07) * (1 + 2 * ss(0.131, 0.137, wy)) + vec3(1.27, 0.46, 0.13) * th * exp(-(ax - 0.07) * 13) + vec3(0.1, 0.035, 0.01) * lit, st))
  let a = max(m, st) * (1 - back.sample(uv).a)
  let lamp = vec3(vec3(1.6, 0.12, 0.06) * (0.00006 / (tx * tx + (wy - 0.85) * (wy - 0.85) + 0.00006)) * (0.75 + 0.25 * sin(time * 3)))
  return vec4(vec4(tone(c) * a + tone(lamp) * ss(0.05, 0.02, length(vec2(tx, wy - 0.85))), a) * ss(1.7, 0.9, camera()) * shown())
}
const tower = shapes(
  { count: 4, draw: 'strip', instances: 1, cover: 0.27 },
  (v, n) => {
    const b = towerBox(n)
    return { at: vec2(vec2(mix(b.x, b.z, mod(v, 2)), mix(b.y, b.w, step(1.5, v))) * 2 - 1), a: vec4(n) }
  },
  ({ uv, a }) => towerInk(uv, a.x),
)

function chartBox(n: number): vec4 {
  let A = size.x / size.y, ex = padX(A)
  let b = mapStar(n, A, ex).xy, a = n < 0.5 ? b : mapStar(n - 1, A, ex).xy
  return time < 4 ? vec4(0) : around(vec2((a + b) * 0.5), vec2(abs(a - b) * 0.5 + 0.1))
}
function chartInk(uv: vec2, n: number): vec4 {
  let A = size.x / size.y, ex = padX(A), e1 = 0.5 / size.y
  let p = vec2(uv.x * A, 1 - uv.y)
  let s = mapStar(n, A, ex), o = mapStar(max(n - 1, 0), A, ex)
  let f = shine(time - s.z), r = length(p - s.xy), l = line(p, o.xy, s.xy), ring = (r - (1.3 - f) * 0.09) / 0.0028
  let q = vec2(abs(p - s.xy))
  let sc = vec3(mix(vec3(1.4, 1.05, 0.45), pay(s.x / A) * 1.5, 0.35))
  let c = vec3(n > 0.5 ? pay((o.x + s.x) * 0.5 / A) * (ss(0.0014 + e1, 0.0014 - e1, l) * (0.16 + 0.9 * clamp(f * 3, 0, 1)) + 0.16 * clamp(f, 0, 1) * exp(-l * 62)) : vec3(0))
  c = vec3(c + sc * ((0.35 + f) * ss(0.0055, 0.0025, r) + f * (0.0004 / (r + 0.004) + 0.62 * exp(-q.y * 420 - q.x * (38 - 14 * f)) + 0.62 * exp(-q.x * 420 - q.y * (38 - 14 * f))) + step(0.36, f) * exp(-ring * ring) * (f - 0.35) * 0.9))
  let edge = vec2(abs(p - (s.xy + o.xy) * 0.5) - abs(s.xy - o.xy) * 0.5)
  return vec4(tone(c) * ss(0.1, 0.06, max(edge.x, edge.y)) * ss(4, 4.6, time) * shown(), 0)
}
const chart = shapes(
  { count: 4, draw: 'strip', instances: 7, cover: 0.45, blend: 'add' },
  (v, n) => {
    const b = chartBox(n)
    return { at: vec2(vec2(mix(b.x, b.z, mod(v, 2)), mix(b.y, b.w, step(1.5, v))) * 2 - 1), a: vec4(n) }
  },
  ({ uv, a }) => chartInk(uv, a.x),
)

function frame(p: vec2, A: number, ex: number, u: number, big: number): vec2 {
  let v = vec2((p - place(A, ex)) / big), d = time < 3.9 ? vec2(0, -1) : normalize(along(u, A, ex))
  return vec2(d.x * v.y - d.y * v.x, d.x * v.x + d.y * v.y)
}

// The box that holds a tilted strip from a to b (up from the engines), w wide.
function strip(a: number, b: number, w: number): vec4 {
  let A = size.x / size.y, ex = padX(A), u = flown(), big = shrink(u)
  let d = time < 3.9 ? vec2(0, -1) : normalize(along(u, A, ex))
  return around(vec2(place(A, ex) + d * (a + b) * 0.5 * big), vec2((abs(d) * (b - a) * 0.5 + abs(d.yx) * w) * big))
}

function flameBox(n: number): vec4 {
  return time < 1 || time > 7.1 ? vec4(0) : strip(-1, 0.02, 0.19)
}
function flameInk(uv: vec2, n: number): vec4 {
  let A = size.x / size.y, ex = padX(A), u = flown(), big = shrink(u), cam = camera()
  let p = vec2(uv.x * A, 1 - uv.y), q = frame(p, A, ex, u, big)
  let wy = cam + 0.93 - p.y, wide = cam < 2.6 ? 1 + 1.3 * exp(-max(wy, 0) * 30) : 1
  let f = fire(q.x / wide, -q.y - 0.022, mix(0.95, 0.7, aurora()), ss(4.75, 4.6, time))
  let a = f.a * thrust() * (cam < 2.6 ? ss(-0.01, 0.02, wy) : 1) * ss(7.1, 6.7, time) * ss(0.19, 0.15, abs(q.x))
  return vec4(vec4(tone(f.rgb), 1) * a * shown())
}
const flame = shapes(
  { count: 4, draw: 'strip', instances: 1, cover: 0.20 },
  (v, n) => {
    const b = flameBox(n)
    return { at: vec2(vec2(mix(b.x, b.z, mod(v, 2)), mix(b.y, b.w, step(1.5, v))) * 2 - 1), a: vec4(n) }
  },
  ({ uv, a }) => flameInk(uv, a.x),
)

function shipBox(n: number): vec4 {
  return time > 7.05 ? vec4(0) : strip(-0.03, 0.77, 0.14 + 0.3 * ss(4.75, 5.4, time))
}
function shipInk(uv: vec2, n: number): vec4 {
  let A = size.x / size.y, ex = padX(A), u = flown(), big = shrink(u)
  let r = rocket(frame(vec2(uv.x * A, 1 - uv.y), A, ex, u, big), 0.6 / size.y / big, thrust(), max(time - 4.75, 0))
  return vec4(vec4(tone(r.rgb), 1) * r.a * ss(7.05, 6.8, time) * shown())
}
const ship = shapes(
  { count: 4, draw: 'strip', instances: 1, cover: 0.14 },
  (v, n) => {
    const b = shipBox(n)
    return { at: vec2(vec2(mix(b.x, b.z, mod(v, 2)), mix(b.y, b.w, step(1.5, v))) * 2 - 1), a: vec4(n) }
  },
  ({ uv, a }) => shipInk(uv, a.x),
)

function veilBox(n: number): vec4 {
  return time < 1 ? vec4(0) : vec4(0, 0, 1, 1)
}
function veilInk(uv: vec2, n: number): vec4 {
  return vec4(before(uv) * shown())
}
const veil = shapes(
  { count: 4, draw: 'strip', instances: 1, cover: 1 },
  (v, n) => {
    const b = veilBox(n)
    return { at: vec2(vec2(mix(b.x, b.z, mod(v, 2)), mix(b.y, b.w, step(1.5, v))) * 2 - 1), a: vec4(n) }
  },
  ({ uv, a }) => veilInk(uv, a.x),
)

function glareBox(n: number): vec4 {
  let A = size.x / size.y, ex = padX(A), u = flown()
  return time < 1 || time > 7.1 ? vec4(0) : around(place(A, ex), vec2(vec2(0.62, 0.42) * (0.35 + 0.65 * shrink(u))))
}
function glareInk(uv: vec2, n: number): vec4 {
  let A = size.x / size.y, ex = padX(A), u = flown(), big = shrink(u), lit = light()
  let dir = time < 3.9 ? vec2(0, -1) : normalize(along(u, A, ex)), p = vec2(uv.x * A, 1 - uv.y), lp = vec2(p - place(A, ex) + dir * 0.1 * big), k = vec2(abs(p - place(A, ex)) / (vec2(0.62, 0.42) * (0.35 + 0.65 * big)))
  let c = vec3(vec3(1.5, 0.75, 0.3) * lit * (0.0014 / (dot(lp, lp) / (big * big) + 0.01)) + vec3(1.2, 0.55, 0.22) * lit * exp(-abs(lp.y) * 95 / big - abs(lp.x) * 5 / big) * 0.22)
  return vec4(c * ss(1, 0.4, max(k.x, k.y)) * shown(), 0)
}
const glare = shapes(
  { count: 4, draw: 'strip', instances: 1, cover: 0.5, blend: 'add' },
  (v, n) => {
    const b = glareBox(n)
    return { at: vec2(vec2(mix(b.x, b.z, mod(v, 2)), mix(b.y, b.w, step(1.5, v))) * 2 - 1), a: vec4(n) }
  },
  ({ uv, a }) => glareInk(uv, a.x),
)

function spark(k: number): vec3 {
  let a = fract(time * (0.35 + 0.35 * h1(k)) + h1(k + 3))
  return vec3(padX(size.x / size.y) + (h1(k + 1) - 0.5) * 2.4 * (0.1 + a), 0.93 + camera() - a * (0.5 + 0.7 * h1(k + 8)), a)
}

function embersBox(n: number): vec4 {
  return time < 1 || camera() > 2.5 ? vec4(0) : around(spark(n).xy, vec2(0.008))
}
function embersInk(uv: vec2, n: number): vec4 {
  let s = spark(n)
  let r = length(vec2(uv.x * size.x / size.y, 1 - uv.y) - s.xy)
  return vec4(vec3(1, 0.55, 0.18) * (ss(0.0022, 0.0006, r) + 0.35 * exp(-r * 520)) * (1 - s.z) * ss(0, 0.1, s.z) * light() * shown(), 0)
}
const embers = shapes(
  { count: 4, draw: 'strip', instances: 26, cover: 0.03, blend: 'add' },
  (v, n) => {
    const b = embersBox(n)
    return { at: vec2(vec2(mix(b.x, b.z, mod(v, 2)), mix(b.y, b.w, step(1.5, v))) * 2 - 1), a: vec4(n) }
  },
  ({ uv, a }) => embersInk(uv, a.x),
)

export default shader({ fps: 60, passes: [grain, cloud, block, front, back, sky, show, stars, tower, chart, flame, ship, veil, glare, embers] })
