// Atlas HUD: skins for Claude that show the work. This file only says which
// part answers which event; flow.ts has what happens, scene.ts and row.tsx
// what is drawn.
import type { Register } from 'claude-code'

import { forget, guard, measure, play, poll, readBackground, readLook, readRow, reset, sessionState, startLook, startPolling, toolEnd, toolStart, turnComplete, turnStart, wear } from './flow'
import { Icon, Row } from './row'
import type { Els } from './row'
import type { SkinId } from './scene'
import { bugAt, sceneSvg } from './scene'
import { SKINS } from './skins'
import type { Call } from './work'
import { ICON, kindOf, parseTests } from './work'

const NAMES: Record<string, SkinId | 'off'> = {
  atlas: 'atlas', career: 'atlas', 'career atlas': 'atlas', blue: 'atlas',
  violet: 'violet', ultraviolet: 'violet', purple: 'violet',
  sunrise: 'sunrise', sun: 'sunrise', orange: 'sunrise',
  off: 'off', none: 'off',
}
const ORDER: readonly SkinId[] = ['atlas', 'violet', 'sunrise']

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await guard($, 'command', () =>
      $.command.register({
        name: 'skin',
        description: 'Switch the look: the next skin, or name one. "launch" and "bug" play the animations.',
        argumentHint: 'atlas | violet | sunrise | off | launch | bug',
        immediate: true,
      }),
    )
    await guard($, 'skin', () => startLook($))
    await guard($, 'other sessions', () => poll($))
    await guard($, 'polling', async () => startPolling($))
    return next(e)
  })

  on('session.end', async ($, e, next) => {
    await guard($, 'goodbye', () => (e.reason === 'clear' ? reset($) : forget($)))
    return next(e)
  })

  on('command.run', { command: 'skin' }, async ($, e) => {
    const word = e.args.trim().toLowerCase()
    const say = (text: string) => ({ text, isTextDisplayOnly: true as const })
    const now = await readLook($)
    if (word === 'launch' || word === 'bug') {
      if (now.skin === 'off') return say('Pick a skin first: /skin atlas, violet or sunrise.')
      await play($, word === 'launch' ? 'ship' : 'bug', true)
      return say(word === 'launch' ? 'Launching.' : 'Boom.')
    }
    if (word === '30' || word === '60') {
      await wear($, { ...now, fps: word === '30' ? 30 : 60 })
      return say(word === '30' ? 'The Career Atlas launch now plays at 30 frames a second, which is easier on the computer.' : 'The Career Atlas launch now plays at 60 frames a second.')
    }
    const skin = word === '' || word === 'next' ? (ORDER[(ORDER.indexOf(now.skin as SkinId) + 1) % ORDER.length] ?? 'atlas') : NAMES[word]
    if (skin === undefined) return say(`There is no skin called "${word}". Try atlas, violet, sunrise or off.`)
    await wear($, { ...now, skin })
    return say(skin === 'off' ? 'Skin off. /skin puts one back on.' : `${SKINS[skin].name} is on.`)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) await guard($, 'turn start', () => turnStart($, e.text))
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) await guard($, 'turn end', () => turnComplete($, e))
    return next(e)
  })

  on('session.state', async ($, e, next) => {
    await guard($, 'waiting', () => sessionState($, e))
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await guard($, 'usage', () => measure($, e))
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const id = await guard($, 'step start', () => toolStart($, e))
    const ran = await next(e)
    await guard($, 'step end', () => toolEnd($, e, ran, id ?? ''))
    return ran
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') return next(e)
    if (e.props.plugin !== 'atlas-hud') return next(e)
    const { skin, fps, job: s, playing } = await readBackground($)
    if (skin === 'off') return next(e)
    const { Shader, Svg } = $.ui.resolve(e)
    const isBug = playing?.kind === 'bug'
    // A preview of the blast breaks the drawing for as long as it plays.
    const view = isBug && playing.isPreview ? { ...s, was: { ...s.now, files: 4, isBroken: false }, now: { ...s.now, files: 4, isBroken: true } } : s
    const source = sceneSvg(skin, { ...view.now, was: view.was, job: view.job, shipped: view.shipped }, { isLaunching: playing?.kind === 'ship', isBlast: isBug, side: e.surface === 'mobile' })
    const alt = `${SKINS[skin].name}: ${view.now.isBroken ? 'something is broken' : view.now.tests >= 1 ? 'the tests pass' : 'the job so far'}`
    const still = <Svg source={source} alt={alt} />
    if (!playing) return still
    if (isBug) {
      return (
        <Shader module="./shaders/bug.ts" values={bugAt(skin, playing.job)}>
          {still}
        </Shader>
      )
    }
    if (skin === 'violet') return <Shader module="./shaders/violet.ts">{still}</Shader>
    if (skin === 'sunrise') return <Shader module="./shaders/sunrise.ts">{still}</Shader>
    if (fps === 30) return <Shader module="./shaders/atlas-30.ts">{still}</Shader>
    return <Shader module="./shaders/atlas.ts">{still}</Shader>
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || e.props.isCollapsed) return next(e)
    const r = await readRow($)
    return (
      <Row
        el={$.ui.resolve(e) as unknown as Els}
        surface={e.surface}
        look={r.look}
        line={r.line}
        jobs={r.others.jobs}
        usage={r.usage}
        now={r.others.now}
        columns={e.props.bodyColumns}
      />
    )
  })

  // A small icon beside each step, so a long answer can be read by its left edge.
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    const row = await next(e)
    if (e.surface === 'terminal') return row
    const call: Call = { tool: String(e.props.tool), input: (e.props.input ?? {}) as Record<string, unknown> }
    const kind = kindOf(call)
    const out = e.props.output as Record<string, unknown> | string | undefined
    const text = typeof out === 'string' ? out : `${out?.stdout ?? ''}\n${out?.stderr ?? ''}`
    const isBad = e.props.isErrored || (kind === 'test' && (parseTests(text)?.failed ?? 0) > 0)
    const name = isBad && !e.props.isInterrupted && (kind === 'test' || kind === 'build' || kind === 'check') ? 'broke' : ICON[kind]
    const el = $.ui.resolve(e) as unknown as Els
    return (
      <el.Box flexDirection="row" alignItems="flex-start" gap={1}>
        <Icon el={el} name={name} size={20} isLive={e.props.isRunning} />
        <el.Box flexDirection="column" flexGrow={1}>
          {row}
        </el.Box>
      </el.Box>
    )
  })
}
