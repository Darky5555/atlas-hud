// What happens when: turns, tool calls, launches, blasts, usage and the other
// sessions. Every function here is called from register.tsx.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, SessionMeasureInput, SessionState, ToolCallInput, ToolCallResult, TurnCompleteInput } from 'claude-code'

import type { Look, Scene, Show, Usage } from '../types'
import { EMPTY, isMoment, isWon } from './scene'
import { fullLook, isSkin, plainLook } from './skins'
import type { Call, Job, JobState, Limit, Line } from './work'
import { after, base, doing, limitName, parseTests, pushTarget, shellKind, wrap } from './work'

// The values the drawings read. Writing one draws again whatever read it.
const FIRST_LOOK: Look = { skin: 'atlas', fps: 60 }
const NEW_SCENE: Scene = { now: EMPTY, was: EMPTY, job: 0, shipped: 0, isShipped: false, isSaved: false }
const NO_USAGE: Usage = { limits: [], alerted: {} }

const look = atom({ plugin: 'atlas-hud', key: 'look' } as const, FIRST_LOOK, { shape: 'look-1' })
const scene = atom({ plugin: 'atlas-hud', key: 'scene' } as const, NEW_SCENE, { shape: 'scene-1' })
const show = atom({ plugin: 'atlas-hud', key: 'show' } as const, null as Show | null, { shape: 'show-1' })
const line = atom({ plugin: 'atlas-hud', key: 'line' } as const, null as (Line & { isLive: boolean }) | null, { shape: 'line-1' })
const waiting = atom({ plugin: 'atlas-hud', key: 'waiting' } as const, null as Line | null, { shape: 'waiting-1' })
const usage = atom({ plugin: 'atlas-hud', key: 'usage' } as const, NO_USAGE, { shape: 'usage-2' })
const others = atom({ plugin: 'atlas-hud', key: 'others' } as const, { now: 0, jobs: [] as Job[] }, { shape: 'others-1' })

export async function readLook($: EngineInterface) {
  return read($, look)
}

export async function readBackground($: EngineInterface) {
  return { ...(await read($, look)), job: await read($, scene), playing: await read($, show) }
}

export async function readRow($: EngineInterface) {
  const now = (await read($, waiting)) ?? (await read($, line)) ?? { icon: 'think' as const, text: 'Ready', isLive: false }
  return { look: await read($, look), line: { isLive: true, ...now }, usage: await read($, usage), others: await read($, others) }
}

// How long each stays up. The launch runs 8.4 seconds and the blast 2.7, and
// both end clear; the app needs up to 4 more to get one started.
const SHIP_MS = 13_000
const BUG_MS = 8000
/** The map of the job fades out by then (`seen` in scene.ts). */
const MOMENT_MS = 5200
const POLL_MS = 15_000
/** A row this old comes from a session that never said goodbye. */
const STALE_MS = 24 * 3_600_000

// These start over on a reload; that only loses the turn in flight.
const running = new Map<string, Line>()
let read4 = new Set<string>()
let edited = new Set<string>()
let edits = 0
let turnFiles = new Set<string>()
let turnShipped = false
let calls = 0
let shows = 0

/** Runs `run`; a failure goes to the debug log and never stops Claude's own work. */
export async function guard<T>($: EngineInterface, name: string, run: () => Promise<T>): Promise<T | undefined> {
  try {
    return await run()
  } catch (err) {
    $.ui.log(`atlas-hud: ${name} failed: ${err instanceof Error ? err.message : String(err)}`, { to: 'debug' })
    return undefined
  }
}

// ---------- The skin ----------

/** Paints the skin. A build that takes no text styles gets the colors and the background alone. */
export async function paint($: EngineInterface, l: Look) {
  if (l.skin === 'off') {
    await $.theme.clear()
    return
  }
  try {
    await $.theme.set(fullLook(l.skin))
  } catch {
    await $.theme.set(plainLook(l.skin))
  }
}

