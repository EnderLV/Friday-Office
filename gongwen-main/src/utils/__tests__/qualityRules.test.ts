import { describe, expect, it } from 'vitest'
import { CONFUSION_RULES } from '../qualityRules/confusionRules'
import { LEXICAL_RULES } from '../qualityRules/lexicalRules'
import { SENSITIVE_RULES } from '../qualityRules/sensitiveRules'
import { UNCOMMON_RULES } from '../qualityRules/uncommonRules'

describe('quality rule corpus', () => {
  it('contains distinct curated rules for every requested lexical category', () => {
    expect(LEXICAL_RULES.filter((rule) => rule.category === 'typo').length).toBeGreaterThanOrEqual(60)
    expect(LEXICAL_RULES.filter((rule) => rule.category === 'idiom').length).toBeGreaterThanOrEqual(30)
    expect(LEXICAL_RULES.filter((rule) => rule.category === 'collocation').length).toBeGreaterThanOrEqual(30)
    expect(CONFUSION_RULES.length).toBeGreaterThanOrEqual(40)
    expect(SENSITIVE_RULES.length).toBeGreaterThanOrEqual(20)
    expect(UNCOMMON_RULES.length).toBeGreaterThanOrEqual(20)

    const ids = [
      ...LEXICAL_RULES,
      ...CONFUSION_RULES,
      ...SENSITIVE_RULES,
      ...UNCOMMON_RULES,
    ].map((rule) => rule.id)

    expect(new Set(ids).size).toBe(ids.length)
  })

  it('never marks suspected typo rules as safe bulk fixes', () => {
    expect(CONFUSION_RULES.every((rule) => (
      rule.category === 'suspectedTypo'
      && rule.severity === 'low'
      && rule.safeFixable === false
    ))).toBe(true)
  })
})
