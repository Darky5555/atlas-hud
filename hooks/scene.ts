// The background: one drawing per skin that shows how far the job is. Files
// read light the small stars, changes join them up, passing tests fill the
// rest, and a failing test breaks it. A drawing is a whole SVG document, made
// again only when the job moves on, so what is new since the last one (`was`)
// is what moves, once. The drawing lies behind the words, so its details show
// for a big moment only (see `isMoment`) and then fade: between moments the
// background is one plain color.

import type { Progress, SkinId } from '../types'

export type { Progress, SkinId }

export type View = Progress & {
  was: Progress
  /** Picks one of the maps, so two jobs in a row look different. */
  job: number
  /** Jobs shipped, drawn small at the side. */
  shipped: number
}

export const EMPTY: Progress = { files: 0, edits: 0, tests: 0, isBroken: false }

type P = readonly [number, number]
const MAPS: readonly (readonly [P, P, P, P])[] = [
  [[190, 420], [248, 325], [190, 225], [250, 120]],
  [[245, 425], [186, 335], [258, 235], [202, 112]],
  [[194, 430], [260, 350], [202, 262], [232, 128]],
]
const PLANET = 2
export const mapOf = (job: number) => MAPS[job % MAPS.length] ?? MAPS[0]!

/** Where a bug goes off, in the drawing's own units, and how big the thing was. */
export const bugAt = (skin: SkinId, job: number) => {
  if (skin === 'violet') return { kind: 1, x: 240, y: 258, wide: 46 }
  if (skin === 'sunrise') return { kind: 2, x: 222, y: 564, wide: 36 }
  const [x, y] = mapOf(job)[PLANET]!
  return { kind: 0, x, y, wide: 33 }
}

/** The pay colors of the Career Atlas map, low to high. */
const PAY = ['#3a6aaa', '#2898b8', '#34b89a', '#9eca48', '#f0b830', '#f06830'] as const

const at = (x: number, y: number) => `style="--x:${x}px;--y:${y}px"`
const spark = (x: number, y: number, s: number, c: string, k = '') =>
  `<path class="${k}" ${at(x, y)} d="M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}z" fill="${c}"/>`
const hole = (x: number, y: number, c: string) => `<circle cx="${x}" cy="${y}" r="5" fill="none" stroke="${c}" stroke-width="2"/>`
const ping = (x: number, y: number, r: number, c: string) =>
  `<circle class="ping" ${at(x, y)} cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="3.5"/>`

const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

const CUTS = [0, 38, 92, 131, 180, 226, 261, 318, 360]
/** A planet that came apart: `art` is drawn once in each piece. */
const pieces = (x: number, y: number, R: number, art: string, isNew: boolean) => {
  const next = random(x * 31 + y)
  const pt = (deg: number, r: number) => {
    const a = (deg * Math.PI) / 180
    return `${(x + Math.sin(a) * r).toFixed(1)} ${(y - Math.cos(a) * r).toFixed(1)}`
  }
  const k = isNew ? 'bit' : ''
  let s = ''
  for (let i = 0; i + 1 < CUTS.length; i++) {
    const a = CUTS[i]!
    const b = CUTS[i + 1]!
    const m = (a + b) / 2
    const far = R * (1.15 + next() * 1.1)
    const dx = (Math.sin((m * Math.PI) / 180) * far * 0.8).toFixed()
    const dy = (-Math.cos((m * Math.PI) / 180) * far * 1.15).toFixed()
    const turn = (next() * 150 - 75).toFixed()
    const [cx = '0', cy = '0'] = pt(m, R * 0.6).split(' ')
    s += `<clipPath id="p${i}"><path d="M${pt(m, R * 0.16)}L${pt(a + 7, R * 0.5)}L${pt(a, R * 1.3)}L${pt(m, R * 1.6)}L${pt(b, R * 1.3)}L${pt(b + 7, R * 0.5)}z"/></clipPath>`
    s += `<g class="${k}" style="transform-origin:${cx}px ${cy}px;transform:translate(${dx}px,${dy}px) rotate(${turn}deg)"><g clip-path="url(#p${i})"><circle cx="${x}" cy="${y}" r="${R}" fill="#ff5e4d"/><g transform="translate(${x} ${y}) scale(.93) translate(${-x} ${-y})">${art}</g></g></g>`
  }
  for (let i = 0; i < 16; i++) {
    const a = next() * 6.28
    const r = R * (1.6 + next() * 3.4)
    const q = 2 + next() * 5
    const px = x + Math.sin(a) * r * 0.75
    const py = y - Math.cos(a) * r
    s += `<path class="${k}" ${at(+px.toFixed(), +py.toFixed())} d="M${(px - q).toFixed(1)} ${(py + q).toFixed(1)}L${px.toFixed(1)} ${(py - q).toFixed(1)}L${(px + q).toFixed(1)} ${(py + q * 0.6).toFixed(1)}z" fill="${next() > 0.5 ? '#ff5e4d' : '#ffc53a'}"/>`
  }
  const ember = [[0.3, '#b3272f'], [0.2, '#ff7a2e'], [0.1, '#ffe48a']] as const
  return `<g ${at(x, y)} class="${isNew ? 'drift' : ''}">${s}</g><g class="${isNew ? 'late' : ''}">${ember.map(([r, c]) => `<circle cx="${x}" cy="${y}" r="${(R * r).toFixed(1)}" fill="${c}"/>`).join('')}</g>`
}

