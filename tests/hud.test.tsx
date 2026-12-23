import { expect, mock, test } from 'claude-code/testing'
import type { On, RenderInput } from 'claude-code'
import { sceneSvg } from '../hooks/scene'

const NOW = Date.parse('2026-12-22T12:00:00Z')

type World = { themes: unknown[]; cleared: number; answer: { text: string; isError?: true }; branch: string }

/** A stand-in app beneath the plugin: each component draws one Text naming it. */
const world = (on: On, stored: Record<string, unknown> = {}) => {
  const w: World = { themes: [], cleared: 0, answer: { text: '' }, branch: 'main' }
  const clock = mock.clock(on, { now: NOW })
  // The file every session on the computer shares, with the test's hands on it.
  const store = new Map<string, unknown>(Object.entries(stored))
  on('store.get', (_, e) => ({ value: store.get(e.key) }) as never)
  on('store.set', (_, e) => {
    store.set(e.key, e.value)
    return { value: undefined } as never
  })
  on('store.delete', (_, e) => {
    store.delete(e.key)
    return { value: undefined } as never
  })
  on('store.keys', () => ({ value: [...store.keys()] }))
  on('theme.set', (_, e) => {
    w.themes.push(e)
    return { value: { isDrawn: true } } as never
  })
  on('theme.clear', () => {
    w.cleared += 1
    return { value: { isDrawn: true } } as never
  })
  on('ui.toast', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'skin' } }) as never)
  on('session.id', () => ({ value: 'me' }))
  on('session.root', () => ({ value: '/work/atlas' }))
  on('session.cwd', () => ({ value: '/work/atlas' }))
  on('session.start', () => ({ cwd: '/work/atlas' }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: `${w.branch}\n`, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('session.state', (_, e) => ({ status: e.status }))
  on('session.measure', () => ({ changed: [] }))
  on('tool.call', () => ({ result: { stdout: w.answer.text, stderr: '' }, text: w.answer.text, ...(w.answer.isError ? { isError: true } : {}) }) as never)
  on('ui.render', ($, e: RenderInput) => {
    const { Text } = $.ui.resolve(e)
    return <Text>{`engine ${e.component}`}</Text>
  })
  return Object.assign(w, { clock, store })
}

const BACK = { plugin: 'atlas-hud', component: 'Backdrop', surface: 'desktop', props: { scene: 'atlas', plugin: 'atlas-hud', glass: false } } as const
const ROW = {
  plugin: 'atlas-hud',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 8, bodyColumns: 140, scroll: { offset: 0, bodyRows: 8 }, view: {} },
} as const
const START = { source: 'startup', isInteractive: true, cwd: '/work/atlas' } as never
const done = (turnId: string) => ({ answer: 'ok', durationMs: 4000, isAborted: false, turnId, reason: 'answer' }) as never

test('a session starts in the saved skin, and /skin changes it for good', async ($, on) => {
  const w = world(on, { look: { skin: 'violet', fps: 60 } })
  await $.session.start(START)
  expect((w.themes[0] as { backdrop: { scene: string } }).backdrop.scene).toBe('violet')
  expect((await $.command.run({ command: 'skin', args: '' } as never)).text).toBe('Sunrise is on.')
  expect((await $.command.run({ command: 'skin', args: 'Career Atlas' } as never)).text).toBe('Career Atlas is on.')
  expect((await $.command.run({ command: 'skin', args: 'green' } as never)).text).toContain('no skin called "green"')
  expect(w.store.get('look')).toEqual({ skin: 'atlas', fps: 60 })
  await $.command.run({ command: 'skin', args: 'off' } as never)
  expect(w.cleared).toBe(1)
  const back = await $.ui.mount(BACK)
  expect(await back.find({ type: 'Svg' })).toBe(undefined)
})

