import { describe, expect, it } from 'vitest'
import {
  analyzeQualitySources,
  applyIssueToSource,
  undoIssueInSource,
  type QualityTextSource,
} from '../qualitySources'

const sources: QualityTextSource[] = [
  { id: 'left:p1', label: '原文件', locationLabel: '第 1 行', text: '请登陆系统。' },
  { id: 'right:a1', label: '对比文件', locationLabel: 'Sheet1!A1', text: '请登陆系统。' },
]

describe('multi-source quality checks', () => {
  it('keeps identical findings distinct across sources', () => {
    const result = analyzeQualitySources(sources)

    expect(result.issues.map((issue) => issue.sourceLabel)).toEqual(['原文件', '对比文件'])
    expect(result.issues.map((issue) => issue.locationLabel)).toEqual(['第 1 行', 'Sheet1!A1'])
    expect(new Set(result.issues.map((issue) => issue.id)).size).toBe(2)
  })

  it('applies and undoes a finding only in its source', () => {
    const issue = analyzeQualitySources(sources).issues.find((item) => item.sourceId === 'right:a1')!
    const applied = applyIssueToSource(sources, issue)

    expect(applied?.sources.map((source) => source.text)).toEqual(['请登陆系统。', '请登录系统。'])
    expect(applied?.fix.sourceId).toBe('right:a1')

    const undone = undoIssueInSource(applied!.sources, applied!.fix)
    expect(undone.sources.map((source) => source.text)).toEqual(['请登陆系统。', '请登陆系统。'])
    expect(undone.count).toBe(1)
  })
})