const CSS = `*{transform-box:view-box}.pop{transform-origin:var(--x) var(--y);animation:pop .32s cubic-bezier(.3,1.7,.5,1) both}@keyframes pop{from{transform:scale(0) rotate(-60deg);opacity:0}}
.ping{transform-origin:var(--x) var(--y);opacity:0;animation:ping .9s .1s ease-out}@keyframes ping{0%{transform:scale(.2);opacity:.9}100%{transform:scale(1);opacity:0}}
.draw{stroke-dasharray:1;animation:draw .6s cubic-bezier(.3,0,.2,1) both}@keyframes draw{from{stroke-dashoffset:1}}
.whole{transform-origin:var(--x) var(--y);animation:whole .34s cubic-bezier(.3,1.8,.5,1) both}@keyframes whole{from{transform:scale(.3);opacity:0}}
.gone{opacity:0;animation:gone .3s}@keyframes gone{0%,85%{opacity:1}100%{opacity:0}}
.bit{animation:bit 1.7s .26s cubic-bezier(.05,.88,.2,1) both}@keyframes bit{0%{transform:none;opacity:0}1%{opacity:1}}
.drift{transform-origin:var(--x) var(--y);animation:drift 5s .26s cubic-bezier(.1,.5,.5,1) both}@keyframes drift{from{transform:rotate(-14deg)}}
.late{animation:late .2s .3s both}@keyframes late{from{opacity:0}}
.slide{animation:slide .7s cubic-bezier(.3,0,.2,1) both}@keyframes slide{from{transform:translateY(var(--from))}}
.fly{opacity:0;offset-rotate:auto 90deg;animation:fly 3s .9s cubic-bezier(.6,0,.75,.75)}@keyframes fly{0%{offset-distance:0%;opacity:1}99%{opacity:1}100%{offset-distance:100%;opacity:0}}
.seen{animation:seen 1.6s 3.4s ease-in both}@keyframes seen{to{opacity:0}}
.trail{opacity:0;stroke-dasharray:1;animation:trail 5s .9s cubic-bezier(.6,0,.75,.75)}@keyframes trail{0%{stroke-dashoffset:1;opacity:1}60%{stroke-dashoffset:0;opacity:1}100%{opacity:0}}`

/**
 * The drawing covers the window, so a narrow one cuts its sides off and a wide
 * one its top. The map stands on the left, by the side bar: a panel opened on
 * the right is solid and would hide it. These rules slide the map in from the left edge (`.l`), the
 * shipped jobs in from the right (`.r`) and the strip down from the top (`.t`),
 * by the window's shape in twentieths. art/bug.glsl works out the same slide.
 */
const FIT = (() => {
  let s = '.r{transform:translate(calc(-1px*var(--s,0)),calc(.5px*var(--t,0)))}.l{transform:translate(calc(1px*var(--s,0)),calc(.5px*var(--t,0)))}.t{transform:translateY(calc(1px*var(--t,0)))}.low{transform:translateX(calc(1px*var(--s,0)))}.far{transform:translateX(calc(-1px*var(--s,0)))}'
  for (let i = 8; i <= 56; i++) {
    const a = i / 20
    const side = Math.max(0, 500 - 293 * a)
    const top = Math.max(0, 586 - 1000 / a)
    s += `@media(min-aspect-ratio:${i}/20){*{--s:${side.toFixed(1)};--t:${top.toFixed(1)}}}`
  }
  return s
})()

/** The class for part `i` of a row of `n` lit parts: it moves only when new. */
const fresh = (i: number, was: number, k: string) => (i >= was ? k : '')

