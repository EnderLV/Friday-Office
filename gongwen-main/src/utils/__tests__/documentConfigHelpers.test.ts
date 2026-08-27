import { describe, expect, it } from 'vitest'
import { ASCII_FONT_OPTIONS, DEFAULT_CONFIG } from '../../types/documentConfig'
import {
  normalizeDocumentConfig,
  normalizeLineSpacing,
  type LegacyDocumentConfig,
} from '../documentConfigHelpers'

describe('documentConfigHelpers', () => {
  it('uses the requested default page and font settings', () => {
    expect(DEFAULT_CONFIG.margins.top).toBe(3.7)
    expect(DEFAULT_CONFIG.margins.bottom).toBe(3.5)
    expect(DEFAULT_CONFIG.body.fontFamily).toBe('仿宋')
    expect(DEFAULT_CONFIG.body.asciiFontFamily).toBe('仿宋')
    expect(DEFAULT_CONFIG.title.lineSpacing).toBe(30)
    expect(DEFAULT_CONFIG.body.lineSpacing).toBe(28)
    expect(DEFAULT_CONFIG.advanced.h1.lineSpacing).toBe(32)
    expect(DEFAULT_CONFIG.advanced.h1.asciiFontFamily).toBe('仿宋')
    expect(DEFAULT_CONFIG.advanced.h2.lineSpacing).toBe(32)
    expect(DEFAULT_CONFIG.advanced.h2.asciiFontFamily).toBe('仿宋')
    expect(DEFAULT_CONFIG.advanced.h3.fontFamily).toBe('仿宋')
    expect(DEFAULT_CONFIG.advanced.h3.asciiFontFamily).toBe('仿宋')
    expect(DEFAULT_CONFIG.specialOptions.boldHeading1).toBe(false)
    expect(DEFAULT_CONFIG.specialOptions.boldHeading2).toBe(false)
    expect(DEFAULT_CONFIG.specialOptions.boldHeading3).toBe(true)
    expect(ASCII_FONT_OPTIONS.some((option) => option.value === '仿宋')).toBe(true)
  })

  it('fills missing h1/h2 line spacing in legacy configs', () => {
    const legacy: LegacyDocumentConfig = {
      advanced: {
        h1: { fontFamily: '黑体', asciiFontFamily: 'Times New Roman', fontSize: 16 },
        h2: { fontFamily: '楷体', asciiFontFamily: 'Times New Roman', fontSize: 16 },
      },
    }

    const normalized = normalizeDocumentConfig(legacy)

    expect(normalized.advanced.h1.lineSpacing).toBe(32)
    expect(normalized.advanced.h2.lineSpacing).toBe(32)
  })

  it('keeps h1/h2 line spacing at least as large as font size', () => {
    const normalized = normalizeLineSpacing({
      ...DEFAULT_CONFIG,
      advanced: {
        ...DEFAULT_CONFIG.advanced,
        h1: { ...DEFAULT_CONFIG.advanced.h1, fontSize: 36, lineSpacing: 20 },
        h2: { ...DEFAULT_CONFIG.advanced.h2, fontSize: 34, lineSpacing: 18 },
      },
    })

    expect(normalized.advanced.h1.lineSpacing).toBe(36)
    expect(normalized.advanced.h2.lineSpacing).toBe(34)
  })
})
