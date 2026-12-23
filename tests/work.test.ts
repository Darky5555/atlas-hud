import { expect, test } from 'claude-code/testing'

import { EMPTY, bugAt, sceneSvg } from '../hooks/scene'
import { skinProblems } from '../hooks/skins'
import { ICON_ALT, iconSvg } from '../hooks/icons'
import type { IconName } from '../types'
import { after, commands, doing, kindOf, limitText, parseTests, pushTarget, shellKind, span, worth, wrap } from '../hooks/work'

test('test counts are read from the usual runners', async () => {
  expect(parseTests(' Test Files  2 passed (2)\n      Tests  2 failed | 1,204 passed (1206)')).toEqual({ passed: 1204, failed: 2 })
  expect(parseTests('Test Suites: 1 failed, 3 passed, 4 total\nTests:       2 failed, 30 passed, 32 total')).toEqual({ passed: 30, failed: 2 })
  expect(parseTests('=== 5 passed, 1 failed in 0.3s ===')).toEqual({ passed: 5, failed: 1 })
  expect(parseTests('# tests 4\n# pass 3\n# fail 1\n')).toEqual({ passed: 3, failed: 1 })
  expect(parseTests('nothing here')).toBe(undefined)
})

test('a command is known by what it runs, not by what it mentions', async () => {
  expect(shellKind('cd app && npm test')).toBe('test')
  expect(shellKind('CI=1 npx vitest run 2>&1 | tail -5')).toBe('test')
  expect(shellKind('pnpm --filter web run build')).toBe('build')
  expect(shellKind('grep -rn "npm test" .')).toBe('look')
  expect(shellKind('git commit -m "then git push origin main"')).toBe('save')
  expect(shellKind("git commit -F - <<'EOF'\ngit push origin main\nvercel --prod\nEOF")).toBe('save')
  expect(shellKind('echo "vercel --prod"')).toBe('run')
  expect(commands('git add . && git commit -m "a; b"')).toHaveLength(2)
})

test('only what reaches people counts as shipping', async () => {
  expect(shellKind('git push -u origin claude/thing')).toBe('push')
  expect(shellKind('git push origin main')).toBe('ship')
  expect(shellKind('git push origin HEAD:main')).toBe('ship')
  expect(shellKind('git push', 'main')).toBe('ship')
  expect(shellKind('git push', 'claude/thing')).toBe('push')
  expect(shellKind('git push --dry-run origin main')).toBe('run')
  expect(shellKind('vercel')).toBe('run')
  expect(shellKind('vercel deploy --prod')).toBe('ship')
  expect(shellKind('npm run deploy')).toBe('ship')
  expect(pushTarget('git push 2>&1 | tail -3')).toBe('here')
  expect(kindOf({ tool: 'mcp__Vercel__deploy_to_vercel', input: {} })).toBe('ship')
})

const bash = (command: string) => ({ tool: 'Bash', input: { command } })
const good = (text = '') => ({ isError: false, text })
const seen = { files: 0, edits: 0 }

test('a failing test breaks the job once, and a pass heals it', async () => {
  const broke = after({ ...EMPTY, files: 2, edits: 1 }, bash('npm test'), { isError: true, text: 'Tests  1 failed | 9 passed (10)' }, seen)
  expect(broke.progress).toEqual({ files: 2, edits: 1, tests: 0.9, isBroken: true })
  expect(broke.show).toBe('bug')
  expect(broke.line).toEqual({ icon: 'broke', text: '1 test fails', sub: '9 of 10 pass' })
  const again = after(broke.progress, bash('npm test'), { isError: true, text: 'Tests  1 failed | 9 passed (10)' }, seen)
  expect(again.show).toBe(undefined)
  const healed = after(broke.progress, bash('npm test'), good('Tests  10 passed (10)'), seen)
  expect(healed.progress.isBroken).toBe(false)
  expect(healed.progress.tests).toBe(1)
  expect(healed.line?.icon).toBe('heal')
})

test('a failure hidden by a pipe is still a failure', async () => {
  expect(after(EMPTY, bash('npm test | tail -3'), good('Tests  2 failed | 8 passed (10)'), seen).show).toBe('bug')
})

