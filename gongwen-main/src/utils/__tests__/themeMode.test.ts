import { describe, expect, it } from 'vitest'
import { normalizeThemeMode } from '../themeMode'

describe('normalizeThemeMode', () => {
  it('accepts known theme modes and falls back to light', () => {
    expect(normalizeThemeMode('light')).toBe('light')
    expect(normalizeThemeMode('dark')).toBe('dark')
    expect(normalizeThemeMode('paper')).toBe('paper')
    expect(normalizeThemeMode('bad')).toBe('light')
    expect(normalizeThemeMode(null)).toBe('light')
  })
})