test('a job from first read to launch', async ($, on) => {
  const w = world(on)
  await $.session.start(START)
  const back = await $.ui.mount(BACK)
  const row = await $.ui.mount({ ...ROW, surface: 'desktop' })
  const drawing = async () => String((await back.find({ type: 'Svg' }))?.props.source)
  const says = async (t: string | RegExp) => (await row.find({ type: 'Text', text: t })) !== undefined
  const shader = async () => (await back.find({ type: 'Shader' }))?.props.module

  await $.turn.start({ text: 'fix the map', turnId: 't1' })
  expect(await says('Thinking')).toBe(true)
  const empty = await drawing()
  await $.tool.call({ tool: 'Read', file_path: '/work/atlas/map.js' })
  await $.tool.call({ tool: 'Edit', file_path: '/work/atlas/map.js', old_string: 'a', new_string: 'b' })
  expect((await drawing()) === empty).toBe(false)
  expect(await says('Changing map.js')).toBe(true)

  // Tests fail: the blast plays, then stops by itself, and the row says so.
  w.answer = { text: 'Exit code 1\nTests  1 failed | 9 passed (10)', isError: true }
  await $.tool.call({ tool: 'Bash', command: 'npm test' })
  expect(await says('1 test fails')).toBe(true)
  expect(await shader()).toBe('hooks/shaders/bug.ts')
  await w.clock.advance(9000)
  expect(await shader()).toBe(undefined)
  expect(await drawing()).toContain('#ff5e4d')

  w.answer = { text: 'Tests  10 passed (10)' }
  await $.tool.call({ tool: 'Bash', command: 'npm test' })
  expect(await says('Fixed')).toBe(true)

  // A push of the branch checked out: main here, so it ships.
  w.answer = { text: 'a1..b2  main -> main' }
  await $.tool.call({ tool: 'Bash', command: 'git push' })
  expect(await says('Shipped')).toBe(true)
  expect(await shader()).toBe('hooks/shaders/atlas.ts')
  await $.turn.complete(done('t1'))
  await w.clock.advance(14_000)
  expect(await shader()).toBe(undefined)
  expect((w.store.get('job:me')) as object).toMatchObject({ name: 'atlas', state: 'live', about: 'fix the map' })
})

test('a side branch, a declined command and a missing program set nothing off', async ($, on) => {
  const w = world(on)
  w.branch = 'claude/side'
  await $.session.start(START)
  const back = await $.ui.mount(BACK)
  await $.turn.start({ text: 'go', turnId: 't1' })
  for (const [command, answer] of [
    ['git push', { text: 'ok' }],
    ['npm test', { text: "The user doesn't want to proceed with this tool use.", isError: true }],
    ['npm test', { text: 'Exit code 127\nnpm: command not found', isError: true }],
  ] as const) {
    w.answer = answer as World['answer']
    await $.tool.call({ tool: 'Bash', command })
    expect(await back.find({ type: 'Shader' })).toBe(undefined)
  }
})

test('waiting on the person takes over the row, then gives it back', async ($, on) => {
  const w = world(on)
  await $.session.start(START)
  await $.turn.start({ text: 'go', turnId: 't1' })
  const row = await $.ui.mount({ ...ROW, surface: 'desktop' })
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  expect(await row.find({ type: 'Text', text: 'Needs you' })).toBeDefined()
  expect(w.store.get('job:me')).toMatchObject({ state: 'you' })
  await $.session.state({ status: 'busy' })
  expect(await row.find({ type: 'Text', text: 'Needs you' })).toBe(undefined)
  expect(await row.find({ type: 'Text', text: 'Thinking' })).toBeDefined()
})

test('another project that needs the person shows here, and its skin follows', async ($, on) => {
  const w = world(on)
  await $.session.start(START)
  const row = await $.ui.mount({ ...ROW, surface: 'desktop' })
  w.store.set('job:other', { name: 'falkenpass', state: 'you', at: NOW, about: 'add the shop' })
  w.store.set('job:twin', { name: 'atlas', state: 'broke', at: NOW, about: 'redo the footer' })
  w.store.set('job:old', { name: 'gone', state: 'you', at: NOW - 48 * 3_600_000 })
  w.store.set('look', { skin: 'sunrise', fps: 60 })
  await w.clock.advance(16_000)
  expect(await row.find({ type: 'Text', text: 'falkenpass needs you' })).toBeDefined()
  expect(await row.find({ type: 'Text', text: 'atlas (redo the footer) is broken' })).toBeDefined()
  expect(w.store.get('job:old')).toBe(undefined)
  expect((w.themes.at(-1) as { backdrop: { scene: string } }).backdrop.scene).toBe('sunrise')
})