function atlas(v: View) {
  const map = mapOf(v.job)
  const polar = (r: number, deg: number) => {
    const a = (deg * Math.PI) / 180
    return `${(500 + r * Math.sin(a)).toFixed(1)} ${(1700 - r * Math.cos(a)).toFixed(1)}`
  }
  let s = `<rect width="1000" height="586" fill="#0f1521"/>${SEEN}<g fill="none" stroke="#1a2537" stroke-width="1.5">`
  for (const r of [1220, 1330, 1440, 1550, 1660]) s += `<circle cx="500" cy="1700" r="${r}"/>`
  for (let i = 0; i < 11; i++) s += `<path d="M${polar(1100, -25 + i * 5)}L${polar(1760, -25 + i * 5)}"/>`
  s += '</g>'
  const old: readonly (readonly P[])[] = [[[942, 112], [888, 164], [930, 222]], [[878, 268], [938, 312], [896, 372]], [[940, 428], [882, 452], [920, 512]]]
  s += '<g class="r">'
  for (const p of old.slice(0, v.shipped)) {
    s += `<path d="M${p.join('L')}" fill="none" stroke="#33496c" stroke-width="2"/>${p.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#7f95ba"/>`).join('')}`
  }
  s += '</g><g class="l">'
  for (let i = 0; i < 3; i++) {
    if (i < v.edits) {
      const isSnapped = v.isBroken && i === 1
      s += `<path class="${fresh(i, v.was.edits, 'draw')}" pathLength="1" d="M${map[i]}L${map[i + 1]}" fill="none" stroke="${isSnapped ? '#ff5e4d' : '#5fd3c0'}" stroke-width="3.5" stroke-linecap="round"${isSnapped ? ` transform="rotate(5 ${map[i + 1]!.join(' ')}) translate(9 5)"` : ''}/>`
    }
  }
  map.forEach(([x, y], i) => {
    if (i >= v.files) s += hole(x, y, '#4a6694')
    else if (i !== PLANET) s += spark(x, y, 16, '#f0c84a', fresh(i, v.was.files, 'pop'))
  })
  const [px, py] = map[PLANET]!
  const orb = `<clipPath id="o"><circle cx="${px}" cy="${py}" r="33"/></clipPath><circle cx="${px}" cy="${py}" r="33" fill="#2898b8"/><g clip-path="url(#o)"><path d="M${px - 40} ${py - 22}q20-10 40 0t40 0v13q-20 10-40 0t-40 0z" fill="#9eca48"/><path d="M${px - 40} ${py + 2}q20-9 40 0t40 0v12q-20 9-40 0t-40 0z" fill="#34b89a"/><path d="M${px + 14} ${py - 40}a46 46 0 0 1-30 76h60v-76z" fill="#0f3a5c" opacity=".45"/></g>`
  if (v.isBroken) {
    const isNew = !v.was.isBroken
    s += `${isNew ? `<g class="gone">${orb}</g>` : ''}${pieces(px, py, 33, orb, isNew)}`
  } else if (v.files > PLANET) {
    const isBack = v.was.isBroken || v.was.files <= PLANET
    s += `<g class="${isBack ? 'whole' : ''}" ${at(px, py)}>${orb}</g>`
  }
  if (isWon(v) && !isWon(v.was)) s += map.map(([x, y], i) => ping(x, y, i === PLANET ? 70 : 30, i === PLANET ? '#5fd3c0' : '#f0c84a')).join('')
  s += '</g>'
  // The pay strip along the top: one block per thirtieth of the tests.
  const lit = Math.round(v.tests * 30)
  const had = Math.round(v.was.tests * 30)
  let strip = ''
  for (let i = 0; i < 30; i++) {
    const isLit = i < lit
    const isBad = v.isBroken && i === Math.min(lit, 29)
    strip += `<rect class="${isLit ? fresh(i, had, 'late') : ''}" x="${(i * 33.4).toFixed(1)}" width="31.4" height="5" fill="${isBad ? '#ff5e4d' : isLit ? PAY[Math.min(5, Math.floor(i / 5))] : '#2b3a56'}"${isLit || isBad ? '' : ' opacity=".45"'}/>`
  }
  return `${s}</g><g class="t">${strip}</g>`
}

function violet(v: View) {
  const moons: readonly P[] = [[197, 128], [281, 152], [287, 372], [203, 398]]
  const ball = (x: number, y: number, r: number, a: string, b: string) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${a}"/><ellipse cx="${x}" cy="${y}" rx="${r * 1.75}" ry="${(r * 0.42).toFixed(1)}" fill="none" stroke="${b}" stroke-width="3" transform="rotate(-15 ${x} ${y})"/>`
  const bands = `<path d="M185 236q28-9 55 0t55 0v14q-28 9-55 0t-55 0zM185 272q28-7 55 0t55 0v12q-28 7-55 0t-55 0z" fill="#7d57e8"/>`
  const hoop = `<ellipse rx="84" ry="21" fill="none" stroke="#463279" stroke-width="7"/>${v.tests > 0 ? `<ellipse class="${v.tests > v.was.tests ? 'late' : ''}" pathLength="1" rx="84" ry="21" fill="none" stroke="${v.isBroken ? '#ff5e4d' : '#c9f25a'}" stroke-width="7" stroke-dasharray="${v.tests.toFixed(3)} 2"/>` : ''}`
  let s = `<rect width="1000" height="586" fill="#1b1133"/>${SEEN}`
  const next = random(23)
  for (let i = 0; i < 40; i++) s += `<circle cx="${(next() * 1000).toFixed()}" cy="${(next() * 586).toFixed()}" r="${(0.7 + next() * 1.2).toFixed(1)}" fill="#8f7ac8" opacity="${(0.25 + next() * 0.5).toFixed(2)}"/>`
  const old = [[916, 130, 17], [880, 300, 12], [924, 450, 19]] as const
  s += '<g class="r">'
  for (const [x, y, r] of old.slice(0, v.shipped)) s += ball(x, y, r, '#5b3fa6', '#7d5fd0')
  s += `</g><g class="l"><clipPath id="c"><circle cx="240" cy="258" r="46"/></clipPath><clipPath id="h"><rect x="-120" y="0" width="240" height="60"/></clipPath><g transform="translate(240 258) rotate(-15)">${hoop}</g>`
  const drop = (n: number) => `${((1 - n / 3) * 96).toFixed()}px`
  const body = `<circle cx="240" cy="258" r="46" fill="#2a1c4c"/><g clip-path="url(#c)"><g class="${v.edits !== v.was.edits ? 'slide' : ''}" style="--from:${drop(v.was.edits)};transform:translateY(${drop(v.edits)})"><rect x="185" y="206" width="110" height="110" fill="#a584ff"/>${bands}</g></g><circle cx="240" cy="258" r="46" fill="none" stroke="#7d5fd0" stroke-width="2.5"/>`
  if (v.isBroken) {
    const isNew = !v.was.isBroken
    s += `${isNew ? `<g class="gone">${body}</g>` : ''}${pieces(240, 258, 46, `<circle cx="240" cy="258" r="46" fill="#a584ff"/>${bands}`, isNew)}`
  } else s += `<g class="${v.was.isBroken ? 'whole' : ''}" ${at(240, 258)}>${body}</g>`
  s += `<g transform="translate(240 258) rotate(-15)" clip-path="url(#h)">${hoop}</g>`
  moons.forEach(([x, y], i) => {
    s += i < v.files ? `<circle class="${fresh(i, v.was.files, 'pop')}" ${at(x, y)} cx="${x}" cy="${y}" r="9" fill="#e6dcff"/>` : hole(x, y, '#7d5fd0')
  })
  if (isWon(v) && !isWon(v.was)) s += moons.map(([x, y]) => ping(x, y, 30, '#c9f25a')).join('') + ping(240, 258, 110, '#c9f25a')
  return `${s}</g></g>`
}

