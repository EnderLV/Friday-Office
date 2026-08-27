import { describe, expect, it } from 'vitest'
import { normalizeAppMode } from '../appMode'

describe('app mode persistence', () => {
  it('restores only known modes and defaults to formatting', () => {
    expect(normalizeAppMode('compare')).toBe('compare')
    expect(normalizeAppMode('format')).toBe('format')
    expect(normalizeAppMode('unknown')).toBe('format')
    expect(normalizeAppMode(null)).toBe('format')
  })
})
