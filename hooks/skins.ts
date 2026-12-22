// The three skins: every color of the app, the message bubbles and the type.
import type { ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'
import type { SkinId } from './scene'

type Hex = `#${string}`

type Palette = {
  name: string
  /** Window, cards, menus, lines, words and quieter words. */
  win: Hex
  page: Hex
  box: Hex
  menu: Hex
  ink: Hex
  soft: Hex
  muted: Hex
  /** The person's own bubble. */
  me: Hex
  /** What needs a look. */
  hot: Hex
  roles: { accent: Hex; danger: Hex; success: Hex; warning: Hex; pro: Hex }
}

export const SKINS: Record<SkinId, Palette> = {
  atlas: {
    name: 'Career Atlas', page: '#0b101a', win: '#0f1521', box: '#1a2334', menu: '#202b40', ink: '#eef2f9', soft: '#aab6cc', muted: '#8f9cb5', me: '#17655c', hot: '#e8c15c',
    roles: { accent: '#5fd3c0', danger: '#ff6b5c', success: '#48c79f', warning: '#e8c15c', pro: '#6cb6ff' },
  },
  violet: {
    name: 'Ultraviolet', page: '#150d28', win: '#1b1133', box: '#291b49', menu: '#312156', ink: '#f6f2ff', soft: '#bfb1e0', muted: '#a797cc', me: '#5b36bd', hot: '#c9f25a',
    roles: { accent: '#a584ff', danger: '#ff6480', success: '#7fd86a', warning: '#ffc14a', pro: '#c9f25a' },
  },
  sunrise: {
    name: 'Sunrise', page: '#1c0e1b', win: '#241223', box: '#331c31', menu: '#3d233a', ink: '#fff3f1', soft: '#cdb0c4', muted: '#b796ad', me: '#96245a', hot: '#ff9a5c',
    roles: { accent: '#ff8a5c', danger: '#ff5e6c', success: '#4bd39b', warning: '#ffc14a', pro: '#e58bd0' },
  },
}

export const isSkin = (v: unknown): v is SkinId => v === 'atlas' || v === 'violet' || v === 'sunrise'

const themeOf = (id: SkinId) => {
  const p = SKINS[id]
  return makeColors({
    label: `Atlas HUD ${p.name}`,
    only: 'dark',
    roles: p.roles,
    dark: {
      gray: {
        anchors: {
          'surface-0': p.page,
          'surface-1': p.win,
          'surface-2': p.box,
          'surface-3': p.menu,
          'text-primary': p.ink,
          'text-secondary': p.soft,
          'text-muted': p.muted,
        },
      },
    },
  })
}

/** What the app would refuse to paint, for the tests. */
export const skinProblems = (id: SkinId) => themeOf(id).problems.filter(l => l.startsWith("Desktop won't paint"))

// The app lays its glass over the whole chat, not only its side bars: any blur
// here smears the background and the launches.
/** The colors alone: what a build that takes no `style` gets. */
export const plainLook = (id: SkinId): ThemeSetArgs => ({
  colors: themeOf(id).theme,
  overrideColorScheme: 'dark',
  backdrop: { scene: id, glass: { blur: 0, tint: SKINS[id].page, opacity: 0.25 } },
})

/** The whole look. Words sit on a dark ground, thick enough to read over a launch. The app drops a style whose words could fall under 3:1, and it seems to reckon with a light background, so this stays well above that even over white. */
export const fullLook = (id: SkinId): ThemeSetArgs => {
  const p = SKINS[id]
  const ground: Hex = `${p.win}cc`
  return {
    ...plainLook(id),
    style: {
      ...(id === 'atlas' ? { Heading: { fontFamily: ['serif'], fontWeight: 'semibold' } } : {}),
      UserMessage: { color: '#ffffff', backgroundColor: p.me, radius: [18, 18, 5, 18], paddingX: 16, paddingY: 9 },
      AssistantMessage: { color: p.ink, backgroundColor: ground, radius: 12, paddingX: 14, paddingY: 6 },
      ToolUse: { color: p.soft, backgroundColor: ground, radius: 12, paddingX: 8 },
    },
  }
}
