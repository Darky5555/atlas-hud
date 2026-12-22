// Turns the scenes in this folder (GLSL, which a browser can preview) into the
// shader files the Claude app plays (TypeScript against 'claude-code/shader').
//
//   node art/build.mjs
//
// A scene file holds, in order: `//@buffer name {options}` before each function
// that fills a buffer, `//@picture {options}` before the one that draws the
// window, and `//@boxes name {options}` before a pair that draws small sharp
// things over it: `vec4 where(float n)`, the corners of box n (left, bottom,
// right, top, 0 to 1), then `vec4 ink(vec2 uv, float n)`, its premultiplied
// color. Read a buffer with `name_at(uv)`. The rest is plain GLSL ES 3.0.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = join(here, '../hooks/shaders')
export const SCENES = ['atlas', 'violet', 'sunrise', 'bug']

const W = { float: 1, int: 1, bool: 1, vec2: 2, vec3: 3, vec4: 4 }
const vec = n => (n === 1 ? 'float' : `vec${n}`)
/** Names the app gives a shader: type, and what each is called there. */
const GLOBALS = { time: 'float', size: 'vec2', composer: 'vec4' }
const SAME = new Set('abs sign floor trunc fract sqrt sin cos exp log tanh normalize min max mod pow step mix clamp smoothstep'.split(' '))
const ONE = new Set(['length', 'dot'])

function lex(src) {
  const re = /\s+|\/\/@.*|\/\/.*|\/\*[\s\S]*?\*\/|(?:\d+\.\d*|\.\d+|\d+)(?:e[+-]?\d+)?|[A-Za-z_]\w*|\+\+|--|[-+*/<>=!]=|&&|\|\||[-+*/<>=!?:;,.(){}[\]]/y
  const toks = []
  while (re.lastIndex < src.length) {
    const at = re.lastIndex
    const m = re.exec(src)
    if (!m) throw new Error(`cannot read: ${src.slice(at, at + 40)}`)
    const s = m[0]
    if (/^\s/.test(s)) continue
    if (s.startsWith('//@')) toks.push({ k: 'mark', s: s.slice(3).trim() })
    else if (s.startsWith('//') || s.startsWith('/*')) toks.push({ k: 'note', s: s.replace(/^\/\/ ?|^\/\*\s*|\s*\*\/$/g, '') })
    else toks.push({ k: /^[\d.]+/.test(s) && s !== '.' ? 'num' : /^\w/.test(s) ? 'id' : 'op', s })
  }
  return toks
}

