import type { CompareFileKind } from './compareTypes'

export type FileKindResult = { kind: CompareFileKind; error?: never } | { kind: null; error: string }

export function detectCompareFileKind(fileName: string): FileKindResult {
  const dotIndex = fileName.lastIndexOf('.')
  const extension = dotIndex === -1 ? '' : fileName.slice(dotIndex).toLowerCase()
  if (extension === '.docx') return { kind: 'word' }
  if (extension === '.xlsx') return { kind: 'excel' }
  if (extension === '.doc' || extension === '.wps') {
    return { kind: null, error: `请先将 ${extension} 文件另存为 .docx` }
  }
  if (extension === '.xls') return { kind: null, error: '请先将 .xls 文件另存为 .xlsx' }
  return { kind: null, error: '仅支持 .docx 和 .xlsx 文件' }
}

export function validateComparableKinds(
  left: CompareFileKind,
  right: CompareFileKind,
): string | null {
  return left === right ? null : '请选择两个相同类型的文件进行比对'
}