/** How high the sun is, 0 to 1. */
const dawn = (v: Progress) => (v.files / 4) * 0.15 + (v.edits / 3) * 0.3 + v.tests * 0.55

function sunrise(v: View) {
  const stars: readonly P[] = [[178, 132], [248, 190], [194, 272], [260, 340]]
  const ground = (x: number) => 4000 - Math.sqrt(3467 ** 2 - (x - 500) ** 2)
  const flag = (x: number, c: string) => {
    const y = ground(x)
    return `<path d="M${x} ${y.toFixed(1)}v-34" stroke="#fff6ef" stroke-width="3" stroke-linecap="round"/><path d="M${x + 1} ${(y - 34).toFixed(1)}c8-4 13 4 24 0v15c-11 4-16-4-24 0z" fill="${c}"/>`
  }
  const up = dawn(v)
  const low = (d: number, isBroken: boolean) => `${((1 - d) * 28 + (isBroken ? 22 : 0)).toFixed(1)}px`
  const from = low(dawn(v.was), v.was.isBroken)
  const to = low(up, v.isBroken)
  const glow = (0.25 + 0.75 * up).toFixed(2)
  let s = `<rect width="1000" height="586" fill="#241223"/>${SEEN}<g class="l">`
  stars.forEach(([x, y], i) => {
    s += i < v.files ? spark(x, y, 15, '#ffd9b8', fresh(i, v.was.files, 'pop')) : hole(x, y, '#7a4c74')
  })
  if (isWon(v) && !isWon(v.was)) s += stars.map(([x, y]) => ping(x, y, 30, '#ffc14a')).join('')
  s += `</g></g><g class="${from !== to ? 'slide' : ''}" style="--from:${from};transform:translateY(${to})">`
  for (const [r, c] of [[3560, '#30162f'], [3527, '#421838'], [3496, '#5c1b40'], [3474, '#8a2344']] as const) s += `<circle cx="500" cy="4000" r="${r}" fill="${c}" opacity="${glow}"/>`
  s += `<circle cx="500" cy="4000" r="3467" fill="#ff7a48" opacity="${glow}"/><circle cx="500" cy="4000" r="3461" fill="#3b1140"/>${SEEN}<g class="low">`
  if (v.isBroken) {
    const g = (x: number, d = 0) => (ground(x) + d).toFixed(1)
    s += `<g class="${v.was.isBroken ? '' : 'crater'}"><path d="M178 ${g(178)}l16 5 9 11 20 5 14-8 12-9 20-3-6 12-22 14-38 1-20-13z" fill="#1c0716"/><path d="M190 ${g(190, 4)}l12 12 21 5 20-13 10-5M210 ${g(210, 22)}l-14 9M236 ${g(236, 18)}l17 7" fill="none" stroke="#ff7a2e" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M202 ${g(202, 15)}l21 5 14-9" fill="none" stroke="#ffe48a" stroke-width="2" stroke-linecap="round"/></g>`
  }
  s += '</g><g class="far">'
  for (const [i, x] of [772, 806, 840].entries()) if (i < v.shipped) s += flag(x, '#4be39b')
  return `${s}</g></g></g>`
}

