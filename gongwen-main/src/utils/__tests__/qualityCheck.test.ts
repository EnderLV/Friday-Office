import { describe, expect, it } from 'vitest'
import {
  analyzeDocumentQuality,
  applyQualityIssue,
  applySafeQualityFixes,
  createVisibleQualityResult,
  undoQualityIssueFix,
} from '../qualityCheck'

describe('document quality check', () => {
  it('reports sensitive terms, likely typos, and punctuation issues with line numbers', () => {
    const result = analyzeDocumentQuality([
      '请登陆系统,内部资料不得外传。',
      '做为牵头单位，应截止到8月底完成。',
    ].join('\n'))

    expect(result.summary).toEqual({
      total: 6,
      high: 1,
      medium: 1,
      low: 4,
      safeFixable: 1,
    })
    expect(result.issues.map((issue) => ({
      category: issue.category,
      severity: issue.severity,
      lineNumber: issue.lineNumber,
      excerpt: issue.excerpt,
      suggestion: issue.suggestion,
      safeFixable: issue.safeFixable,
    }))).toEqual([
      {
        category: 'punctuation',
        severity: 'low',
        lineNumber: 1,
        excerpt: ',',
        suggestion: '，',
        safeFixable: true,
      },
      {
        category: 'sensitive',
        severity: 'high',
        lineNumber: 1,
        excerpt: '内部资料',
        suggestion: '确认是否适合对外流转',
        safeFixable: false,
      },
      {
        category: 'sensitive',
        severity: 'medium',
        lineNumber: 1,
        excerpt: '不得外传',
        suggestion: '确认是否适合对外流转',
        safeFixable: false,
      },
      {
        category: 'typo',
        severity: 'low',
        lineNumber: 1,
        excerpt: '登陆',
        suggestion: '登录',
        safeFixable: false,
      },
      {
        category: 'typo',
        severity: 'low',
        lineNumber: 2,
        excerpt: '做为',
        suggestion: '作为',
        safeFixable: false,
      },
      {
        category: 'collocation',
        severity: 'low',
        lineNumber: 2,
        excerpt: '截止到',
        suggestion: '截至',
        safeFixable: false,
      },
    ])
  })

  it('applies only safe punctuation and whitespace fixes', () => {
    const result = applySafeQualityFixes('  请登录系统,并及时反馈!!!\n\n\n事项  ')

    expect(result.text).toBe('请登录系统，并及时反馈！\n\n事项')
    expect(result.count).toBe(4)
  })

  it('offers expanded likely typo and phrase suggestions without auto-applying them', () => {
    const result = analyzeDocumentQuality('请登陆系统。截止目前，帐号信息及其它事项另行安排，并制订方案。')

    expect(result.issues.map((issue) => [issue.excerpt, issue.suggestion])).toEqual([
      ['登陆', '登录'],
      ['截止目前', '截至目前'],
      ['帐号', '账号'],
      ['其它', '其他'],
      ['制订方案', '制定方案'],
    ])
    expect(result.issues.every((issue) => issue.replacement.length > 0)).toBe(true)
    expect(result.summary.safeFixable).toBe(0)
  })

  it('classifies explicit errors separately from idioms, collocations, and suspected confusion errors', () => {
    const result = analyzeDocumentQuality('请再接再励，并按装设备。截止目前，一科大树旁设置标牌。')

    expect(result.issues.map((issue) => [
      issue.category,
      issue.excerpt,
      issue.suggestion,
    ])).toEqual([
      ['idiom', '再接再励', '再接再厉'],
      ['typo', '按装', '安装'],
      ['collocation', '截止目前', '截至目前'],
      ['suspectedTypo', '一科大树', '疑似“一棵大树”'],
    ])
    expect(result.issues.at(-1)?.safeFixable).toBe(false)
  })

  it('keeps only the longest highest-priority issue for overlapping terms', () => {
    const result = analyzeDocumentQuality('性格粗旷，需要及时纠正。')

    expect(result.issues.filter((issue) => issue.startOffset <= 2 && issue.endOffset >= 4)).toHaveLength(1)
    expect(result.issues.find((issue) => issue.startOffset <= 2 && issue.endOffset >= 4)?.excerpt).toBe('性格粗旷')
  })

  it('reports unclosed paired punctuation across lines', () => {
    const result = analyzeDocumentQuality('根据《管理办法\n开展工作。')

    expect(result.issues).toContainEqual(expect.objectContaining({
      category: 'punctuation',
      excerpt: '《',
      message: '标点未闭合',
      suggestion: '补充配对标点“》”',
    }))
  })

  it('ignores halfwidth punctuation inside markdown code and link destinations', () => {
    const result = analyzeDocumentQuality('执行 `fn(a,b)`，访问 [系统](https://a.example/x?q=1,2)。')

    expect(result.issues.filter((issue) => issue.message === '半角标点')).toHaveLength(0)
  })

  it('reports accidental repetition but allows conventional reduplication', () => {
    const result = analyzeDocumentQuality('各部门要要及时办理，人人负责。')

    expect(result.issues.filter((issue) => issue.category === 'repetition').map((issue) => issue.excerpt)).toEqual(['要要'])
  })

  it('applies one selected issue and can undo that exact change', () => {
    const text = '请登陆系统,内部资料不得外传。'
    const result = analyzeDocumentQuality(text)
    const typoIssue = result.issues.find((issue) => issue.excerpt === '登陆')
    const sensitiveIssue = result.issues.find((issue) => issue.excerpt === '内部资料')

    expect(typoIssue).toBeDefined()
    const typoFix = applyQualityIssue(text, typoIssue!)
    expect(typoFix?.text).toBe('请登录系统,内部资料不得外传。')
    expect(typoFix?.appliedFix.replacement).toBe('登录')

    const undoneTypo = undoQualityIssueFix(typoFix!.text, typoFix!.appliedFix)
    expect(undoneTypo.text).toBe(text)
    expect(undoneTypo.count).toBe(1)

    expect(sensitiveIssue).toBeDefined()
    const sensitiveFix = applyQualityIssue(text, sensitiveIssue!)
    expect(sensitiveFix?.text).toBe('请登陆系统,〔敏感表达待核〕不得外传。')
    expect(sensitiveFix?.appliedFix.replacement).toBe('〔敏感表达待核〕')
  })

  it('keeps ten-character context around the exact problem text', () => {
    const text = '前置说明节约小时的波动,又可能把普通事项继续带偏。'
    const result = analyzeDocumentQuality(text)
    const commaIssue = result.issues.find((issue) => issue.excerpt === ',')

    expect(commaIssue?.context).toEqual({
      before: '置说明节约小时的波动',
      problem: ',',
      after: '又可能把普通事项继续',
      hasBeforeEllipsis: true,
      hasAfterEllipsis: true,
    })
  })

  it('keeps applied issues visible until the user undoes or ignores them', () => {
    const text = '请登陆系统。'
    const issue = analyzeDocumentQuality(text).issues[0]
    const applied = applyQualityIssue(text, issue)
    expect(applied).not.toBeNull()

    const afterApply = analyzeDocumentQuality(applied!.text)
    expect(afterApply.issues).toHaveLength(0)

    const visible = createVisibleQualityResult(afterApply, new Set(), [issue])
    expect(visible.issues.map((item) => item.id)).toEqual([issue.id])
    expect(visible.summary.total).toBe(1)

    const ignored = createVisibleQualityResult(afterApply, new Set([issue.id]), [issue])
    expect(ignored.issues).toHaveLength(0)
  })
})
