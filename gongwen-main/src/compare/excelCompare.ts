import ExcelJS from 'exceljs'
import type {
  ComparisonSummary,
  ExcelCellDiff,
  ExcelCellSnapshot,
  ExcelComparisonResult,
  ExcelSheetDiff,
  ExcelSheetSnapshot,
  ExcelWorkbookSnapshot,
} from './compareTypes'

function displayCellValue(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (value instanceof Date) return value.toISOString()
  if ('formula' in value || 'sharedFormula' in value) {
    return displayCellValue(value.result ?? null)
  }
  if ('richText' in value) return value.richText.map((part) => part.text).join('')
  if ('hyperlink' in value) return value.text || value.hyperlink
  if ('error' in value) return value.error
  return String(value)
}

function snapshotCell(value: ExcelJS.CellValue): ExcelCellSnapshot | null {
  const displayValue = displayCellValue(value)
  const formula = value && typeof value === 'object' && ('formula' in value || 'sharedFormula' in value)
    ? ('formula' in value ? value.formula : value.sharedFormula)
    : undefined
  if (!displayValue && !formula) return null
  return { value: displayValue, ...(formula ? { formula } : {}) }
}

export async function parseExcelArrayBuffer(
  data: ArrayBuffer | Uint8Array,
  fileName: string,
): Promise<ExcelWorkbookSnapshot> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(data as ArrayBuffer)
  const sheets: ExcelSheetSnapshot[] = workbook.worksheets.map((worksheet) => {
    const cells: Record<string, ExcelCellSnapshot> = {}
    worksheet.eachRow({ includeEmpty: false }, (row) => {
      row.eachCell({ includeEmpty: false }, (cell) => {
        const snapshot = snapshotCell(cell.value)
        if (snapshot) cells[cell.address] = snapshot
      })
    })
    return { name: worksheet.name, cells }
  })
  return { kind: 'excel', fileName, sheets }
}

export async function parseExcelFile(file: File): Promise<ExcelWorkbookSnapshot> {
  return parseExcelArrayBuffer(await file.arrayBuffer(), file.name)
}

function addressCoordinates(address: string): { row: number; column: number } {
  const match = /^([A-Z]+)(\d+)$/.exec(address.toUpperCase())
  if (!match) return { row: 0, column: 0 }
  let column = 0
  for (const char of match[1]) column = column * 26 + char.charCodeAt(0) - 64
  return { row: Number(match[2]), column }
}

function sameCell(left: ExcelCellSnapshot, right: ExcelCellSnapshot): boolean {
  return left.value === right.value && (left.formula ?? '') === (right.formula ?? '')
}

function compareExistingSheet(left: ExcelSheetSnapshot, right: ExcelSheetSnapshot): ExcelSheetDiff {
  const addresses = [...new Set([...Object.keys(left.cells), ...Object.keys(right.cells)])]
    .sort((a, b) => {
      const leftPosition = addressCoordinates(a)
      const rightPosition = addressCoordinates(b)
      return leftPosition.row - rightPosition.row || leftPosition.column - rightPosition.column
    })
  const cells: ExcelCellDiff[] = addresses.map((address) => {
    const leftCell = left.cells[address] ?? null
    const rightCell = right.cells[address] ?? null
    const position = addressCoordinates(address)
    const type = !leftCell ? 'added' : !rightCell ? 'removed' : sameCell(leftCell, rightCell) ? 'equal' : 'changed'
    return { address, ...position, type, left: leftCell, right: rightCell }
  })
  return {
    name: left.name,
    type: cells.some((cell) => cell.type !== 'equal') ? 'changed' : 'equal',
    cells,
    differences: cells.filter((cell) => cell.type !== 'equal').length,
    maxRow: Math.max(1, ...cells.map((cell) => cell.row)),
    maxColumn: Math.max(1, ...cells.map((cell) => cell.column)),
  }
}

function oneSidedSheet(sheet: ExcelSheetSnapshot, type: 'added' | 'removed'): ExcelSheetDiff {
  const cells = Object.entries(sheet.cells).map(([address, cell]) => ({
    address,
    ...addressCoordinates(address),
    type,
    left: type === 'removed' ? cell : null,
    right: type === 'added' ? cell : null,
  })).sort((a, b) => a.row - b.row || a.column - b.column)
  return {
    name: sheet.name,
    type,
    cells,
    differences: 1,
    maxRow: Math.max(1, ...cells.map((cell) => cell.row)),
    maxColumn: Math.max(1, ...cells.map((cell) => cell.column)),
  }
}

export function compareExcelWorkbooks(
  left: ExcelWorkbookSnapshot,
  right: ExcelWorkbookSnapshot,
): ExcelComparisonResult {
  const leftSheets = new Map(left.sheets.map((sheet) => [sheet.name, sheet]))
  const rightSheets = new Map(right.sheets.map((sheet) => [sheet.name, sheet]))
  const names = [...leftSheets.keys(), ...[...rightSheets.keys()].filter((name) => !leftSheets.has(name))]
  const sheets = names.map((name) => {
    const leftSheet = leftSheets.get(name)
    const rightSheet = rightSheets.get(name)
    if (!leftSheet) return oneSidedSheet(rightSheet!, 'added')
    if (!rightSheet) return oneSidedSheet(leftSheet, 'removed')
    return compareExistingSheet(leftSheet, rightSheet)
  })

  const summary: ComparisonSummary = { differences: 0, added: 0, removed: 0, changed: 0 }
  for (const sheet of sheets) {
    if (sheet.type === 'added') summary.added++
    else if (sheet.type === 'removed') summary.removed++
    else {
      for (const cell of sheet.cells) {
        if (cell.type === 'added') summary.added++
        if (cell.type === 'removed') summary.removed++
        if (cell.type === 'changed') summary.changed++
      }
    }
  }
  summary.differences = summary.added + summary.removed + summary.changed
  return { kind: 'excel', leftFileName: left.fileName, rightFileName: right.fileName, sheets, summary }
}
