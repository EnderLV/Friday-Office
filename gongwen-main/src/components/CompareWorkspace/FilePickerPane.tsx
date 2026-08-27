import type { CompareSide } from '../../compare/compareTypes'
import type { ComparisonSideState } from '../../compare/comparisonSession'

interface FilePickerPaneProps {
  side: CompareSide
  state: ComparisonSideState
  onFileSelect: (side: CompareSide, file: File) => void
}

export function FilePickerPane({ side, state, onFileSelect }: FilePickerPaneProps) {
  const role = side === 'left' ? '原文件' : '对比文件'
  const inputId = `compare-file-${side}`
  const fileName = state.workingCopy?.fileName
  return (
    <section className={`compare-file-picker ${state.error ? 'compare-file-picker--error' : ''}`}>
      <div className="compare-file-picker-copy">
        <span className="compare-file-role">{role}</span>
        <strong>{fileName ?? `选择${role}`}</strong>
        <span>{state.loading ? '正在解析文件…' : state.error ?? '.docx 或 .xlsx'}</span>
      </div>
      <label className="compare-file-button" htmlFor={inputId}>{fileName ? '更换' : '选择文件'}</label>
      <input
        id={inputId}
        type="file"
        accept=".docx,.xlsx,.doc,.wps,.xls"
        disabled={state.loading}
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onFileSelect(side, file)
          event.target.value = ''
        }}
      />
    </section>
  )
}

