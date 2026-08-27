import {
  applyQualityIssue,
  undoQualityIssueFix,
  type QualityAppliedFix,
  type QualityIssue,
} from '../utils/qualityCheck'
import type { QualityTextSource } from '../utils/qualitySources'
import type { CompareSide, ParsedCompareDocument } from './compareTypes'
import {
  comparisonSessionReducer,
  type ComparisonSessionState,
} from './comparisonSession'

export type ComparisonQualityTarget = CompareSide | 'both'

export interface ComparisonQualityApplyResult {
  state: ComparisonSessionState
  fix: QualityAppliedFix
}

export interface ComparisonQualityUndoResult {
  state: ComparisonSessionState
  count: number
}

interface ParsedSourceId {
  side: CompareSide
  kind: 'word' | 'excel'
  paragraphIndex?: number
  sheetName?: string
  address?: string
}

function sourceLabel(side: CompareSide): string {
  return side === 'left' ? '原文件' : '对比文件'
}

function sourcesForDocument(side: CompareSide, document: ParsedCompareDocument): QualityTextSource[] {
  if (document.kind === 'word') {
    return document.paragraphs.map((text, index) => ({
      id: `${side}:word:${index}`,
      label: sourceLabel(side),
      locationLabel: `第 ${index + 1} 行`,
      text,
    }))
  }

  return document.sheets.flatMap((sheet) => Object.entries(sheet.cells)
    .filter(([, cell]) => !cell.formula && cell.value.trim().length > 0)
    .map(([address, cell]) => ({
      id: `${side}:excel:${encodeURIComponent(sheet.name)}:${address}`,
      label: sourceLabel(side),
      locationLabel: `${sheet.name}!${address}`,
      text: cell.value,
    })))
}

export function comparisonQualitySources(
  state: ComparisonSessionState,
  target: ComparisonQualityTarget,
): QualityTextSource[] {
  const sides: CompareSide[] = target === 'both' ? ['left', 'right'] : [target]
  return sides.flatMap((side) => {
    const document = state[side].workingCopy
    return document ? sourcesForDocument(side, document) : []
  })
}

function parseSourceId(sourceId: string | undefined): ParsedSourceId | null {
  if (!sourceId) return null
  const parts = sourceId.split(':')
  const side = parts[0]
  const kind = parts[1]
  if ((side !== 'left' && side !== 'right') || (kind !== 'word' && kind !== 'excel')) return null

  if (kind === 'word') {
    const paragraphIndex = Number(parts[2])
    return Number.isInteger(paragraphIndex) && paragraphIndex >= 0
      ? { side, kind, paragraphIndex }
      : null
  }

  if (parts.length !== 4 || !parts[2] || !parts[3]) return null
  try {
    return {
      side,
      kind,
      sheetName: decodeURIComponent(parts[2]),
      address: parts[3],
    }
  } catch {
    return null
  }
}

function updateSourceText(
  document: ParsedCompareDocument,
  source: ParsedSourceId,
  text: string,
): ParsedCompareDocument | null {
  if (source.kind === 'word') {
    if (document.kind !== 'word' || source.paragraphIndex === undefined
      || source.paragraphIndex >= document.paragraphs.length) return null
    const paragraphs = [...document.paragraphs]
    paragraphs[source.paragraphIndex] = text
    return { ...document, paragraphs }
  }

  if (document.kind !== 'excel' || !source.sheetName || !source.address) return null
  const sheetIndex = document.sheets.findIndex((sheet) => sheet.name === source.sheetName)
  if (sheetIndex === -1 || !document.sheets[sheetIndex].cells[source.address]) return null

  const sheets = [...document.sheets]
  const sheet = sheets[sheetIndex]
  sheets[sheetIndex] = {
    ...sheet,
    cells: {
      ...sheet.cells,
      [source.address]: { ...sheet.cells[source.address], value: text },
    },
  }
  return { ...document, sheets }
}

function textForSource(document: ParsedCompareDocument, source: ParsedSourceId): string | null {
  if (source.kind === 'word') {
    if (document.kind !== 'word' || source.paragraphIndex === undefined) return null
    return document.paragraphs[source.paragraphIndex] ?? null
  }
  if (document.kind !== 'excel' || !source.sheetName || !source.address) return null
  return document.sheets.find((sheet) => sheet.name === source.sheetName)?.cells[source.address]?.value ?? null
}

export function applyComparisonQualityIssue(
  state: ComparisonSessionState,
  issue: QualityIssue,
): ComparisonQualityApplyResult | null {
  const source = parseSourceId(issue.sourceId)
  if (!source) return null
  const document = state[source.side].workingCopy
  if (!document) return null
  const currentText = textForSource(document, source)
  if (currentText === null) return null
  const applied = applyQualityIssue(currentText, issue)
  if (!applied) return null
  const updatedDocument = updateSourceText(document, source, applied.text)
  if (!updatedDocument) return null

  return {
    state: comparisonSessionReducer(state, {
      type: 'updateWorkingCopy',
      side: source.side,
      document: updatedDocument,
    }),
    fix: { ...applied.appliedFix, sourceId: issue.sourceId },
  }
}

export function undoComparisonQualityIssue(
  state: ComparisonSessionState,
  fix: QualityAppliedFix,
): ComparisonQualityUndoResult {
  const source = parseSourceId(fix.sourceId)
  if (!source) return { state, count: 0 }
  const document = state[source.side].workingCopy
  if (!document) return { state, count: 0 }
  const currentText = textForSource(document, source)
  if (currentText === null) return { state, count: 0 }
  const undone = undoQualityIssueFix(currentText, fix)
  if (!undone.count) return { state, count: 0 }
  const updatedDocument = updateSourceText(document, source, undone.text)
  if (!updatedDocument) return { state, count: 0 }

  return {
    state: comparisonSessionReducer(state, {
      type: 'updateWorkingCopy',
      side: source.side,
      document: updatedDocument,
    }),
    count: undone.count,
  }
}
