import { memo, useCallback, useRef, useState } from 'react'
import fridayWideLogoUrl from '../../assets/friday-wide-logo.png'
import type { GongwenAST } from '../../types/ast'
import type { InputFormatPreference } from '../../utils/inputFormatNormalizer'
import type { AppThemeMode } from '../../utils/themeMode'
import { SettingsModal } from '../SettingsModal/SettingsModal'
import { AI_SHORTCUTS } from './aiShortcuts'
import { AppModeSwitch, type AppMode } from './AppModeSwitch'
import './Toolbar.css'

interface ToolbarProps {
  ast: GongwenAST
  onExport: () => void
  onClear: () => void
  onImport: (file: File) => void
  importing?: boolean
  exporting?: boolean
  qualityIssueCount: number
  onQualityCheck: () => void
  inputFormatPreference: InputFormatPreference
  onInputFormatPreferenceChange: (value: InputFormatPreference) => void
  themeMode: AppThemeMode
  onThemeModeChange: (mode: AppThemeMode) => void
  mode: AppMode
  onModeChange: (mode: AppMode) => void
  comparisonDifferenceCount: number
  onClearComparison: () => void
  onRecompare: () => void
}

function QualityButton({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button className="toolbar-btn toolbar-btn--quality" onClick={onClick} title="规范检查" type="button">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M3 2.5H10.5L13 5V13.5H3V2.5Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M10.5 2.5V5H13" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M5.2 8.1L6.5 9.4L9.8 6.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>规范检查</span>
      {count > 0 && <span className="toolbar-quality-badge">{count}</span>}
    </button>
  )
}

export const Toolbar = memo(function Toolbar({
  ast,
  onExport,
  onClear,
  onImport,
  importing,
  exporting,
  qualityIssueCount,
  onQualityCheck,
  inputFormatPreference,
  onInputFormatPreferenceChange,
  themeMode,
  onThemeModeChange,
  mode,
  onModeChange,
  comparisonDifferenceCount,
  onClearComparison,
  onRecompare,
}: ToolbarProps) {
  const hasContent = ast.title !== null || ast.body.length > 0
  const nodeCount = (ast.title ? 1 : 0) + ast.body.length
  const [showSettings, setShowSettings] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) onImport(file)
    event.target.value = ''
  }, [onImport])

  return (
    <div className="toolbar">
      <div className="toolbar-left">
        <AppModeSwitch mode={mode} onChange={onModeChange} />
        <div className="toolbar-theme" aria-label="主题模式">
          {([['light', '亮色'], ['dark', '暗色'], ['paper', '护眼']] as const).map(([theme, label]) => (
            <button
              key={theme}
              type="button"
              className={`toolbar-theme-btn ${themeMode === theme ? 'toolbar-theme-btn--active' : ''}`}
              onClick={() => onThemeModeChange(theme)}
            >
              {label}
            </button>
          ))}
        </div>
        <img className="toolbar-brand-logo" src={fridayWideLogoUrl} alt="Friday 公文排版 内容比对" />
        <div className="toolbar-meta" aria-label="版本信息"><span className="toolbar-version">{__APP_VERSION__}</span></div>
        <nav className="toolbar-ai-shortcuts" aria-label="AI 网站快捷入口">
          {AI_SHORTCUTS.map((shortcut) => (
            <a
              key={shortcut.id}
              className={`toolbar-ai-link toolbar-ai-link--${shortcut.id}`}
              href={shortcut.href}
              target="_blank"
              rel="noopener noreferrer"
              title={shortcut.label}
              aria-label={`打开${shortcut.label}`}
            >
              <img className="toolbar-ai-icon" src={shortcut.iconUrl} alt="" aria-hidden="true" draggable={false} />
            </a>
          ))}
        </nav>
      </div>

      <div className="toolbar-right">
        <QualityButton count={qualityIssueCount} onClick={onQualityCheck} />
        <div className="toolbar-context-actions" data-mode={mode}>
          {mode === 'format' ? (
            <>
              <label className="toolbar-format">
                <span>识别</span>
                <select value={inputFormatPreference} onChange={(event) => onInputFormatPreferenceChange(event.target.value as InputFormatPreference)}>
                  <option value="auto">自动识别</option>
                  <option value="markdown">Markdown 优先</option>
                  <option value="ai">AI 文案优先</option>
                </select>
              </label>
              {hasContent && <span className="toolbar-stats">已识别 {nodeCount} 个段落</span>}
              <button className="toolbar-btn toolbar-btn--settings" onClick={() => setShowSettings(true)} title="公文排版设置" type="button">
                <span aria-hidden="true">⚙</span><span>设置</span>
              </button>
              <button className="toolbar-btn toolbar-btn--import" onClick={() => fileInputRef.current?.click()} disabled={importing} title="导入 .docx 或 .txt 文件" type="button">
                {importing ? '导入中…' : '导入'}
              </button>
              <input ref={fileInputRef} type="file" accept=".docx,.txt,.doc,.wps" onChange={handleFileChange} style={{ display: 'none' }} />
              <button className="toolbar-btn toolbar-btn--clear" onClick={onClear} disabled={!hasContent} type="button">清空</button>
              <button className="toolbar-btn toolbar-btn--export" onClick={onExport} disabled={!hasContent || exporting} type="button">导出 Word</button>
            </>
          ) : (
            <>
              <span className="toolbar-compare-summary">已发现 {comparisonDifferenceCount} 处差异</span>
              <button className="toolbar-btn toolbar-btn--clear" type="button" onClick={onClearComparison}>清空</button>
              <button className="toolbar-btn toolbar-btn--export" type="button" onClick={onRecompare}>重新比对</button>
            </>
          )}
        </div>
      </div>
      {mode === 'format' && showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </div>
  )
})
