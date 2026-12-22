// What a tool call means, in plain words. Nothing here touches the app, so the
// tests call it directly.
import type { IconName, Job, JobState, Limit, Line, Progress } from '../types'

export type { Job, JobState, Limit, Line }
export type Kind = 'look' | 'edit' | 'test' | 'build' | 'check' | 'web' | 'run' | 'save' | 'push' | 'ship' | 'agent' | 'ask'

const str = (v: unknown) => (typeof v === 'string' ? v : '')
export const base = (path: string) => path.split(/[\\/]/).filter(Boolean).at(-1) ?? path
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)

/**
 * The commands in a shell line, each from its first word: quoted text and
 * heredocs are dropped first, so a commit message that says "git push" is not
 * taken for one.
 */
export const commands = (line: string): string[] =>
  line
    .replace(/<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2(?=\s|$)/g, ' ')
    .replace(/\\\n/g, ' ')
    .replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, q => (/^.[\w./:@-]+.$/.test(q) ? q.slice(1, -1) : 'TEXT'))
    .split(/&&|\|\||[;|\n&]/)
    .map(s => s.trim().replace(/^(?:[({]\s*)?(?:(?:[A-Z_][A-Z0-9_]*=\S*|sudo|time|nohup|env|command|npx|bunx|pnpm exec|pnpm dlx|yarn dlx|bun x|timeout\s+\S+)\s+)*/i, ''))
    .filter(s => s && !s.startsWith('#'))

const RUN = '(?:npm|pnpm|yarn|bun)(?:\\s+--?\\S+(?:\\s+[^-\\s]\\S*)?)*(?:\\s+run)?\\s+'
const TEST = new RegExp(`^(?:vitest|jest|pytest|mocha|ava|tap|playwright test|cypress run|node (?:\\S+ )*--test|go test|cargo test|deno test|bun test|rspec|phpunit|python3? -m (?:pytest|unittest)|claude plugin test|swift test|xcodebuild test|${RUN}(?:test|t|e2e)\\b)`)
const BUILD = new RegExp(`^(?:vite build|next build|astro build|webpack|rollup|esbuild|cargo build|go build|make(?:\\s|$)|swift build|${RUN}build\\b)`)
const CHECK = new RegExp(`^(?:tsc|eslint|prettier|biome|ruff|mypy|lighthouse|claude plugin validate|${RUN}(?:lint|typecheck|check)\\b)`)
const SHIP = new RegExp(`^(?:vercel(?=.*\\s--prod\\b)|vercel promote|netlify deploy(?=.*\\s(?:--prod|-p)\\b)|wrangler (?:pages )?(?:deploy|publish)|firebase deploy|fly(?:ctl)? deploy|railway up|eas submit|npm publish|gh pr merge|gh release create|${RUN}(?:deploy|release|ship)\\b)`)
const LOOK = /^(?:ls|cat|head|tail|sed -n|grep|rg|find|tree|wc|pwd|git (?:-C \S+ )?(?:status|log|diff|show|branch|blame))\b/

/** What a push goes to: a branch by name, or `here` for the one checked out. */
export const pushTarget = (line: string): string | undefined => {
  for (const c of commands(line)) {
    const m = c.match(/^git (?:-C \S+ )?push\b(.*)$/)
    if (!m) continue
    const rest = m[1] ?? ''
    if (/\s(?:--dry-run|-n|--delete|-d|--tags)\b/.test(rest)) continue
    const words = rest.split(/\s+/).filter(w => w && !w.startsWith('-') && !/^\d?>/.test(w))
    const to = words[1]?.split(':').at(-1)
    return to && to !== 'HEAD' ? to.replace(/^\+|^refs\/heads\//g, '') : 'here'
  }
  return undefined
}
const isMain = (branch: string) => branch === 'main' || branch === 'master' || branch === 'production'

/** The kind of a shell line: the most telling command in it. `branch` is the one checked out. */
export const shellKind = (line: string, branch = ''): Kind => {
  const list = commands(line)
  const has = (re: RegExp) => list.some(c => re.test(c) && !/\s(?:--dry-run|--help|--version)\b/.test(c))
  if (has(SHIP)) return 'ship'
  const to = pushTarget(line)
  if (to !== undefined) return isMain(to === 'here' ? branch : to) ? 'ship' : 'push'
  if (has(TEST)) return 'test'
  if (has(BUILD)) return 'build'
  if (has(CHECK)) return 'check'
  if (has(/^git (?:-C \S+ )?commit\b/)) return 'save'
  if (has(/^(?:curl|wget)\b/)) return 'web'
  if (list.length > 0 && list.every(c => LOOK.test(c) || /^(?:cd|echo|sort|uniq|true)\b/.test(c)) && has(LOOK)) return 'look'
  return 'run'
}

export type Call = { tool: string; input: Record<string, unknown>; branch?: string }

export const kindOf = ({ tool, input, branch }: Call): Kind => {
  switch (tool) {
    case 'Read':
    case 'Grep':
    case 'Glob':
    case 'LS':
      return 'look'
    case 'Edit':
    case 'MultiEdit':
    case 'Write':
    case 'NotebookEdit':
      return 'edit'
    case 'WebSearch':
    case 'WebFetch':
      return 'web'
    case 'Agent':
    case 'Task':
    case 'Workflow':
      return 'agent'
    case 'AskUserQuestion':
    case 'ExitPlanMode':
      return 'ask'
    case 'Bash':
      return shellKind(str(input.command), branch)
  }
  if (/^mcp__.*(?:deploy_to|create_deployment|request_promote|merge_pull_request)/i.test(tool)) return 'ship'
  return tool.startsWith('mcp__') ? 'web' : 'run'
}

export const ICON: Record<Kind, IconName> = {
  look: 'look', edit: 'edit', test: 'test', build: 'run', check: 'test', web: 'web', run: 'run', save: 'save', push: 'save', ship: 'live', agent: 'agent', ask: 'you',
}

/** What is happening while a call runs, in a few words. */
export const doing = (call: Call): Line => {
  const { tool, input } = call
  const kind = kindOf(call)
  const file = base(str(input.file_path) || str(input.notebook_path))
  // Claude describes each command it runs in plain words: use them.
  const said = cut(str(input.description).replace(/\s+/g, ' ').trim(), 64) || undefined
  const line = (text: string, sub?: string): Line => ({ icon: ICON[kind], text, ...(sub ? { sub } : {}) })
  switch (kind) {
    case 'look':
      return line(tool === 'Read' && file ? `Reading ${file}` : 'Looking through the code', tool === 'Bash' ? said : undefined)
    case 'edit':
      return line(file ? `${tool === 'Write' ? 'Writing' : 'Changing'} ${file}` : 'Changing the code')
    case 'test':
      return line('Testing', said)
    case 'build':
      return line('Building it', said)
    case 'check':
      return line('Checking the code', said)
    case 'web':
      return line(tool.startsWith('Web') || tool === 'Bash' ? 'Looking it up online' : 'Using a connected app', said)
    case 'save':
      return line('Saving the work')
    case 'push':
      return line('Sending it to GitHub')
    case 'ship':
      return line('Shipping it')
    case 'agent':
      return line('A helper is on it', said)
    case 'ask':
      return line('Needs your answer')
    default:
      return said ? line(said) : line('Running a command')
  }
}

const num = (s: string | undefined) => (s ? Number(s.replace(/,/g, '')) : 0)

/** How many tests passed and failed, from what the test runner printed. */
export const parseTests = (raw: string): { passed: number; failed: number } | undefined => {
  const out = raw.replace(/\u001b\[[\d;]*m/g, '')
  const nodePass = out.match(/^[ℹ#]\s*pass\s+(\d[\d,]*)\s*$/m)
  const nodeFail = out.match(/^[ℹ#]\s*fail\s+(\d[\d,]*)\s*$/m)
  if (nodePass || nodeFail) return { passed: num(nodePass?.[1]), failed: num(nodeFail?.[1]) }
  // vitest and jest count files and tests on two lines: the tests line is the one.
  const tests = out.match(/^\s*Tests:?\s+.*$/m)?.[0] ?? out
  const passed = tests.match(/(\d[\d,]*) (?:passed|passing|pass)\b/)
  const failed = tests.match(/(\d[\d,]*) (?:failed|failing|fail)\b/)
  return passed || failed ? { passed: num(passed?.[1]), failed: num(failed?.[1]) } : undefined
}

export type Ran = { isError: boolean; text: string }

/** A push or deploy that answered without an error can still have been refused. */
const REFUSED = /! \[(?:remote )?rejected\]|^(?:error|fatal|Error):|failed to push|Everything up-to-date/m

export type Outcome = {
  progress: Progress
  /** What to say once it is over; absent, the line stays as it was. */
  line?: Line
  show?: 'ship' | 'bug'
}

/** Where a job stands after a call. `read` holds the files read and `changes` counts the edits so far. */
export const after = (p: Progress, call: Call, ran: Ran, seen: { files: number; edits: number }): Outcome => {
  const kind = kindOf(call)
  if (call.input.run_in_background === true) return { progress: p }
  if (kind === 'look') return { progress: { ...p, files: Math.max(p.files, Math.min(4, seen.files)) } }
  if (kind === 'edit') {
    if (ran.isError) return { progress: p }
    // A change made after the tests passed is not tested yet.
    const edits = seen.edits >= 6 ? 3 : seen.edits >= 3 ? 2 : 1
    return { progress: { ...p, files: Math.max(p.files, 1), edits: Math.max(p.edits, edits), tests: p.isBroken ? p.tests : 0 } }
  }
  if (kind === 'test') {
    const t = parseTests(ran.text)
    const all = t ? t.passed + t.failed : 0
    if ((t?.failed ?? 0) > 0 || ran.isError) {
      const share = t && all > 0 ? Math.min(0.97, t.passed / all) : p.tests >= 1 ? 0.9 : p.tests
      const failed = t?.failed ?? 0
      return {
        progress: { ...p, tests: share, isBroken: true },
        line: { icon: 'broke', text: failed ? `${failed} ${failed === 1 ? 'test fails' : 'tests fail'}` : 'The tests failed', ...(t && all ? { sub: `${t.passed} of ${all} pass` } : {}) },
        ...(p.isBroken ? {} : { show: 'bug' }),
      }
    }
    if (t && t.passed === 0) return { progress: p }
    return {
      progress: { ...p, tests: 1, isBroken: false },
      line: { icon: p.isBroken ? 'heal' : 'works', text: p.isBroken ? 'Fixed' : 'Works', sub: t ? `all ${t.passed} ${t.passed === 1 ? 'test passes' : 'tests pass'}` : 'the tests pass' },
    }
  }
  if (kind === 'build') {
    if (ran.isError) return { progress: { ...p, isBroken: true }, line: { icon: 'broke', text: 'The build broke' }, ...(p.isBroken ? {} : { show: 'bug' }) }
    return { progress: { ...p, isBroken: false }, line: { icon: p.isBroken ? 'heal' : 'works', text: p.isBroken ? 'Fixed, it builds' : 'It builds' } }
  }
  if (kind === 'check' && ran.isError) return { progress: p, line: { icon: 'broke', text: 'The check found a problem' } }
  if (kind === 'ship') {
    if (ran.isError || REFUSED.test(ran.text)) return { progress: p, ...(ran.isError ? { line: { icon: 'broke', text: 'It did not ship' } } : {}) }
    const isPush = call.tool === 'Bash' && pushTarget(str(call.input.command)) !== undefined
    return { progress: { ...p, isBroken: false }, line: { icon: 'live', text: 'Shipped', sub: isPush ? 'pushed to main' : 'it went out' }, show: 'ship' }
  }
  return { progress: p }
}

/** The last line of a turn: what is true now, and never more than was checked. */
export const wrap = (p: Progress, turn: { edits: number; isShipped: boolean; isAborted: boolean }): Line => {
  if (turn.isAborted) return { icon: 'you', text: 'Stopped', sub: 'waiting for you' }
  if (p.isBroken) return { icon: 'broke', text: 'Still broken', sub: 'your turn' }
  if (turn.isShipped) return { icon: 'live', text: 'Shipped', sub: 'your turn' }
  if (turn.edits > 0) {
    const n = `${turn.edits} ${turn.edits === 1 ? 'file' : 'files'} changed`
    return p.tests >= 1 ? { icon: 'works', text: 'Done and tested', sub: n } : { icon: 'works', text: 'Done', sub: `${n}, not tested` }
  }
  return { icon: 'works', text: 'Done', sub: 'your turn' }
}

// ---------- Usage ----------

export const limitName = (kind: string) => {
  const k = kind.toLowerCase()
  if (k.includes('five') || k.includes('5h') || k === 'session') return '5 hours'
  if (k.includes('opus')) return 'week, Opus'
  if (k.includes('sonnet')) return 'week, Sonnet'
  if (k.includes('seven') || k.includes('week')) return 'week'
  return kind.replace(/_/g, ' ')
}

export const span = (ms: number) => {
  const m = Math.max(1, Math.round(ms / 60000))
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  return h < 48 ? `${h}h${m % 60 ? ` ${m % 60}m` : ''}` : `${Math.floor(h / 24)}d`
}

/** One limit in words: `62% of 5 hours, resets in 1h 20m`. */
export const limitText = (l: Limit, now: number, isLong: boolean) => {
  const left = l.resetsAt ? Date.parse(l.resetsAt) - now : NaN
  return `${Math.round(l.percentUsed)}% of ${limitName(l.kind)}${isLong && left > 0 ? `, resets in ${span(left)}` : ''}`
}

// ---------- The other sessions ----------

const AGE: Record<JobState, number> = { work: 20 * 60_000, you: 12 * 3_600_000, broke: 2 * 3_600_000, done: 15 * 60_000, live: 15 * 60_000 }
const RANK: Record<JobState, number> = { you: 0, broke: 1, live: 2, done: 3, work: 4 }
export const JOB: Record<JobState, { icon: IconName; says: string }> = {
  you: { icon: 'you', says: 'needs you' },
  broke: { icon: 'broke', says: 'is broken' },
  live: { icon: 'live', says: 'shipped' },
  done: { icon: 'works', says: 'is done' },
  work: { icon: 'run', says: 'is working' },
}

/** The sessions worth a word here, the one that needs the person first. */
export const worth = (jobs: Job[], now: number, max = 3) =>
  jobs.filter(j => now - j.at < AGE[j.state]).sort((a, b) => RANK[a.state] - RANK[b.state] || b.at - a.at).slice(0, max)