export function convert(src, name) {
  const toks = lex(src)
  let i = 0
  const used = new Set(['shader', 'picture', 'vec4'])
  const buffers = new Map()
  const fns = new Map()
  let vals = null
  let scope = [new Map(Object.entries(GLOBALS))]
  const find = n => { for (let s = scope.length - 1; s >= 0; s--) if (scope[s].has(n)) return scope[s].get(n) }
  const peek = (d = 0) => toks[i + d] ?? { k: 'end', s: '' }
  const skipNotes = () => { while (peek().k === 'note') i++ }
  const is = s => { skipNotes(); return peek().k !== 'note' && peek().s === s }
  const eat = s => { skipNotes(); if (peek().s !== s) throw new Error(`${name}: wanted ${s}, got ${toks.slice(i, i + 8).map(t => t.s).join(' ')}`); i++ }
  const id = () => { skipNotes(); if (peek().k !== 'id') throw new Error(`${name}: wanted a name at ${toks.slice(i, i + 8).map(t => t.s).join(' ')}`); return toks[i++].s }
  // An expression is { c: code, t: type, p: precedence, ok: TypeScript knows its width }
  const wrap = (e, t) => {
    if (W[t] === 1 || (e.ok && e.t === t)) return e.c
    used.add(t)
    return `${t}(${e.c})`
  }
  const par = (e, p) => (e.p < p ? `(${e.c})` : e.c)
  const num = s => { const n = Number(s); return String(n) }
  function primary() {
    skipNotes()
    const t = toks[i]
    let e
    if (t.k === 'num') { i++; e = { c: num(t.s), t: 'float', p: 20, ok: true } }
    else if (is('(')) { eat('('); const x = expr(); eat(')'); e = { ...x, c: `(${x.c})`, p: 20, ok: x.ok } }
    else {
      const n = id()
      if (n === 'true' || n === 'false') e = { c: n, t: 'bool', p: 20, ok: true }
      else if (is('(')) {
        eat('(')
        const args = []
        while (!is(')')) { args.push(expr()); if (is(',')) eat(',') }
        eat(')')
        if (n === 'float' || n === 'int') e = { ...args[0], t: 'float' }
        else if (W[n]) { used.add(n); e = { c: `${n}(${args.map(a => a.c).join(', ')})`, t: n, p: 20, ok: true } }
        else if (n.endsWith('_at') && buffers.has(n.slice(0, -3))) e = { c: `${n.slice(0, -3)}.sample(${wrap(args[0], 'vec2')})`, t: 'vec4', p: 20, ok: true }
        else if (n === 'atan2') { used.add('atan'); e = { c: `atan(${args.map(a => a.c).join(', ')})`, t: 'float', p: 20, ok: true } }
        else if (SAME.has(n) || ONE.has(n)) {
          used.add(n)
          const w = Math.max(...args.map(a => W[a.t]))
          const t2 = ONE.has(n) ? 'float' : vec(w)
          e = { c: `${n}(${args.map(a => a.c).join(', ')})`, t: t2, p: 20, ok: W[t2] === 1 || args.every(a => W[a.t] === 1 || a.ok) }
        } else {
          const f = fns.get(n)
          if (!f) throw new Error(`${name}: no function ${n}`)
          e = { c: `${n}(${args.map((a, k) => wrap(a, f.params[k].t)).join(', ')})`, t: f.t, p: 20, ok: true }
        }
      } else {
        const ty = find(n)
        if (!ty) throw new Error(`${name}: no name ${n}`)
        if (GLOBALS[n] && scope.slice(1).every(s => !s.has(n))) used.add(n)
        e = { c: vals?.has(n) && !scope.slice(1).some(s => s.has(n)) ? `set.${n}` : n, t: ty, p: 20, ok: true }
      }
    }
    while (peek().k !== 'note' && (is('.') || is('++'))) {
      if (is('++')) { eat('++'); e = { c: `${e.c}++`, t: e.t, p: 18, ok: true }; continue }
      eat('.')
      const s = id()
      e = { c: `${e.ok && e.p === 20 ? e.c : wrap({ ...e, ok: false }, e.t)}.${s}`, t: vec(s.length), p: 20, ok: true }
    }
    return e
  }
  function unary() {
    if (is('-')) { eat('-'); const e = unary(); return { c: `-${par(e, 16)}`, t: e.t, p: 16, ok: W[e.t] === 1 } }
    if (is('!')) { eat('!'); const e = unary(); return { c: `!${par(e, 16)}`, t: 'bool', p: 16, ok: true } }
    return primary()
  }
  const LEVELS = [['||'], ['&&'], ['==', '!='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/']]
  function binary(l) {
    if (l === LEVELS.length) return unary()
    let a = binary(l + 1)
    for (;;) {
      skipNotes()
      const op = LEVELS[l].find(o => peek().k === 'op' && peek().s === o)
      if (!op) return a
      i++
      const b = binary(l + 1)
      const p = 5 + l
      const logic = l < 4
      const t = logic ? 'bool' : vec(Math.max(W[a.t], W[b.t]))
      const op2 = op === '==' ? '===' : op === '!=' ? '!==' : op
      a = { c: `${par(a, p)} ${op2} ${par(b, op === '-' || op === '/' ? p + 1 : p)}`, t, p, ok: W[t] === 1 }
    }
  }
  function expr() {
    const c = binary(0)
    if (!is('?')) return c
    eat('?')
    const a = expr()
    eat(':')
    const b = expr()
    return { c: `${par(c, 4)} ? ${par(a, 4)} : ${par(b, 3)}`, t: a.t, p: 3, ok: W[a.t] === 1 || (a.ok && b.ok) }
  }
  const lines = []
  let depth = 0
  const emit = s => lines.push('  '.repeat(depth) + s)
  function decl(kw) {
    const t = id()
    const parts = []
    do {
      if (is(',')) eat(',')
      const n = id()
      let init = null
      if (is('=')) { eat('='); init = expr() }
      scope.at(-1).set(n, t)
      parts.push(`${n} = ${init ? wrap(init, t) : t === 'bool' ? 'false' : W[t] === 1 ? '0' : (used.add(t), `${t}(0)`)}`)
    } while (is(','))
    return `${kw} ${parts.join(', ')}`
  }
  function assign() {
    const l = unary()
    skipNotes()
    const op = peek().s
    if (op === '=') { eat('='); return `${l.c} = ${wrap(expr(), l.t)}` }
    if (['+=', '-=', '*=', '/='].includes(op)) {
      i++
      const r = expr()
      if (W[l.t] === 1) return `${l.c} ${op} ${r.c}`
      used.add(l.t)
      const p = op[0] === '+' || op[0] === '-' ? 9 : 10
      return `${l.c} = ${l.t}(${l.c} ${op[0]} ${par(r, op[0] === '-' || op[0] === '/' ? p + 1 : p)})`
    }
    return l.c
  }
  const isType = () => peek().k === 'id' && W[peek().s] && peek(1).k === 'id'
  function block() { // statements up to the closing brace, or one statement
    scope.push(new Map())
    depth++
    if (is('{')) { eat('{'); while (!is('}')) statement(); eat('}') } else statement()
    depth--
    scope.pop()
  }
  function statement() {
    if (peek().k === 'note') { emit(`// ${toks[i++].s}`); return }
    if (is(';')) { eat(';'); return }
    if (is('{')) { emit('{'); block(); emit('}'); return }
    if (is('return')) { i++; if (is(';')) { eat(';'); emit('return'); return } const e = expr(); eat(';'); emit(`return ${wrap(e, retType)}`); return }
    if (is('break') || is('continue')) { emit(toks[i++].s); eat(';'); return }
    if (is('if')) {
      i++; eat('('); const c = expr(); eat(')')
      emit(`if (${c.c}) {`); block()
      if (is('else')) { eat('else'); emit('} else {'); block() }
      emit('}'); return
    }
    if (is('for')) {
      i++; eat('('); scope.push(new Map())
      const a = decl('let'); eat(';'); const b = expr(); eat(';'); const c = assign(); eat(')')
      emit(`for (${a}; ${b.c}; ${c}) {`); block(); emit('}'); scope.pop(); return
    }
    if (isType()) { emit(decl('let')); eat(';'); return }
    emit(assign()); eat(';')
  }
  let retType = 'float'
  let mark = null
  const passes = []
  let picture = '{}'
  while (i < toks.length) {
    const t = peek()
    if (t.k === 'note') { emit(`// ${toks[i++].s}`); continue }
    if (t.k === 'mark') {
      i++
      const [, kind, rest] = t.s.match(/^(\w+)\s*(.*)$/)
      if (kind === 'values') {
        used.add('values'); vals = new Set()
        emit(`const set = values(${rest})`)
        for (const m of rest.matchAll(/(\w+)\s*:/g)) { vals.add(m[1]); scope[0].set(m[1], 'float') }
      } else mark = { kind, rest }
      continue
    }
    if (is('const')) { i++; emit(decl('const')); eat(';'); continue }
    const ty = id(); const n = id()
    eat('(')
    const params = []
    while (!is(')')) { const pt = id(); params.push({ t: pt, n: id() }); if (is(',')) eat(',') }
    eat(')')
    retType = ty
    scope.push(new Map(params.map(p => [p.n, p.t])))
    const ts = t2 => (t2 === 'bool' ? 'boolean' : W[t2] === 1 ? 'number' : t2)
    if (mark?.kind === 'buffer') {
      const [, bn, opt] = mark.rest.match(/^(\w+)\s*(.*)$/)
      buffers.set(bn, true); used.add('buffer'); passes.push(bn)
      emit(`const ${bn} = buffer(${opt || '{}'}, ({ uv: ${params[0].n} }) => {`)
      block(); emit('})')
    } else if (mark?.kind === 'boxes' && params.length === 1) {
      const [, bn, opt] = mark.rest.match(/^(\w+)\s*\{(.*)\}$/)
      used.add('shapes'); used.add('vec2'); used.add('vec4'); used.add('mix'); used.add('mod'); used.add('step')
      passes.push(bn)
      emit(`function ${bn}Box(${params[0].n}: number): vec4 {`); block(); emit('}')
      scope.pop()
      eat('vec4'); id(); eat('('); eat('vec2'); const a = id(); eat(','); eat('float'); const b = id(); eat(')')
      scope.push(new Map([[a, 'vec2'], [b, 'float']]))
      emit(`function ${bn}Ink(${a}: vec2, ${b}: number): vec4 {`); block(); emit('}')
      emit(`const ${bn} = shapes(`)
      emit(`  { count: 4, draw: 'strip', ${opt.trim()} },`)
      emit('  (v, n) => {')
      emit(`    const b = ${bn}Box(n)`)
      emit('    return { at: vec2(vec2(mix(b.x, b.z, mod(v, 2)), mix(b.y, b.w, step(1.5, v))) * 2 - 1), a: vec4(n) }')
      emit('  },')
      emit(`  ({ uv, a }) => ${bn}Ink(uv, a.x),`)
      emit(')')
    } else if (mark?.kind === 'picture') {
      passes.push('show')
      picture = mark.rest || '{}'
      emit(`const show = picture(({ uv: ${params[0].n} }) => {`); block(); emit('})')
    } else {
      fns.set(n, { t: ty, params })
      params.forEach(p => W[p.t] > 1 && used.add(p.t)); if (W[ty] > 1) used.add(ty)
      emit(`function ${n}(${params.map(p => `${p.n}: ${ts(p.t)}`).join(', ')}): ${ts(ty)} {`); block(); emit('}')
    }
    emit('')
    scope.pop()
    mark = null
  }
  const opts = picture.replace(/^\{\s*|\s*\}$/g, '')
  return [
    `// Made from art/${name}.glsl by art/build.mjs: change that file, then run it.`,
    `import { ${[...used].sort().join(', ')} } from 'claude-code/shader'`,
    '',
    ...lines,
    `export default shader({ ${opts ? `${opts}, ` : ''}passes: [${passes.join(', ')}] })`,
    '',
  ].join('\n')
}

/** A scene's GLSL with the shared helpers put in where it asks for them. */
export const source = name =>
  readFileSync(join(here, `${name}.glsl`), 'utf8').replace(/^\/\/@use (\w+)$/gm, (_, f) => readFileSync(join(here, `${f}.glsl`), 'utf8'))

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { existsSync, mkdirSync } = await import('node:fs')
  mkdirSync(out, { recursive: true })
  for (const s of SCENES) if (existsSync(join(here, `${s}.glsl`))) writeFileSync(join(out, `${s}.ts`), convert(source(s), s))
  // The rocket scene is the heavy one: at half the frames a second it plays on any GPU.
  writeFileSync(join(out, 'atlas-30.ts'), convert(source('atlas').replace('fps: 60', 'fps: 30'), 'atlas'))
}
