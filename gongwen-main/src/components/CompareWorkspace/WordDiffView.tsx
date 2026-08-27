import type { WordComparisonResult, WordDiffSegment } from '../../compare/compareTypes'

interface WordDiffViewProps {
  result: WordComparisonResult
  onlyDifferences: boolean
}

function Segments({ segments }: { segments: WordDiffSegment[] }) {
  return segments.map((segment, index) => (
    <span key={`${index}-${segment.text}`} className={segment.changed ? 'compare-change-text' : undefined}>
      {segment.text}
    </span>
  ))
}

export function WordDiffView({ result, onlyDifferences }: WordDiffViewProps) {
  const rows = onlyDifferences ? result.rows.filter((row) => row.type !== 'equal') : result.rows
  return (
    <div className="compare-diff-view compare-word-view">
      <div className="compare-side-head"><strong>原文件</strong><span>{result.leftFileName}</span></div>
      <div className="compare-side-head"><strong>对比文件</strong><span>{result.rightFileName}</span></div>
      {rows.map((row) => (
        <div className="compare-aligned-row" key={row.id}>
          <div className={`compare-row compare-row--${row.type}`}>
            <span className="compare-line-number">{row.leftLineNumber ?? '—'}</span>
            <span className="compare-row-text">{row.leftText === null ? <em>此处无内容</em> : <Segments segments={row.leftSegments} />}</span>
          </div>
          <div className={`compare-row compare-row--${row.type}`}>
            <span className="compare-line-number">{row.rightLineNumber ?? '—'}</span>
            <span className="compare-row-text">{row.rightText === null ? <em>此处无内容</em> : <Segments segments={row.rightSegments} />}</span>
          </div>
        </div>
      ))}
      {rows.length === 0 && <div className="compare-no-difference">两个文件内容一致</div>}
    </div>
  )
}

