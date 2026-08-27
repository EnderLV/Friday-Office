import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'
import {
  compareExcelWorkbooks,
  parseExcelArrayBuffer,
} from '../excelCompare'
import type { ExcelWorkbookSnapshot } from '../compareTypes'

function workbook(
  fileName: string,
  sheets: ExcelWorkbookSnapshot['sheets'],
): ExcelWorkbookSnapshot {
  return { kind: 'excel', fileName, sheets }
}

describe('Excel content comparison', () => {
  it('reports sheet, value, and formula differences by address', () => {
    const left = workbook('原表.xlsx', [
      { name: '统计表', cells: { A1: { value: '部门' }, B2: { value: '12' }, C2: { value: '3', formula: 'SUM(A2:B2)' } } },
    ])
    const right = workbook('修订表.xlsx', [
      { name: '统计表', cells: { A1: { value: '部门' }, B2: { value: '15' }, C2: { value: '3', formula: 'SUM(B2:B2)' } } },
      { name: '新增表', cells: { A1: { value: '说明' } } },
    ])

    const result = compareExcelWorkbooks(left, right)

    expect(result.summary).toEqual({ differences: 3, added: 1, removed: 0, changed: 2 })
    expect(result.sheets.find((sheet) => sheet.name === '统计表')?.cells
      .filter((cell) => cell.type !== 'equal')
      .map((cell) => cell.address)).toEqual(['B2', 'C2'])
    expect(result.sheets.find((sheet) => sheet.name === '新增表')?.type).toBe('added')
  })

  it('parses values and formulas from an in-memory XLSX workbook', async () => {
    const source = new ExcelJS.Workbook()
    const sheet = source.addWorksheet('汇总')
    sheet.getCell('A1').value = '数量'
    sheet.getCell('B2').value = 12
    sheet.getCell('C2').value = { formula: 'SUM(B2:B2)', result: 12 }
    const bytes = await source.xlsx.writeBuffer()

    const parsed = await parseExcelArrayBuffer(bytes, '汇总.xlsx')

    expect(parsed.sheets).toEqual([{
      name: '汇总',
      cells: {
        A1: { value: '数量' },
        B2: { value: '12' },
        C2: { value: '12', formula: 'SUM(B2:B2)' },
      },
    }])
  })

  it('ignores formatting-only differences and terminal empty cells', () => {
    const left = workbook('左.xlsx', [{ name: '表1', cells: { A1: { value: '相同' } } }])
    const right = workbook('右.xlsx', [{ name: '表1', cells: { A1: { value: '相同' } } }])

    expect(compareExcelWorkbooks(left, right).summary.differences).toBe(0)
  })
})
