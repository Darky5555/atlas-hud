// The row above the message box: what Claude is doing, any other project that
// needs the person, and what is left of the plan. One line, always.
import type { RenderSurface } from 'claude-code'

import type { Look, Usage } from '../types'
import { ICON_ALT, iconSvg } from './icons'
import type { IconName } from './icons'
import { SKINS } from './skins'
import type { Job, Limit, Line } from './work'
import { JOB, limitText, worth } from './work'

type El = (props: any) => any
export type Els = { Box: El; Text: El; Svg?: El }

export const Icon = ({ el, name, size, isLive }: { el: Els; name: IconName; size: number; isLive?: boolean }) =>
  el.Svg ? <el.Svg source={iconSvg(name, isLive)} alt={ICON_ALT[name]} width={size} height={size} isInteractive={isLive ? true : undefined} /> : null

const Gauge = ({ el, percent, color, track }: { el: Els; percent: number; color: string; track: string }) => (
  <el.Box width={9} height={0.3} backgroundColor={track} overflow="hidden">
    <el.Box width={`${Math.max(2, Math.min(100, Math.round(percent)))}%`} height={0.3} backgroundColor={color} />
  </el.Box>
)

/** The limit closest to running out, and the week's when it is worth knowing. */
export const shownLimits = (limits: readonly Limit[], isWide: boolean): Limit[] => {
  const short = limits.find(l => limitText(l, 0, false).endsWith('5 hours'))
  const rest = limits.filter(l => l !== short).sort((a, b) => b.percentUsed - a.percentUsed)
  const list = short ? [short, ...rest] : rest
  if (isWide) return list.slice(0, 2)
  return [...list].sort((a, b) => b.percentUsed - a.percentUsed).slice(0, 1)
}

export const Row = ({
  el,
  surface,
  look,
  line,
  jobs,
  usage,
  now,
  columns,
}: {
  el: Els
  surface: RenderSurface
  look: Look
  line: Line & { isLive: boolean }
  jobs: readonly Job[]
  usage: Usage
  now: number
  columns: number
}) => {
  const skin = look.skin === 'off' ? undefined : SKINS[look.skin]
  const ink = skin?.ink
  const soft = skin?.soft
  const hot = skin?.hot ?? 'warning'
  const bad = skin?.roles.danger ?? 'error'
  const isWide = columns >= 96
  const near = worth([...jobs], now, isWide ? 2 : 1).filter(j => j.state !== 'work')
  const limits = shownLimits(usage.limits, columns >= 120)
  const tone = line.icon === 'you' ? hot : line.icon === 'broke' ? bad : ink
  const level = (p: number) => (p >= 90 ? bad : p >= 75 ? hot : (skin?.roles.accent ?? 'success'))
  const isText = surface === 'terminal'
  return (
    <el.Box flexDirection="row" alignItems="center" justifyContent="space-between" gap={2} width="100%">
      <el.Box flexDirection="row" alignItems="center" gap={1} flexShrink={1} minWidth={0}>
        <Icon el={el} name={line.icon} size={24} isLive={line.isLive} />
        <el.Text weight="semibold" color={tone} wrap="truncate-end">
          {line.text}
        </el.Text>
        {line.sub && columns >= 40 ? (
          <el.Text color={soft} wrap="truncate-end">
            {line.sub}
          </el.Text>
        ) : null}
      </el.Box>
      <el.Box flexDirection="row" alignItems="center" gap={2} flexShrink={0}>
        {near.map(j => (
          <el.Box flexDirection="row" alignItems="center" gap={1}>
            <Icon el={el} name={JOB[j.state].icon} size={18} />
            <el.Text weight={j.state === 'you' ? 'semibold' : 'regular'} color={j.state === 'you' ? hot : soft} wrap="truncate-end">
              {`${j.name.length > 34 ? `${j.name.slice(0, 33)}…` : j.name} ${JOB[j.state].says}`}
            </el.Text>
          </el.Box>
        ))}
        {(usage.chatPercent ?? 0) >= 75 && isWide ? (
          <el.Text tabular color={hot}>{`chat ${Math.round(usage.chatPercent ?? 0)}% full`}</el.Text>
        ) : null}
        {limits.map((l, i) => (
          <el.Box flexDirection="row" alignItems="center" gap={1}>
            {isText || i > 0 ? null : <Gauge el={el} percent={l.percentUsed} color={level(l.percentUsed)} track={skin?.menu ?? 'promptBorder'} />}
            <el.Text tabular color={l.percentUsed >= 75 ? level(l.percentUsed) : soft}>
              {limitText(l, now, i === 0 && columns >= (near.length > 0 ? 96 : 50))}
            </el.Text>
          </el.Box>
        ))}
      </el.Box>
    </el.Box>
  )
}
