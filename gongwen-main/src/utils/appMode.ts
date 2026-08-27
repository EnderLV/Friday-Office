import type { AppMode } from '../components/Toolbar/AppModeSwitch'

export function normalizeAppMode(value: unknown): AppMode {
  return value === 'compare' ? 'compare' : 'format'
}
