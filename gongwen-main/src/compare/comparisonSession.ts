import { compareExcelWorkbooks, parseExcelFile } from './excelCompare'
import { detectCompareFileKind } from './fileKind'
import { compareWordDocuments, parseWordFile } from './wordCompare'
import type {
  CompareSide,
  ComparisonResult,
  ParsedCompareDocument,
} from './compareTypes'

export interface ComparisonSideState {
  original: ParsedCompareDocument | null
  workingCopy: ParsedCompareDocument | null
  loading: boolean
  error: string | null
}

export interface ComparisonSessionState {
  left: ComparisonSideState
  right: ComparisonSideState
  result: ComparisonResult | null
  error: string | null
  onlyDifferences: boolean
  syncScroll: boolean
  activeSheet: string | null
}

export type ComparisonSessionAction =
  | { type: 'replaceState'; state: ComparisonSessionState }
  | { type: 'loading'; side: CompareSide }
  | { type: 'loaded'; side: CompareSide; document: ParsedCompareDocument }
  | { type: 'failed'; side: CompareSide; error: string }
  | { type: 'updateWorkingCopy'; side: CompareSide; document: ParsedCompareDocument }
  | { type: 'setResult'; result: ComparisonResult | null; error?: string | null }
  | { type: 'setOnlyDifferences'; value: boolean }
  | { type: 'setSyncScroll'; value: boolean }
  | { type: 'setActiveSheet'; value: string | null }
  | { type: 'swap' }
  | { type: 'clear' }

function emptySide(): ComparisonSideState {
  return { original: null, workingCopy: null, loading: false, error: null }
}

export function createInitialComparisonSession(): ComparisonSessionState {
  return {
    left: emptySide(),
    right: emptySide(),
    result: null,
    error: null,
    onlyDifferences: false,
    syncScroll: true,
    activeSheet: null,
  }
}

function updateSide(
  state: ComparisonSessionState,
  side: CompareSide,
  update: (current: ComparisonSideState) => ComparisonSideState,
): ComparisonSessionState {
  return { ...state, [side]: update(state[side]), result: null, error: null }
}

export function comparisonSessionReducer(
  state: ComparisonSessionState,
  action: ComparisonSessionAction,
): ComparisonSessionState {
  switch (action.type) {
    case 'replaceState':
      return action.state
    case 'loading':
      return updateSide(state, action.side, (current) => ({ ...current, loading: true, error: null }))
    case 'loaded':
      return recomputeComparison(updateSide(state, action.side, () => ({
        original: action.document,
        workingCopy: action.document,
        loading: false,
        error: null,
      })))
    case 'failed':
      return updateSide(state, action.side, (current) => ({ ...current, loading: false, error: action.error }))
    case 'updateWorkingCopy':
      return recomputeComparison(updateSide(state, action.side, (current) => ({ ...current, workingCopy: action.document })))
    case 'setResult':
      return { ...state, result: action.result, error: action.error ?? null }
    case 'setOnlyDifferences':
      return { ...state, onlyDifferences: action.value }
    case 'setSyncScroll':
      return { ...state, syncScroll: action.value }
    case 'setActiveSheet':
      return { ...state, activeSheet: action.value }
    case 'swap':
      return recomputeComparison({ ...state, left: state.right, right: state.left, result: null, error: null })
    case 'clear':
      return createInitialComparisonSession()
  }
}

export function recomputeComparison(state: ComparisonSessionState): ComparisonSessionState {
  const left = state.left.workingCopy
  const right = state.right.workingCopy
  if (!left || !right) return { ...state, result: null, error: null }
  if (left.kind !== right.kind) {
    return { ...state, result: null, error: '请选择两个相同类型的文件进行比对' }
  }
  const result = left.kind === 'word'
    ? compareWordDocuments(left, right as typeof left)
    : compareExcelWorkbooks(left, right as typeof left)
  return {
    ...state,
    result,
    error: null,
    activeSheet: result.kind === 'excel' ? (state.activeSheet ?? result.sheets[0]?.name ?? null) : null,
  }
}

export async function parseCompareFile(file: File): Promise<ParsedCompareDocument> {
  const detected = detectCompareFileKind(file.name)
  if (!detected.kind) throw new Error(detected.error)
  return detected.kind === 'word' ? parseWordFile(file) : parseExcelFile(file)
}