export const isWon = (v: Progress) => v.tests >= 1 && !v.isBroken

/** Worth a look: the tests all pass, something broke, or it works again. */
export const isMoment = (v: View) => (isWon(v) && !isWon(v.was)) || v.isBroken !== v.was.isBroken

/** Opens the group of details that must not stay behind the words. */
const SEEN = '<g class="seen">'
// A blast played by the app starts about a second and a half after the drawing.
const WITH_BLAST = '.seen{animation-delay:6s}.gone{animation-delay:1.5s;animation-fill-mode:both}.bit,.drift{animation-delay:1.76s}.late,.crater{animation-delay:1.9s!important}'

/** A small rocket going up: seen where the full launch cannot play. */
const liftoff = (c: string) => {
  const path = 'M800 640C800 330 760 60 320 -90'
  return `<path class="trail" pathLength="1" d="${path}" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/><g class="fly" style="offset-path:path('${path}')"><g transform="translate(-36 -44) scale(1.5)"><path d="M18.500 35h11c0 5-3 7.500-5.500 12.500-2.500-5-5.500-7.500-5.500-12.500z" fill="#ffb52e"/><path d="M16 22L8.500 31.500c-.8 1-.5 6 .3 6.200L17 34zM32 22l7.500 9.500c.8 1 .5 6-.3 6.200L31 34z" fill="#d93a37"/><path d="M24 0c7 5.500 9.500 12.500 9.500 20 0 6.500-1.700 11.500-3.500 15.500H18c-1.800-4-3.500-9-3.500-15.500C14.500 12.500 17 5.500 24 0z" fill="#fff6ef"/><path d="M24 0c3.300 2.600 5.600 5.600 7.200 9H16.800C18.400 5.600 20.700 2.600 24 0z" fill="#ff5e4d"/><circle cx="24" cy="18.500" r="5" fill="#3a2350"/><circle cx="24" cy="18.500" r="3" fill="#57c1ff"/></g></g>`
}

const DRAW = { atlas, violet, sunrise }
const TRAIL = { atlas: '#5fd3c0', violet: '#c9f25a', sunrise: '#ffe3d2' }

/**
 * The background as an SVG document. `side` keeps the drawing in view on a tall
 * phone, where a centered one would be cut off.
 */
export const sceneSvg = (skin: SkinId, v: View, options: { isLaunching?: boolean; isBlast?: boolean; side?: boolean } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 586" preserveAspectRatio="${options.side ? 'xMinYMax' : 'xMidYMax'} slice"><style>${CSS}${options.side ? '' : FIT}.crater{animation:late .2s .55s both}${options.isBlast ? WITH_BLAST : isMoment(v) ? '' : '.seen{display:none}'}</style>${DRAW[skin](v)}${options.isLaunching ? liftoff(TRAIL[skin]) : ''}</svg>`
