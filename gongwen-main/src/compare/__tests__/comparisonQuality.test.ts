import { describe, expect, it } from 'vitest'
import { analyzeQualitySources } from '../../utils/qualitySources'
import {
  applyComparisonQualityIssue,
  comparisonQualitySources,
  undoComparisonQualityIssue,
} from '../comparisonQuality'
import { comparisonSessionReducer, createInitialComparisonSession } from '../comparisonSession'
import type { ParsedWordDocument } from '../compareTypes'

const left: ParsedWordDocument = { kind: 'word', fileName: 'left.docx', paragraphs: ['请登陆系统。'] }
const right: ParsedWordDocument = { kind: 'word', fileName: 'right.docx', paragraphs: ['请登陆系统。'] }

function stateWithTwoFiles() {
  let state = createInitialComparisonSession()
  state = comparisonSessionReducer(state, { type: 'loaded', side: 'left', document: left })
  return comparisonSessionReducer(state, { type: 'loaded', side: 'right', document: right })
}

describe('comparison quality sources', () => {
  it('checks one side or both sides with source labels', () => {
    const state = stateWithTwoFiles()

    expect(comparisonQualitySources(state, 'left')).toHaveLength(1)
    const both = analyzeQualitySources(comparisonQualitySources(state, 'both'))
    expect(both.issues.map((issue) => [issue.sourceLabel, issue.locationLabel])).toEqual([
      ['原文件', '第 1 行'],
      ['对比文件', '第 1 行'],
    ])
  })

  it('applies and undoes an issue only in its referenced working copy', () => {
    const state = stateWithTwoFiles()
    const issue = analyzeQualitySources(comparisonQualitySources(state, 'both')).issues
      .find((item) => item.sourceId.startsWith('right:'))!

    const applied = applyComparisonQualityIssue(state, issue)
    expect(applied).not.toBeNull()
    expect(applied!.state.left.workingCopy?.kind).toBe('word')
    expect(applied!.state.right.workingCopy?.kind).toBe('word')
    if (applied!.state.left.workingCopy?.kind === 'word' && applied!.state.right.workingCopy?.kind === 'word') {
      expect(applied!.state.left.workingCopy.paragraphs).toEqual(['请登陆系统。'])
      expect(applied!.state.right.workingCopy.paragraphs).toEqual(['请登录系统。'])
    }
    expect(applied!.state.result?.summary.differences).toBe(1)

    const undone = undoComparisonQualityIssue(applied!.state, applied!.fix)
    expect(undone.count).toBe(1)
    expect(undone.state.result?.summary.differences).toBe(0)
  })
})
