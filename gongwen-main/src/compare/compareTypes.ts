export type CompareFileKind = 'word' | 'excel'
export type CompareSide = 'left' | 'right'

export interface ParsedWordDocument {
  kind: 'word'
  fileName: string
  paragraphs: string[]
}

export interface ExcelCellSnapshot {
  value: string
  formula?: string
}

export interface ExcelSheetSnapshot {
  name: string
  cells: Record<string, ExcelCellSnapshot>
}

export interface ExcelWorkbookSnapshot {
  kind: 'excel'
  fileName: string
  sheets: ExcelSheetSnapshot[]
}

export type ParsedCompareDocument = ParsedWordDocument | ExcelWorkbookSnapshot

export interface ComparisonSummary {
  differences: number
  added: number
  removed: number
  changed: number
}

export interface WordDiffSegment {
  text: string
  changed: boolean
}

export type WordDiffRowType = 'equal' | 'changed' | 'added' | 'removed'

export interface WordDiffRow {
  id: string
  type: WordDiffRowType
  leftLineNumber: number | null
  rightLineNumber: number | null
  leftText: string | null
  rightText: string | null
  leftSegments: WordDiffSegment[]
  rightSegments: WordDiffSegment[]
}

export interface WordComparisonResult {
  kind: 'word'
  leftFileName: string
  rightFileName: string
  rows: WordDiffRow[]
  summary: ComparisonSummary
}

export type ExcelCellDiffType = 'equal' | 'changed' | 'added' | 'removed'

export interface ExcelCellDiff {
  address: string
  row: number
  column: number
  type: ExcelCellDiffType
  left: ExcelCellSnapshot | null
  right: ExcelCellSnapshot | null
}

export interface ExcelSheetDiff {
  name: string
  type: ExcelCellDiffType
  cells: ExcelCellDiff[]
  differences: number
  maxRow: number
  maxColumn: number
}

export interface ExcelComparisonResult {
  kind: 'excel'
  leftFileName: string
  rightFileName: string
  sheets: ExcelSheetDiff[]
  summary: ComparisonSummary
}

export type ComparisonResult = WordComparisonResult | ExcelComparisonResult

