export type AppMode = 'format' | 'compare'

interface AppModeSwitchProps {
  mode: AppMode
  onChange: (mode: AppMode) => void
}

export function AppModeSwitch({ mode, onChange }: AppModeSwitchProps) {
  return (
    <div className="app-mode-switch" data-mode={mode} aria-label="应用模式">
      <span className="app-mode-switch-glow" aria-hidden="true" />
      <span className="app-mode-switch-indicator" aria-hidden="true" />
      <button type="button" className="app-mode-switch-btn" onClick={() => onChange('format')} aria-pressed={mode === 'format'}>
        <span className="app-mode-switch-icon app-mode-switch-icon--format" aria-hidden="true">
          <span className="app-mode-switch-doc" />
          <span className="app-mode-switch-ruler" />
        </span>
        <span>排版</span>
      </button>
      <button type="button" className="app-mode-switch-btn" onClick={() => onChange('compare')} aria-pressed={mode === 'compare'}>
        <span className="app-mode-switch-icon app-mode-switch-icon--compare" aria-hidden="true">
          <span className="app-mode-switch-sheet app-mode-switch-sheet--back" />
          <span className="app-mode-switch-sheet app-mode-switch-sheet--front" />
        </span>
        <span>比对</span>
      </button>
    </div>
  )
}
