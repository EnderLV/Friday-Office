import { describe, expect, it } from 'vitest'
import { detectCompareFileKind, validateComparableKinds } from '../fileKind'

describe('comparison file types', () => {
  it('accepts DOCX and XLSX case-insensitively', () => {
    expect(detectCompareFileKind('材料.DOCX')).toEqual({ kind: 'word' })
    expect(detectCompareFileKind('统计.xlsx')).toEqual({ kind: 'excel' })
  })

  it('explains how to convert unsupported legacy formats', () => {
    expect(detectCompareFileKind('材料.doc')).toEqual({ kind: null, error: '请先将 .doc 文件另存为 .docx' })
    expect(detectCompareFileKind('材料.wps')).toEqual({ kind: null, error: '请先将 .wps 文件另存为 .docx' })
    expect(detectCompareFileKind('统计.xls')).toEqual({ kind: null, error: '请先将 .xls 文件另存为 .xlsx' })
  })

  it('rejects mixed Word and Excel comparisons', () => {
    expect(validateComparableKinds('word', 'excel')).toBe('请选择两个相同类型的文件进行比对')
    expect(validateComparableKinds('word', 'word')).toBeNull()
  })
})