test('usage sits in the row on every width and surface', async ($, on) => {
  world(on)
  await $.session.start(START)
  await $.session.measure({
    context: { tokens: 1, window: 100, percent: 20 },
    rateLimits: [
      { kind: 'seven_day', percentUsed: 31 },
      { kind: 'five_hour', percentUsed: 62, resetsAt: '2026-12-22T13:20:00Z' },
    ],
    changed: [],
  } as never)
  for (const surface of ['desktop', 'terminal'] as const) {
    for (const bodyColumns of [40, 90, 140]) {
      const row = await $.ui.mount({ ...ROW, props: { ...ROW.props, bodyColumns }, surface })
      expect(await row.find({ type: 'Text', text: /^62% of 5 hours/ })).toBeDefined()
      expect((await row.find({ type: 'Text', text: '31% of week' })) !== undefined).toBe(bodyColumns === 140)
      await row.unmount()
    }
  }
})

test('/skin launch and bug only play: the job stays as it was', async ($, on) => {
  const w = world(on)
  await $.session.start(START)
  const back = await $.ui.mount(BACK)
  const before = (await back.find({ type: 'Svg' }))?.props.source
  for (const word of ['launch', 'bug']) {
    await $.command.run({ command: 'skin', args: word } as never)
    expect(await back.find({ type: 'Shader' })).toBeDefined()
    // Still up while the app is slow to start it, then gone.
    await w.clock.advance(word === 'launch' ? 12_000 : 7000)
    expect(await back.find({ type: 'Shader' })).toBeDefined()
    await w.clock.advance(2000)
    expect(await back.find({ type: 'Shader' })).toBe(undefined)
    expect((await back.find({ type: 'Svg' }))?.props.source).toBe(before)
  }
})

test('details stay behind the words for a big moment only', () => {
  const now = { files: 4, edits: 2, tests: 0.5, isBroken: false }
  const bad = { ...now, isBroken: true }
  for (const skin of ['atlas', 'violet', 'sunrise'] as const) {
    const isPlain = (v: typeof now, was: typeof now) => sceneSvg(skin, { ...v, was, job: 0, shipped: 2 }).includes('class="seen"') === false
    expect(isPlain(now, { ...now, files: 1 })).toBe(true)
    expect(isPlain(bad, bad)).toBe(true)
    expect(isPlain(bad, now)).toBe(false)
    expect(isPlain({ ...now, tests: 1 }, now)).toBe(false)
  }
})

test('the map goes by itself once it has been seen', async ($, on) => {
  const w = world(on)
  await $.session.start(START)
  const back = await $.ui.mount(BACK)
  const isOpen = async () => String((await back.find({ type: 'Svg' }))?.props.source).includes('class="seen"')
  expect(await isOpen()).toBe(false)
  w.answer = { text: 'Tests  21 passed (21)' }
  await $.tool.call({ tool: 'Bash', command: 'npm test' })
  expect(await isOpen()).toBe(true)
  await w.clock.advance(5300)
  expect(await isOpen()).toBe(false)
})

test('the app takes the wrapping round its own step row', async $ => {
  // No stand-in here: the app's real row is in the tree, and it refuses some props around it.
  for (const surface of ['desktop', 'mobile', 'vscode'] as const) {
    for (const isRunning of [true, false]) {
      const ui = await $.ui.mount({
        plugin: 'atlas-hud', component: 'ToolUse', requestId: 'u2', surface,
        props: { tool_use_id: 'u2', tool: 'Read', input: { file_path: '/a.ts' }, isRunning, isErrored: false, isInterrupted: false },
      })
      expect((await ui.find({ type: 'Svg' }))?.props.alt).toBe('Reading')
      await ui.unmount()
    }
  }
})

test('a step keeps its own row, with an icon beside it off the terminal', async ($, on) => {
  world(on)
  for (const surface of ['desktop', 'mobile', 'vscode', 'terminal'] as const) {
    const ui = await $.ui.mount({
      plugin: 'atlas-hud', component: 'ToolUse', requestId: 'u1', surface,
      props: { tool_use_id: 'u1', tool: 'Bash', input: { command: 'npm test' }, isRunning: false, isErrored: true, isInterrupted: false },
    })
    expect(await ui.find({ type: 'Text', text: 'engine ToolUse' })).toBeDefined()
    expect((await ui.find({ type: 'Svg' }))?.props.alt).toBe(surface === 'terminal' ? undefined : 'Broke')
    await ui.unmount()
  }
})