const asLook = (v: unknown): Look | undefined => {
  const o = v as Partial<Look> | null | undefined
  if (!o || !(o.skin === 'off' || isSkin(o.skin))) return undefined
  return { skin: o.skin, fps: o.fps === 30 ? 30 : 60 }
}

export async function startLook($: EngineInterface) {
  const saved = asLook(await $.store.get('look')) ?? FIRST_LOOK
  await update($, look, () => saved)
  await paint($, saved)
}

export async function wear($: EngineInterface, l: Look) {
  await update($, look, () => l)
  await $.store.set('look', l)
  await paint($, l)
}

// ---------- Launches and blasts ----------

async function endShow($: EngineInterface, id: number) {
  const s = await read($, show)
  if (!s || s.id !== id) return
  await update($, scene, v => settle(v))
  await update($, show, () => null)
}

/** The job as it stands, with nothing new to move; a shipped one makes room for the next. */
const settle = (v: Scene): Scene =>
  v.isShipped ? { ...NEW_SCENE, job: v.job + 1, shipped: Math.min(3, v.shipped + 1) } : { ...v, was: v.now }

export async function play($: EngineInterface, kind: Show['kind'], isPreview: boolean) {
  const now = await $.clock.now()
  const ms = kind === 'ship' ? SHIP_MS : BUG_MS
  const id = now * 10 + (shows++ % 10)
  const { job } = await read($, scene)
  await update($, show, () => ({ kind, id, until: now + ms, job, isPreview }))
  $.clock.after(ms, () => void guard($, 'end of a show', () => endShow($, id)))
}

// ---------- Turns ----------

function newJob() {
  read4 = new Set()
  edited = new Set()
  edits = 0
}

export async function turnStart($: EngineInterface, text: string) {
  running.clear()
  turnFiles = new Set()
  turnShipped = false
  const s = await read($, scene)
  // Tested, saved or shipped work is over: what is asked next is a new job.
  if (s.isShipped || ((s.isSaved || isWon(s.now)) && !s.now.isBroken)) {
    newJob()
    await update($, scene, v => (v.isShipped ? settle(v) : { ...NEW_SCENE, job: v.job + 1, shipped: v.shipped }))
  }
  await update($, line, () => ({ icon: 'think' as const, text: 'Thinking', isLive: true }))
  await tell($, 'work', text)
}

export async function turnComplete($: EngineInterface, e: TurnCompleteInput) {
  running.clear()
  const { now } = await read($, scene)
  const last = wrap(now, { edits: turnFiles.size, isShipped: turnShipped, isAborted: e.isAborted })
  await update($, line, () => ({ ...last, isLive: false }))
  await update($, waiting, () => null)
  await tell($, now.isBroken ? 'broke' : turnShipped ? 'live' : 'done')
}

export async function sessionState($: EngineInterface, e: SessionState) {
  if (e.status !== 'waiting') {
    if ((await read($, waiting)) === null) return
    await update($, waiting, () => null)
    if (e.status === 'busy') await tell($, 'work')
    return
  }
  const sub = e.waitingFor === 'permission prompt' ? 'OK this step?' : e.waitingFor === 'input needed' ? 'answer the question' : 'it is waiting on you'
  await update($, waiting, () => ({ icon: 'you' as const, text: 'Needs you', sub }))
  await tell($, 'you')
}

// ---------- Tool calls ----------

const str = (v: unknown) => (typeof v === 'string' ? v : '')
const callOf = (e: ToolCallInput): Call => ({ tool: String(e.tool), input: e as unknown as Record<string, unknown> })

export async function toolStart($: EngineInterface, e: ToolCallInput): Promise<string> {
  const id = `c${calls++}`
  if (e.agentId === undefined) {
    const now = doing(callOf(e))
    running.set(id, now)
    await update($, line, () => ({ ...now, isLive: true }))
  }
  return id
}

