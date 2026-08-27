import type { ExcelCellDiff, ExcelComparisonResult } from '../../compare/compareTypes'

interface ExcelDiffViewProps {
  result: ExcelComparisonResult
  activeSheet: string | null
  onlyDifferences: boolean
  onSheetChange?: (name: string) => void
}

function cellText(cell: ExcelCellDiff['left']): string {
  if (!cell) return '空'
  return cell.formula ? `${cell.value}  [=${cell.formula}]` : cell.value
}

function CellTable({ cells, side }: { cells: ExcelCellDiff[]; side: 'left' | 'right' }) {
  return (
    <table className="compare-excel-table">
      <thead><tr><th>单元格</th><th>内容 / 公式</th></tr></thead>
      <tbody>
        {cells.map((cell) => (
          <tr key={`${side}-${cell.address}`} className={`compare-cell compare-cell--${cell.type}`}>
            <th>{cell.address}</th>
            <td>{cellText(cell[side])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function ExcelDiffView({ result, activeSheet, onlyDifferences, onSheetChange }: ExcelDiffViewProps) {
  const sheet = result.sheets.find((item) => item.name === activeSheet) ?? result.sheets[0]
  const cells = sheet
    ? (onlyDifferences ? sheet.cells.filter((cell) => cell.type !== 'equal') : sheet.cells)
    : []
  return (
    <div className="compare-excel-view">
      <div className="compare-sheet-tabs" role="tablist" aria-label="工作表">
        {result.sheets.map((item) => (
          <button
            key={item.name}
            type="button"
            role="tab"
            aria-selected={item.name === sheet?.name}
            className={`compare-sheet-tab ${item.name === sheet?.name ? 'compare-sheet-tab--active' : ''}`}
            onClick={() => onSheetChange?.(item.name)}
          >
            <span>{item.name}</span><span>{item.differences}</span>
          </button>
        ))}
      </div>
      <div className="compare-excel-sides">
        <section><div className="compare-side-head"><strong>原文件</strong><span>{result.leftFileName}</span></div><CellTable cells={cells} side="left" /></section>
        <section><div className="compare-side-head"><strong>对比文件</strong><span>{result.rightFileName}</span></div><CellTable cells={cells} side="right" /></section>
      </div>
      {!sheet && <div className="compare-no-difference">工作簿中没有可比较的内容</div>}
    </div>
  )
}