test('a change after a pass is not tested yet', async () => {
  expect(after({ ...EMPTY, tests: 1 }, { tool: 'Edit', input: { file_path: '/a.ts' } }, good(), { files: 0, edits: 1 }).progress.tests).toBe(0)
})

test('a launch only follows a push or deploy that went through', async () => {
  expect(after(EMPTY, bash('git push origin main'), good('   a1..b2  main -> main'), seen).show).toBe('ship')
  expect(after(EMPTY, bash('git push origin main'), good(' ! [rejected] main -> main (fetch first)'), seen).show).toBe(undefined)
  expect(after(EMPTY, bash('git push origin main'), good('Everything up-to-date'), seen).show).toBe(undefined)
  expect(after(EMPTY, bash('vercel --prod'), { isError: true, text: 'Error: no token' }, seen).show).toBe(undefined)
  expect(after(EMPTY, bash('git push origin claude/x'), good(), seen).show).toBe(undefined)
  expect(after(EMPTY, { tool: 'Bash', input: { command: 'vercel --prod', run_in_background: true } }, good(), seen).show).toBe(undefined)
})

test('the words say what is happening, and never claim a check that did not run', async () => {
  expect(doing({ tool: 'Edit', input: { file_path: '/x/src/map.js' } })).toEqual({ icon: 'edit', text: 'Changing map.js' })
  expect(doing({ tool: 'Bash', input: { command: 'node x.js', description: 'Resize the photos' } }).text).toBe('Resize the photos')
  expect(wrap(EMPTY, { edits: 2, isShipped: false, isAborted: false })).toEqual({ icon: 'works', text: 'Done', sub: '2 files changed, not tested' })
  expect(wrap({ ...EMPTY, tests: 1 }, { edits: 1, isShipped: false, isAborted: false }).text).toBe('Done and tested')
  expect(wrap({ ...EMPTY, isBroken: true }, { edits: 1, isShipped: true, isAborted: false }).icon).toBe('broke')
})

test('usage reads as plain words', async () => {
  const now = Date.parse('2026-12-22T12:00:00Z')
  expect(limitText({ kind: 'five_hour', percentUsed: 61.6, resetsAt: '2026-12-22T13:20:00Z' }, now, true)).toBe('62% of 5 hours, resets in 1h 20m')
  expect(limitText({ kind: 'seven_day', percentUsed: 31 }, now, true)).toBe('31% of week')
  expect(span(3 * 24 * 3_600_000)).toBe('3d')
})

test('the session that needs the person comes first, and old news goes', async () => {
  const now = 100 * 3_600_000
  const list = worth(
    [
      { name: 'a', state: 'done', at: now - 1000 },
      { name: 'b', state: 'you', at: now - 9000 },
      { name: 'c', state: 'done', at: now - 3_600_000 },
    ],
    now,
  )
  expect(list.map(j => j.name)).toEqual(['b', 'a'])
})

test('every skin paints, and every drawing is one the app takes', async () => {
  for (const skin of ['atlas', 'violet', 'sunrise'] as const) {
    expect(skinProblems(skin)).toEqual([])
    for (const now of [EMPTY, { files: 4, edits: 3, tests: 0.7, isBroken: true }, { files: 4, edits: 3, tests: 1, isBroken: false }]) {
      for (let job = 0; job < 4; job++) {
        const svg = sceneSvg(skin, { ...now, was: EMPTY, job, shipped: 3 }, { isLaunching: true })
        // The app leaves out a drawing of more than 131,072 characters, written out its own way.
        expect(svg.length < 118_000).toBe(true)
        expect(/NaN|undefined|&/.test(svg)).toBe(false)
      }
    }
    const b = bugAt(skin, 5)
    expect(b.x >= 0 && b.x <= 1000 && b.y >= 0 && b.y <= 586).toBe(true)
  }
  for (const name of Object.keys(ICON_ALT) as IconName[]) expect(/NaN|undefined/.test(iconSvg(name, true))).toBe(false)
})
