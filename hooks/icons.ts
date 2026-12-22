// The icons. All drawn by hand for Atlas HUD on a 48 by 48 grid, in flat color
// with one darker side. An icon moves only while the thing it stands for is
// happening; at rest it is a still picture.

import type { IconName } from '../types'

export type { IconName }

const seal = (() => {
  let d = ''
  for (let i = 0; i <= 144; i++) {
    const a = (i / 144) * Math.PI * 2
    const r = 18.6 + 1.7 * Math.cos(9 * a)
    d += `${i ? 'L' : 'M'}${(24 + r * Math.sin(a)).toFixed(2)} ${(24 - r * Math.cos(a)).toFixed(2)}`
  }
  return `${d}Z`
})()

const gear = (() => {
  let d = ''
  for (let i = 0; i < 8; i++) {
    const p = (deg: number, r: number) => {
      const a = ((i * 45 + deg) * Math.PI) / 180
      return `${(24 + r * Math.sin(a)).toFixed(1)} ${(24 - r * Math.cos(a)).toFixed(1)}`
    }
    d += `${i ? 'L' : 'M'}${p(-11, 21)}L${p(11, 21)}L${p(15, 15.5)}L${p(30, 15.5)}`
  }
  return `${d}Z`
})()

const CRACK = '24 0 20 13 28 20 19 28 27 35 23 48'

/** The seal in two halves, cracked down the middle. */
const halves = `<clipPath id="l"><polygon points="0 0 ${CRACK} 0 48"/></clipPath><clipPath id="r"><polygon points="48 0 ${CRACK} 48 48"/></clipPath><g class="hl"><path d="${seal}" fill="#ff5e4d" clip-path="url(#l)"/></g><g class="hr"><path d="${seal}" fill="#d93a37" clip-path="url(#r)"/></g>`

const good = `<g class="stamp"><path d="${seal}" fill="#21a672"/><path d="${seal}" fill="#4be39b" transform="translate(1.7 .9) scale(.93)"/><path class="tick" d="M15.5 24.6l6 6.2L32.8 18" fill="none" stroke="#0d3b2a" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/></g>`