/** Everything a call printed, wherever the tool put it. */
const printed = (ran: ToolCallResult) => {
  const r = ran.result as Record<string, unknown> | string | undefined
  return typeof r === 'string' ? r : `${str(r?.stdout)}\n${str(r?.stderr)}\n${str(ran.text)}`
}

async function branchOf($: EngineInterface, command: string) {
  if (pushTarget(command) !== 'here') return undefined
  const dir = command.match(/git -C (\S+)/)?.[1] ?? command.match(/(?:^|&&|;)\s*cd\s+(\S+)/)?.[1]
  const cwd = dir?.startsWith('/') ? dir : await $.session.cwd()
  const r = await $.process.run(['git', 'rev-parse', '--abbrev-ref', 'HEAD'], { cwd, env: { GIT_OPTIONAL_LOCKS: '0' }, timeoutMs: 3000 })
  return r.exitCode === 0 ? str(r.stdout).trim() : undefined
}

/** A command that never ran (refused, missing, timed out or stopped) says nothing about the code. */
const neverRan = (ran: ToolCallResult, text: string) => {
  if (ran.isError !== true) return false
  const code = text.match(/^\s*Exit code (\d+)/m)?.[1]
  if (code === undefined) return parseTests(text) === undefined
  return ['124', '126', '127', '130', '137', '143'].includes(code)
}

export async function toolEnd($: EngineInterface, e: ToolCallInput, ran: ToolCallResult, id: string) {
  running.delete(id)
  const isMine = e.agentId === undefined
  const call = callOf(e)
  const command = call.tool === 'Bash' ? str(call.input.command) : ''
  const text = printed(ran)
  if (ran.deny === undefined && !(command && neverRan(ran, text))) {
    const branch = command ? await branchOf($, command) : undefined
    if (branch !== undefined) call.branch = branch
    const file = str(call.input.file_path) || str(call.input.notebook_path)
    const isError = ran.isError === true
    if (['Read', 'Grep', 'Glob'].includes(call.tool) || (command && shellKind(command) === 'look')) read4.add(file || command || str(call.input.pattern))
    if (['Edit', 'MultiEdit', 'Write', 'NotebookEdit'].includes(call.tool) && !isError) {
      edits += 1
      edited.add(file)
      turnFiles.add(file)
    }
    const before = await read($, scene)
    const out = after(before.now, call, { isError, text }, { files: read4.size, edits: Math.max(edits, edited.size * 2 - 1) })
    const isShipped = out.show === 'ship'
    const isSaved = command !== '' && !isError && shellKind(command) === 'save'
    const isMoved = JSON.stringify(out.progress) !== JSON.stringify(before.now)
    if (isMoved || isShipped || isSaved) {
      await update($, scene, v => ({ ...v, now: out.progress, was: isMoved ? v.now : v.was, isShipped: v.isShipped || isShipped, isSaved: v.isSaved || isSaved }))
    }
    if (isShipped) {
      turnShipped = true
      newJob()
    }
    if (out.show) await play($, out.show, false)
    else if (isMoved && isMoment({ ...out.progress, was: before.now, job: before.job, shipped: before.shipped })) {
      // The map goes once it has been seen, even on a screen that shows no motion.
      const seen = out.progress
      $.clock.after(MOMENT_MS, () => void guard($, 'end of a moment', () => update($, scene, v => (!v.isShipped && JSON.stringify(v.now) === JSON.stringify(seen) ? settle(v) : v))))
    }
    if (out.line) {
      const said = out.line
      await update($, line, () => ({ ...said, isLive: true }))
      return
    }
  }
  if (!isMine) return
  const still = [...running.values()].at(-1)
  if (still) {
    await update($, line, () => ({ ...still, isLive: true }))
    return
  }
  // Quick steps follow each other: the row says "Thinking" only after a real pause.
  const seen = calls
  $.clock.after(1200, () => {
    if (calls === seen && running.size === 0) void guard($, 'thinking', () => think($))
  })
}

