import type { Dispatch } from 'react'
import type { CompareSide } from '../../compare/compareTypes'
import type { ComparisonSessionAction, ComparisonSessionState } from '../../compare/comparisonSession'
import { ExcelDiffView } from './ExcelDiffView'
import { FilePickerPane } from './FilePickerPane'
import { WordDiffView } from './WordDiffView'
import './CompareWorkspace.css'

interface CompareWorkspaceProps {
  state: ComparisonSessionState
  dispatch: Dispatch<ComparisonSessionAction>
  onFileSelect: (side: CompareSide, file: File) => void
}

export function CompareWorkspace({ state, dispatch, onFileSelect }: CompareWorkspaceProps) {
  const hasBothFiles = !!state.left.workingCopy && !!state.right.workingCopy
  return (
    <main className="compare-workspace">
      <div className="compare-workspace-controls">
        <div className="compare-view-options">
          <label><input type="checkbox" checked={state.onlyDifferences} onChange={(event) => dispatch({ type: 'setOnlyDifferences', value: event.target.checked })} />仅看差异</label>
          <button type="button" className="compare-text-button" onClick={() => dispatch({ type: 'setOnlyDifferences', value: false })}>展开全部</button>
          <label><input type="checkbox" checked={state.syncScroll} onChange={(event) => dispatch({ type: 'setSyncScroll', value: event.target.checked })} />同步滚动</label>
        </div>
        {state.result && <span className="compare-result-summary">新增 {state.result.summary.added} · 删除 {state.result.summary.removed} · 修改 {state.result.summary.changed}</span>}
      </div>

      <div className="compare-file-row">
        <FilePickerPane side="left" state={state.left} onFileSelect={onFileSelect} />
        <button className="compare-swap-button" type="button" onClick={() => dispatch({ type: 'swap' })} disabled={!hasBothFiles} aria-label="交换左右文件" title="交换左右文件">⇄</button>
        <FilePickerPane side="right" state={state.right} onFileSelect={onFileSelect} />
      </div>

      {state.error && <div className="compare-error" role="alert">{state.error}</div>}
      <div className="compare-content">
        {!state.result && !state.error && (
          <div className="compare-empty-state">
            <strong>{hasBothFiles ? '文件已载入，正在生成差异' : '请选择两个相同类型的文件'}</strong>
            <span>文件仅在当前浏览器中解析，不会上传或覆盖原文件</span>
          </div>
        )}
        {state.result?.kind === 'word' && <WordDiffView result={state.result} onlyDifferences={state.onlyDifferences} />}
        {state.result?.kind === 'excel' && (
          <ExcelDiffView
            result={state.result}
            activeSheet={state.activeSheet}
            onlyDifferences={state.onlyDifferences}
            onSheetChange={(name) => dispatch({ type: 'setActiveSheet', value: name })}
          />
        )}
      </div>
    </main>
  )
}