const ART: Record<IconName, string> = {
  think: `<circle cx="24" cy="24" r="21" fill="#16897c"/><circle cx="24" cy="24" r="16.5" fill="#fff3da"/><path d="M24 9.5v4M24 34.5v4M9.5 24h4M34.5 24h4" stroke="#c9a878" stroke-width="2.8" stroke-linecap="round"/><g class="needle"><g transform="rotate(28 24 24)"><path d="M24 10.5L28.8 24h-9.6z" fill="#ff5e4d"/><path d="M24 37.5L28.8 24h-9.6z" fill="#33507f"/><circle cx="24" cy="24" r="2.6" fill="#fff3da"/></g></g>`,
  look: `<g class="sweep" style="transform-origin:24px 24px"><path d="M30 30L41 41" stroke="#1c7fc0" stroke-width="8.5" stroke-linecap="round"/><circle cx="20" cy="20" r="15.5" fill="#57c1ff"/><circle cx="20" cy="20" r="9.8" fill="#e2f5ff"/><path d="M14.2 19.5a6 6 0 0 1 5.3-5.3" fill="none" stroke="#57c1ff" stroke-width="2.8" stroke-linecap="round"/></g>`,
  edit: `<path class="ink" d="M7 43.5c4-3 6 2 10-.5s6 1.5 11 0" fill="none" stroke="#ff86b4" stroke-width="3.2" stroke-linecap="round"/><g class="pen"><g transform="translate(4.5 -3) rotate(42 24 24)"><rect x="17" y="1" width="14" height="10" rx="4" fill="#ffd3e2"/><rect x="17" y="8" width="14" height="4.5" fill="#fff"/><rect x="17" y="12" width="14" height="20" fill="#ff86b4"/><rect x="24.5" y="12" width="6.5" height="20" fill="#e2568e"/><path d="M17 32h14l-7 12.5z" fill="#ffe3c2"/><path d="M21.3 39.7h5.4L24 44.5z" fill="#3a1626"/></g></g>`,
  test: `<clipPath id="f"><path d="M20 8h8v10.5l10.3 17A4.3 4.3 0 0 1 34.6 42H13.4a4.3 4.3 0 0 1-3.7-6.5L20 18.5z"/></clipPath><g class="flask"><path d="M17.5 6h13v11.8l10.7 17.7A6.9 6.9 0 0 1 35.3 45H12.7a6.9 6.9 0 0 1-5.9-9.5L17.5 17.8z" fill="#f0e9ff"/><g clip-path="url(#f)"><g class="slosh"><path d="M-2 28q6-4 12 0t12 0 12 0 12 0 12 0 12 0V46H-2z" fill="#a585ff"/><path d="M-2 34q6 3.5 12 0t12 0 12 0 12 0 12 0 12 0V46H-2z" fill="#7d57e8"/></g><circle class="bub" cx="20" cy="37" r="2.3" fill="#f0e9ff"/><circle class="bub b" cx="28.5" cy="39" r="1.8" fill="#f0e9ff"/></g><rect x="14.5" y="2.5" width="19" height="6.5" rx="3.2" fill="#a585ff"/></g>`,
  web: `<clipPath id="w"><circle cx="24" cy="24" r="20"/></clipPath><circle cx="24" cy="24" r="20" fill="#3f8df2"/><g clip-path="url(#w)"><g class="spin">${[0,44].map(x=>`<g transform="translate(${x} 0)" fill="#4be39b"><path d="M2 12c5-5 13-6 17-2s-1 7-4 9-2 8-6 8-9-10-7-15z"/><path d="M15 31c4-2 9 0 9 4s-4 10-7 9-5-11-2-13z"/><path d="M29 17c4-3 10-2 12 2s-2 6-5 7-3 7-6 5-4-11-1-14z"/></g>`).join('')}</g><path d="M34 0a30 30 0 0 1-12 46h26V0z" fill="#1d4fa8" opacity=".32"/></g>`,
  run: `<g class="gear"><path d="${gear}" fill="#8ba3cf"/><path d="M24 3a21 21 0 0 1 0 42z" fill="#5f79ab" clip-path="url(#g)"/><clipPath id="g"><path d="${gear}"/></clipPath><circle cx="24" cy="24" r="7.5" fill="#22304d"/></g>`,
  save: `<g class="fall"><path d="M24 3v17M16.5 14l7.5 8 7.5-8" fill="none" stroke="#57c1ff" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/></g><path d="M5 25h11l3 5h10l3-5h11v13a6 6 0 0 1-6 6H11a6 6 0 0 1-6-6z" fill="#ffb052"/><path d="M36 25h7v13a6 6 0 0 1-6 6h-8c5-4 7-10 7-19z" fill="#e2842a"/>`,
  agent: `<g class="bob"><path d="M24 10V4.5" stroke="#7d57e8" stroke-width="3.4" stroke-linecap="round"/><circle cx="24" cy="4.5" r="3.4" fill="#c9f25a"/><rect x="6" y="10" width="36" height="28" rx="11" fill="#a585ff"/><path d="M31 10a11 11 0 0 1 11 11v6a11 11 0 0 1-11 11h-6c7-6 9-18 6-28z" fill="#7d57e8"/><rect x="11.5" y="16" width="25" height="15" rx="7.5" fill="#251447"/><g class="eyes" fill="#c9f25a"><circle cx="19" cy="23.5" r="2.9"/><circle cx="29" cy="23.5" r="2.9"/></g><path d="M15 42h18" stroke="#a585ff" stroke-width="4" stroke-linecap="round"/></g>`,
  works: good,
  broke: halves,
  heal: `<g class="heal">${halves}${good}</g>`,
  you: `<g class="ask"><path d="M13 4h22a9 9 0 0 1 9 9v13a9 9 0 0 1-9 9H23l-10.5 9.3c-1.3 1.1-3 .2-2.8-1.5l.9-8.2A9 9 0 0 1 4 26V13a9 9 0 0 1 9-9z" fill="#ffc53a"/><path d="M18.8 15.2c.6-3 2.7-4.5 5.4-4.5 3.1 0 5.4 1.9 5.4 4.7 0 3.9-5.3 3.9-5.3 7.3" fill="none" stroke="#4a2408" stroke-width="4.2" stroke-linecap="round"/><circle cx="24.3" cy="28.6" r="2.6" fill="#4a2408"/></g>`,
  live: `<g class="fly"><g transform="rotate(42 24 24)"><path class="fire" d="M18.5 35h11c0 5-3 7.5-5.5 12.5-2.5-5-5.5-7.5-5.5-12.5z" fill="#ffb52e"/><path d="M16 22L8.5 31.5c-.8 1-.5 6 .3 6.2L17 34zM32 22l7.5 9.5c.8 1 .5 6-.3 6.2L31 34z" fill="#e8432f"/><path d="M24 0c7 5.5 9.5 12.5 9.5 20 0 6.5-1.7 11.5-3.5 15.5H18c-1.8-4-3.5-9-3.5-15.5C14.5 12.5 17 5.5 24 0z" fill="#fff6ef"/><path d="M24 0c7 5.5 9.5 12.5 9.5 20 0 6.5-1.7 11.5-3.5 15.5h-5c3-10 3.5-25-1-35.5z" fill="#f3cdbd"/><path d="M24 0c3.3 2.6 5.6 5.6 7.2 9H16.8C18.4 5.6 20.7 2.6 24 0z" fill="#ff5e4d"/><circle cx="24" cy="18.5" r="5" fill="#8b2350"/><circle cx="24" cy="18.5" r="3" fill="#57c1ff"/></g></g>`,
}