async function think($: EngineInterface) {
  await update($, line, v => (v?.isLive && !['works', 'broke', 'heal', 'live'].includes(v.icon) ? { icon: 'think' as const, text: 'Thinking', isLive: true } : v))
}

// ---------- Usage ----------

export async function measure($: EngineInterface, e: SessionMeasureInput) {
  const said: string[] = []
  await update($, usage, prev => {
    const alerted = { ...prev.alerted }
    for (const l of e.rateLimits) {
      const key = `${l.kind}@${l.resetsAt ?? ''}`
      const hit = l.percentUsed >= 90 ? 90 : l.percentUsed >= 75 ? 75 : 0
      if (hit > (alerted[key] ?? 0)) {
        alerted[key] = hit
        said.push(`You have used ${Math.round(l.percentUsed)}% of your ${limitName(l.kind)} limit`)
      }
    }
    const limits = e.rateLimits.map((l): Limit => ({ kind: l.kind, percentUsed: l.percentUsed, ...(l.resetsAt ? { resetsAt: l.resetsAt } : {}) }))
    return { limits, alerted, ...(e.context.percent !== undefined ? { chatPercent: e.context.percent } : {}) }
  })
  for (const t of new Set(said)) $.ui.toast(t)
}

// ---------- The other sessions ----------

/** Tells the other sessions on this computer how this one is doing. */
async function tell($: EngineInterface, state: JobState, text?: string) {
  const key = `job:${await $.session.id()}`
  const old = (await $.store.get(key)) as (Job & { about?: string }) | undefined
  const job: Job = { name: old?.name ?? base(await $.session.root()), state, at: await $.clock.now() }
  const about = text === undefined || /^\s*[/<]/.test(text) ? old?.about : text.replace(/\s+/g, ' ').trim().split(' ').slice(0, 4).join(' ')
  await $.store.set(key, about ? { ...job, about } : job)
}

export async function forget($: EngineInterface) {
  await $.store.delete(`job:${await $.session.id()}`)
}

/** Reads how the other sessions are doing, and puts on a skin picked in one of them. */
export async function poll($: EngineInterface) {
  const now = await $.clock.now()
  const mine = `job:${await $.session.id()}`
  const root = base(await $.session.root())
  const jobs: Job[] = []
  for (const key of await $.store.keys()) {
    if (!key.startsWith('job:') || key === mine) continue
    const j = (await $.store.get(key)) as (Job & { about?: string }) | undefined
    if (!j || typeof j.at !== 'number') continue
    if (now - j.at > STALE_MS) await $.store.delete(key)
    else jobs.push({ name: j.name, state: j.state, at: j.at, ...(j.about ? { about: j.about } : {}) })
  }
  // Two sessions in one project are told apart by what was asked in them.
  const names = jobs.map(j => j.name)
  const told = jobs.map(({ about, ...j }: Job & { about?: string }): Job => {
    const isTwin = j.name === root || names.filter(n => n === j.name).length > 1
    return isTwin && about ? { ...j, name: `${j.name} (${about})` } : j
  })
  const minute = Math.floor(now / 60_000) * 60_000
  const old = await read($, others)
  if (old.now !== minute || JSON.stringify(old.jobs) !== JSON.stringify(told)) await update($, others, () => ({ now: minute, jobs: told }))

  const saved = asLook(await $.store.get('look'))
  const worn = await read($, look)
  if (saved && (saved.skin !== worn.skin || saved.fps !== worn.fps)) {
    await update($, look, () => saved)
    if (saved.skin !== worn.skin) await paint($, saved)
  }
}

export function startPolling($: EngineInterface) {
  $.clock.every(POLL_MS, () => void guard($, 'other sessions', () => poll($)))
}

export async function reset($: EngineInterface) {
  newJob()
  await update($, line, () => null)
  await update($, scene, v => ({ ...v, now: EMPTY, was: EMPTY }))
}
