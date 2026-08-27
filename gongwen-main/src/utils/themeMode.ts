export type AppThemeMode = 'light' | 'dark' | 'paper'

export function normalizeThemeMode(value: string | null): AppThemeMode {
  return value === 'dark' || value === 'paper' || value === 'light' ? value : 'light'
}
