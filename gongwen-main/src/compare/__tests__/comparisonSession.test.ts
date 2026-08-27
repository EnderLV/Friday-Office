import { describe, expect, it } from 'vitest'
import {
  comparisonSessionReducer,
  createInitialComparisonSession,
  recomputeComparison,
} from '../comparisonSession'
import type { ParsedWordDocument } from '../compareTypes'

const left: ParsedWordDocument = { kind: 'word', fileName: 'left.docx', paragraphs: ['请登陆系统。'] }
const right: ParsedWordDocument = { kind: 'word', fileName: 'right.docx', paragraphs: ['请登录系统。'] }

describe('comparison session', () => {
  it('loads both sides and computes a comparison', () => {
    let state = createInitialComparisonSession()
    state = comparisonSessionReducer(state, { type: 'loaded', side: 'left', document: left })
    state = comparisonSessionReducer(state, { type: 'loaded', side: 'right', document: right })

    expect(state.left.workingCopy).toEqual(left)
    expect(state.right.workingCopy).toEqual(right)
    expect(state.result?.summary.differences).toBe(1)
  })

  it('swaps files and immediately recomputes the result', () => {
    let state = createInitialComparisonSession()
    state = comparisonSessionReducer(state, { type: 'loaded', side: 'left', document: left })
    state = comparisonSessionReducer(state, { type: 'loaded', side: 'right', document: right })
    state = recomputeComparison(state)

    const swapped = comparisonSessionReducer(state, { type: 'swap' })

    expect(swapped.left.workingCopy?.fileName).toBe('right.docx')
    expect(swapped.right.workingCopy?.fileName).toBe('left.docx')
    expect(swapped.result?.summary.differences).toBe(1)
    expect(comparisonSessionReducer(swapped, { type: 'clear' })).toEqual(createInitialComparisonSession())
  })

  it('updates a working copy without changing the original document', () => {
    let state = createInitialComparisonSession()
    state = comparisonSessionReducer(state, { type: 'loaded', side: 'left', document: left })
    state = comparisonSessionReducer(state, {
      type: 'updateWorkingCopy',
      side: 'left',
      document: { ...left, paragraphs: ['请登录系统。'] },
    })

    expect(state.left.original).toEqual(left)
    expect(state.left.workingCopy?.kind).toBe('word')
    if (state.left.workingCopy?.kind === 'word') {
      expect(state.left.workingCopy.paragraphs).toEqual(['请登录系统。'])
    }
  })
})