const CSS = `*{transform-box:view-box}
.on .sweep{animation:sweep 1.7s ease-in-out infinite}
@keyframes sweep{0%,100%{transform:translate(-3px,2px) rotate(-7deg)}50%{transform:translate(4px,-2px) rotate(9deg)}}
.on .pen{animation:pen 1.15s ease-in-out infinite}
@keyframes pen{0%{transform:translate(-5px,0)}25%{transform:translate(-1px,-2px)}50%{transform:translate(3px,0)}75%{transform:translate(6px,-2px)}100%{transform:translate(-5px,0)}}
.on .ink{stroke-dasharray:24;animation:ink 1.15s ease-in-out infinite}
@keyframes ink{0%{stroke-dashoffset:24}75%,100%{stroke-dashoffset:0}}
.on .slosh{animation:slosh 1.5s linear infinite}
@keyframes slosh{to{transform:translateX(-24px)}}
.on .flask{transform-origin:24px 42px;animation:rock 1.5s ease-in-out infinite}
@keyframes rock{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}
.on .bub{animation:bub 1.5s ease-in infinite}.on .bub.b{animation-delay:-.8s}
@keyframes bub{0%{transform:translateY(3px);opacity:0}25%{opacity:1}100%{transform:translateY(-13px);opacity:0}}
.on .stamp{transform-origin:24px 24px;animation:stamp .5s cubic-bezier(.25,1.5,.45,1) both}
@keyframes stamp{from{transform:scale(1.7) rotate(-22deg);opacity:0}45%{opacity:1}}
.on .tick{stroke-dasharray:34;animation:tick .32s .3s ease-out both}
@keyframes tick{from{stroke-dashoffset:34}}
.hl{transform:translate(-2.2px,.6px) rotate(-7deg);transform-origin:20px 40px}.hr{transform:translate(2.2px,1.2px) rotate(9deg);transform-origin:28px 40px}
.on .hl{animation:hl .5s cubic-bezier(.2,1.7,.5,1) both}.on .hr{animation:hr .5s cubic-bezier(.2,1.7,.5,1) both}
@keyframes hl{0%,30%{transform:none}}@keyframes hr{0%,30%{transform:none}}
.on .heal .hl,.on .heal .hr{animation-duration:.45s;animation-name:mend;animation-timing-function:cubic-bezier(.5,0,.8,.4)}
@keyframes mend{to{transform:none}}
.heal .stamp{opacity:1}.on .heal .stamp{animation:pop .45s .42s cubic-bezier(.25,1.6,.45,1) both}.on .heal .tick{animation-delay:.6s}
@keyframes pop{0%{transform:scale(.86);opacity:0}1%{opacity:1}}
.on .ask{transform-origin:14px 42px;animation:ask 2.6s cubic-bezier(.3,1.4,.5,1) infinite}
@keyframes ask{0%,70%,100%{transform:none}78%{transform:translateY(-4px) rotate(-7deg)}86%{transform:rotate(5deg)}93%{transform:rotate(-2deg)}}
.on .fire{transform-origin:24px 35px;animation:fire .16s ease-in-out infinite alternate}
@keyframes fire{from{transform:scale(.85,.72)}to{transform:scale(1,1.12)}}
.on .fly{animation:fly 1.1s ease-in-out infinite alternate}
@keyframes fly{from{transform:translate(-1.5px,1.5px)}to{transform:translate(1.5px,-1.5px)}}
.on .needle{transform-origin:24px 24px;animation:needle 2.2s cubic-bezier(.45,0,.4,1) infinite}@keyframes needle{0%,100%{transform:rotate(-38deg)}30%{transform:rotate(64deg)}55%{transform:rotate(8deg)}75%{transform:rotate(40deg)}}
.on .spin{animation:spin 3s linear infinite}@keyframes spin{to{transform:translateX(-44px)}}
.on .pin{animation:pin .5s cubic-bezier(.3,1.5,.5,1) both}@keyframes pin{from{transform:translateY(-22px);opacity:0}}
.on .ripple{transform-origin:24px 42px;animation:rip .6s .3s ease-out both}@keyframes rip{from{transform:scale(.2)}}
.on .arm{transform-origin:22px 14px;animation:arm .7s cubic-bezier(.3,1.7,.5,1) both}@keyframes arm{from{transform:rotate(80deg)}}
.on .gear{transform-origin:24px 24px;animation:gear 2.6s linear infinite}@keyframes gear{to{transform:rotate(360deg)}}
.on .fall{animation:fall 1.1s cubic-bezier(.3,1.4,.5,1) infinite}@keyframes fall{0%{transform:translateY(-6px);opacity:0}35%,80%{transform:none;opacity:1}100%{opacity:0}}
.on .bob{animation:bob 1.2s ease-in-out infinite alternate}@keyframes bob{from{transform:translateY(1.2px)}to{transform:translateY(-1.2px)}}
.on .eyes{transform-origin:24px 23.5px;animation:eyes 2.6s linear infinite}@keyframes eyes{0%,90%,100%{transform:none}95%{transform:scaleY(.1)}}`

/** The cracked halves lean apart even when nothing moves. */
const REST = `*{transform-box:view-box}.off>.hl{transform:translate(-2.2px,.6px) rotate(-7deg);transform-origin:20px 40px}.off>.hr{transform:translate(2.2px,1.2px) rotate(9deg);transform-origin:28px 40px}`

const made = new Map<string, string>()

/** One icon as an SVG document; `isLive` sets it moving. */
export const iconSvg = (name: IconName, isLive = false) => {
  const key = `${name}${isLive ? 1 : 0}`
  let s = made.get(key)
  if (s === undefined) {
    s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 54 54" width="54" height="54"><style>${isLive ? CSS : REST}</style><g class="${isLive ? 'on' : 'off'}">${ART[name]}</g></svg>`
    made.set(key, s)
  }
  return s
}

/** What each icon says to someone who cannot see it. */
export const ICON_ALT: Record<IconName, string> = {
  think: 'Thinking', look: 'Reading', edit: 'Writing code', test: 'Testing', web: 'Looking online', run: 'Running something', save: 'Saving',
  agent: 'A helper is working', works: 'Works', broke: 'Broke', heal: 'Fixed', you: 'Needs you', live: 'Shipped',
}
