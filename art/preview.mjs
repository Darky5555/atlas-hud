// Makes a page that plays the scenes in this folder in a browser, outside the app.
//
//   node art/preview.mjs > preview.html
import { fileURLToPath } from 'node:url'
import { SCENES, source } from './build.mjs'

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform float time; uniform vec2 size; uniform vec4 composer;
#define atan2(y, x) atan(y, x)
`
/** One program per `//@` mark, all sharing the same code. */
function passes(name) {
  const src = source(name)
  const marks = [...src.matchAll(/^\/\/@(\w+)\s*(.*)$/gm)].map(m => ({ kind: m[1], rest: m[2], at: m.index + m[0].length }))
  const buffers = marks.filter(m => m.kind === 'buffer').map(m => m.rest.match(/^\w+/)[0])
  const set = marks.find(m => m.kind === 'values')
  const names = set ? [...set.rest.matchAll(/(\w+)\s*:/g)].map(m => m[1]) : []
  const head = HEAD + names.map(n => `uniform float ${n};\n`).join('') + buffers.map(b => `uniform sampler2D ${b}_t;\nvec4 ${b}_at(vec2 p) { return texture(${b}_t, p); }\n`).join('')
  const fns = at => [...src.slice(at).matchAll(/vec4 (\w+)\(/g)].map(m => m[1])
  return { names, buffers, list: marks.filter(m => m.kind !== 'values').map(m => {
    const [a, b] = fns(m.at)
    const nm = m.kind === 'picture' ? 'show' : m.rest.match(/^\w+/)[0]
    const opt = Function(`return (${m.rest.replace(/^\w+\s*/, '') || '{}'})`)()
    const boxes = m.kind === 'boxes'
    return { nm, kind: m.kind, opt,
      vert: HEAD.concat(boxes ? head.slice(HEAD.length) + src.replace(/fwidth/g, '') : '') + (boxes
        ? `flat out float n; out vec2 uv; void main() { n = float(gl_InstanceID); vec4 b = ${a}(n); float v = float(gl_VertexID); uv = vec2(mix(b.x, b.z, mod(v, 2.0)), mix(b.y, b.w, step(1.5, v))); gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }`
        : 'out vec2 uv; void main() { uv = vec2(gl_VertexID == 1 ? 2.0 : 0.0, gl_VertexID == 2 ? 2.0 : 0.0); gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }'),
      frag: head + src + `\nin vec2 uv; ${boxes ? 'flat in float n;' : ''} out vec4 color; void main() { color = ${boxes ? `${b}(uv, n)` : `${a}(uv)`}; }`,
    }
  }) }
}

function play(scene, canvas, values = {}, sharp = 1) {
  const g = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true })
  g.getExtension('EXT_color_buffer_float'); g.getExtension('OES_texture_float_linear')
  const sh = (k, s, nm) => { const o = g.createShader(k); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) { const log = g.getShaderInfoLog(o); const l = +(log.match(/0:(\d+)/) || [])[1]; console.error(nm, log.slice(0, 300), s.split('\n')[l - 1]) } return o }
  const list = scene.list.map(p => { const pr = g.createProgram(); g.attachShader(pr, sh(g.VERTEX_SHADER, p.vert, p.nm)); g.attachShader(pr, sh(g.FRAGMENT_SHADER, p.frag, p.nm)); g.linkProgram(pr); return { ...p, pr } })
  const tex = {}
  let done = false
  const [W, H] = [canvas.clientWidth, canvas.clientHeight]
  canvas.width = W * sharp; canvas.height = H * sharp
  g.bindVertexArray(g.createVertexArray())
  return t => {
    for (const p of list) {
      if (p.opt.once && done) continue
      g.useProgram(p.pr)
      const u = (n, ...v) => { const l = g.getUniformLocation(p.pr, n); if (l) g['uniform' + v.length + 'f'](l, ...v) }
      u('time', t); u('size', W, H); u('composer', ...(play.composer ?? [0.2, 0.05, 0.8, 0.15]))
      for (const n of scene.names) u(n, values[n] ?? 0)
      scene.buffers.forEach((b, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, b === p.nm ? null : tex[b]?.t ?? null); const l = g.getUniformLocation(p.pr, b + '_t'); if (l) g.uniform1i(l, i) })
      if (p.kind === 'buffer') {
        if (!tex[p.nm]) {
          const w = p.opt.size?.[0] ?? Math.round(W * (p.opt.scale ?? sharp)), h = p.opt.size?.[1] ?? Math.round(H * (p.opt.scale ?? sharp)), tx = g.createTexture(), f = g.createFramebuffer(), wrap = p.opt.wrap === 'repeat' ? g.REPEAT : g.CLAMP_TO_EDGE
          g.activeTexture(g.TEXTURE15); g.bindTexture(g.TEXTURE_2D, tx)
          p.opt.float ? g.texImage2D(g.TEXTURE_2D, 0, p.opt.float === 32 ? g.RGBA32F : g.RGBA16F, w, h, 0, g.RGBA, g.FLOAT, null) : g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null)
          const near = p.opt.filter === 'nearest' ? g.NEAREST : g.LINEAR
          g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, near); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, near); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, wrap); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, wrap)
          g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tx, 0)
          tex[p.nm] = { t: tx, f, w, h }
        }
        g.bindFramebuffer(g.FRAMEBUFFER, tex[p.nm].f); g.viewport(0, 0, tex[p.nm].w, tex[p.nm].h)
      } else { g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, canvas.width, canvas.height) }
      if (p.kind === 'boxes') {
        g.enable(g.BLEND); p.opt.blend === 'add' ? g.blendFunc(g.ONE, g.ONE) : g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA)
        g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, p.opt.instances); g.disable(g.BLEND)
      } else g.drawArrays(g.TRIANGLES, 0, 3)
    }
    done = true
  }
}

export const page = (scenes = SCENES) => `<!doctype html><meta charset="utf-8"><title>Atlas HUD scenes</title>
<style>body{margin:0;background:#06090f;color:#dde;font:15px system-ui}canvas{width:100vw;height:calc(100vh - 44px);display:block}nav{height:44px;display:flex;gap:8px;align-items:center;padding:0 12px}button{font:inherit}</style>
<nav></nav><canvas></canvas><script>
const SCENES=${JSON.stringify(Object.fromEntries(scenes.map(s => [s, passes(s)])))}
${play}
let run=0
const go=(n,v)=>{const me=++run,c=document.createElement('canvas');document.querySelector('canvas').replaceWith(c);const d=play(SCENES[n],c,v,Math.min(devicePixelRatio,2)),t0=performance.now();(function f(){if(me!==run)return;const t=(performance.now()-t0)/1000;d(t);if(t<9)requestAnimationFrame(f)})()}
for(const n in SCENES)for(const k of n==='bug'?[0,1,2]:[0]){const b=document.createElement('button');b.textContent=n==='bug'?'bug '+(k+1):n;b.onclick=()=>go(n,{kind:k});document.querySelector('nav').append(b)}
</script>`
if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(page())
