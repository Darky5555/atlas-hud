export type SkinId = 'atlas' | 'violet' | 'sunrise'

/** How far a job is: what the background draws. */
export type Progress = {
  /** Files read, 0 to 4. */
  files: number
  /** Changes made, in thirds: 0 to 3. */
  edits: number
  /** Share of the tests that pass, 0 to 1. */
  tests: number
  isBroken: boolean
}

export type IconName =
  | 'think' | 'look' | 'edit' | 'test' | 'web' | 'run' | 'save' | 'agent'
  | 'works' | 'broke' | 'heal' | 'you' | 'live'

/** What Claude is doing, or how it went, in a few words. */
export type Line = { icon: IconName; text: string; sub?: string }

export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

export type JobState = 'work' | 'you' | 'broke' | 'done' | 'live'

/** Another session on this computer. */
export type Job = { name: string; state: JobState; at: number }

/** The skin in force, and how smooth the Career Atlas launch plays. Kept for every session. */
export type Look = { skin: SkinId | 'off'; fps: 30 | 60 }

/** The job drawn in the background: where it stands, and where it stood before the last change. */
export type Scene = { now: Progress; was: Progress; job: number; shipped: number; isShipped: boolean; isSaved: boolean }

/** A launch or a blast that is playing. */
export type Show = { kind: 'ship' | 'bug'; id: number; until: number; job: number; isPreview: boolean }

export type Usage = { limits: Limit[]; chatPercent?: number; alerted: Record<string, number> }

declare module 'claude-code' {
  interface PluginState {
    'atlas-hud': {
      look: Shaped<Look>
      scene: Shaped<Scene>
      show: Shaped<Show | null>
      line: Shaped<(Line & { isLive: boolean }) | null>
      waiting: Shaped<Line | null>
      usage: Shaped<Usage>
      others: Shaped<{ now: number; jobs: Job[] }>
    }
  }
}
