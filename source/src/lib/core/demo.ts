// The public web demo (PLAN, "Showcase mode and a demo", changed 2026-11-30):
// `npm run build:demo` builds the app with Vite's mode "demo". It runs in a
// visitor's browser with made-up data (src/demo/seed.ts), its own database,
// no network and no fandom. In every other build IS_DEMO is false and Vite
// drops the demo-only code. See DEMO.md.

import type { FeatureId } from './features'

export const IS_DEMO = import.meta.env.MODE === 'demo'

// The only features the demo has; the rest are off and can't be switched on.
export const DEMO_FEATURES: ReadonlySet<FeatureId> = new Set<FeatureId>([
  'habits', 'tasks', 'mood', 'sleep', 'water', 'exercise', 'goals', 'wins_jar',
  'graphs', 'weekly_review', 'insights', 'achievements', 'stickers', 'timeline',
  'focus_timer', 'meditation', 'notes',
])

// Pages that need the phone app (files, notifications, backups, outside
// services) or aren't part of the demo: they show a short note instead.
// The Journey itself is the demo's little town (src/demo/town), its other pages aren't there.
const APP_ONLY = [
  '/settings/backup', '/settings/export', '/settings/reset', '/settings/start-fresh',
  '/settings/notifications', '/settings/devtools', '/me/character',
]

export function isAppOnly(path: string): boolean {
  return path.startsWith('/journey/') || APP_ONLY.some(p => path === p || path.startsWith(p + '/'))
}

// Where the town is in the demo.
export const TOWN_PATH = '/journey'

// Settings rows that work on the phone only (the app lock, weather by location).
export const DEMO_HIDDEN_SETTINGS: ReadonlySet<string> = new Set(['app-lock', 'weather'])
