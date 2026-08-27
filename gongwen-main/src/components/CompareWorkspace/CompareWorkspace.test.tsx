import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createInitialComparisonSession } from '../../compare/comparisonSession'
import { compareExcelWorkbooks } from '../../compare/excelCompare'
import { compareWordDocuments } from '../../compare/wordCompare'
import type { ExcelWorkbookSnapshot, ParsedWordDocument } from '../../compare/compareTypes'
import { ExcelDiffView } from './ExcelDiffView'
import { CompareWorkspace } from './CompareWorkspace'
import { WordDiffView } from './WordDiffView'

describe('comparison views', () => {
  it('renders two in-workspace file pickers before files are selected', () => {
    const html = renderToStaticMarkup(
      <CompareWorkspace
        state={createInitialComparisonSession()}
        dispatch={() => undefined}
        onFileSelect={() => undefined}
      />,
    )

    expect(html).toContain('选择原文件')
    expect(html).toContain('选择对比文件')
    expect(html).toContain('.docx 或 .xlsx')
    expect(html).toContain('交换左右文件')
  })

  it('renders aligned red Word changes on both sides', () => {
    const left: ParsedWordDocument = { kind: 'word', fileName: '原稿.docx', paragraphs: ['每月25日前报送。'] }
    const right: ParsedWordDocument = { kind: 'word', fileName: '修订稿.docx', paragraphs: ['每月20日前报送。', '新增说明。'] }
    const html = renderToStaticMarkup(<WordDiffView result={compareWordDocuments(left, right)} onlyDifferences={false} />)

    expect(html).toContain('compare-change-text')
    expect(html).toContain('compare-row--changed')
    expect(html).toContain('compare-row--added')
    expect(html).toContain('5')
    expect(html).toContain('0')
    expect(html).toContain('新增说明')
  })

  it('renders Excel sheet tabs, addresses, values, and formulas', () => {
    const left: ExcelWorkbookSnapshot = {
      kind: 'excel', fileName: '原表.xlsx', sheets: [{ name: '统计表', cells: { B2: { value: '12', formula: 'SUM(A2:A3)' } } }],
    }
    const right: ExcelWorkbookSnapshot = {
      kind: 'excel', fileName: '修订表.xlsx', sheets: [{ name: '统计表', cells: { B2: { value: '15', formula: 'SUM(A2:A4)' } } }],
    }
    const html = renderToStaticMarkup(<ExcelDiffView result={compareExcelWorkbooks(left, right)} activeSheet="统计表" onlyDifferences={false} />)

    expect(html).toContain('统计表')
    expect(html).toContain('B2')
    expect(html).toContain('compare-cell--changed')
    expect(html).toContain('SUM(A2:A3)')
    expect(html).toContain('SUM(A2:A4)')
  })
})
