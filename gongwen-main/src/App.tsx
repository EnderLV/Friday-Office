import { useState, useCallback, useEffect, useRef, useMemo, useReducer } from 'react'
import { Editor } from './components/Editor/Editor'
import { Preview } from './components/Preview/Preview'
import { Toolbar } from './components/Toolbar/Toolbar'
import type { AppMode } from './components/Toolbar/AppModeSwitch'
import { CompareWorkspace } from './components/CompareWorkspace/CompareWorkspace'
import {
  QualityPanel,
  type QualityActionNotice,
  type QualityCategoryFilter,
} from './components/QualityPanel/QualityPanel'
import { useDocumentParser } from './hooks/useDocumentParser'
import { useDocumentConfig } from './contexts/useDocumentConfig'
import { sanitizeText } from './utils/sanitize'
import {
  analyzeDocumentQuality,
  applyQualityIssue,
  applySafeQualityFixes,
  createVisibleQualityResult,
  undoQualityIssueFix,
  type QualityAppliedFix,
  type QualityIssue,
} from './utils/qualityCheck'
import { analyzeQualitySources } from './utils/qualitySources'
import { normalizeInputFormat, type InputFormatPreference } from './utils/inputFormatNormalizer'
import { normalizeThemeMode, type AppThemeMode } from './utils/themeMode'
import { normalizeAppMode } from './utils/appMode'
import {
  comparisonSessionReducer,
  createInitialComparisonSession,
  parseCompareFile,
  recomputeComparison,
} from './compare/comparisonSession'
import type { CompareSide } from './compare/compareTypes'
import {
  applyComparisonQualityIssue,
  comparisonQualitySources,
  undoComparisonQualityIssue,
  type ComparisonQualityTarget,
} from './compare/comparisonQuality'
import { isChunkLoadError, reloadOnceOnChunkError } from './utils/lazyImport'
import './App.css'

const STORAGE_KEY_TEXT = 'docx-editor-text'
const STORAGE_KEY_INPUT_FORMAT = 'docx-input-format-preference'
const STORAGE_KEY_THEME = 'docx-app-theme'
const STORAGE_KEY_APP_MODE = 'docx-app-mode'

/** 从 localStorage 读取持久化的编辑区文本 */
function loadText(): string {
  try {
    return localStorage.getItem(STORAGE_KEY_TEXT) ?? ''
  } catch {
    return ''
  }
}

function loadInputFormatPreference(): InputFormatPreference {
  try {
    const value = localStorage.getItem(STORAGE_KEY_INPUT_FORMAT)
    return value === 'markdown' || value === 'ai' || value === 'auto' ? value : 'auto'
  } catch {
    return 'auto'
  }
}

function loadThemeMode(): AppThemeMode {
  try {
    return normalizeThemeMode(localStorage.getItem(STORAGE_KEY_THEME))
  } catch {
    return 'light'
  }
}

function loadAppMode(): AppMode {
  try {
    return normalizeAppMode(localStorage.getItem(STORAGE_KEY_APP_MODE))
  } catch {
    return 'format'
  }
}

function App() {
  const [text, setText] = useState(loadText)
  const [inputFormatPreference, setInputFormatPreference] = useState<InputFormatPreference>(loadInputFormatPreference)
  const [themeMode, setThemeMode] = useState<AppThemeMode>(loadThemeMode)
  const [appMode, setAppMode] = useState<AppMode>(loadAppMode)
  const [comparisonState, comparisonDispatch] = useReducer(
    comparisonSessionReducer,
    undefined,
    createInitialComparisonSession,
  )
  const [importing, setImporting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [showQualityPanel, setShowQualityPanel] = useState(false)
  const [activeQualityCategory, setActiveQualityCategory] = useState<QualityCategoryFilter>('all')
  const [comparisonQualityTarget, setComparisonQualityTarget] = useState<ComparisonQualityTarget>('both')
  const [ignoredQualityIssueIds, setIgnoredQualityIssueIds] = useState<Set<string>>(() => new Set())
  const [appliedQualityFixes, setAppliedQualityFixes] = useState<QualityAppliedFix[]>([])
  const [appliedQualityIssues, setAppliedQualityIssues] = useState<QualityIssue[]>([])
  const [qualityActionNotice, setQualityActionNotice] = useState<QualityActionNotice | null>(null)

  // 自动规范化 + 净化：解析前预处理，编辑器保留原文不干扰输入
  const normalized = useMemo(
    () => normalizeInputFormat(text, inputFormatPreference),
    [text, inputFormatPreference],
  )
  const parserInput = useMemo(
    () => normalized.detectedFormat === 'markdown'
      ? normalized.text
      : sanitizeText(normalized.text).text,
    [normalized],
  )
  const ast = useDocumentParser(parserInput)
  const editorQualityResult = useMemo(() => analyzeDocumentQuality(text), [text])
  const activeComparisonQualitySources = useMemo(
    () => comparisonQualitySources(comparisonState, comparisonQualityTarget),
    [comparisonQualityTarget, comparisonState],
  )
  const comparisonQualityResult = useMemo(
    () => analyzeQualitySources(activeComparisonQualitySources),
    [activeComparisonQualitySources],
  )
  const qualityResult = appMode === 'format' ? editorQualityResult : comparisonQualityResult
  const activeQualitySourceIds = useMemo(
    () => appMode === 'format'
      ? new Set(['editor'])
      : new Set(activeComparisonQualitySources.map((source) => source.id)),
    [activeComparisonQualitySources, appMode],
  )
  const activeAppliedQualityIssues = useMemo(
    () => appliedQualityIssues.filter((issue) => activeQualitySourceIds.has(issue.sourceId)),
    [activeQualitySourceIds, appliedQualityIssues],
  )
  const activeAppliedQualityFixes = useMemo(
    () => appliedQualityFixes.filter((fix) => activeQualitySourceIds.has(fix.sourceId ?? 'editor')),
    [activeQualitySourceIds, appliedQualityFixes],
  )
  const visibleQualityResult = useMemo(
    () => createVisibleQualityResult(qualityResult, ignoredQualityIssueIds, activeAppliedQualityIssues),
    [activeAppliedQualityIssues, ignoredQualityIssueIds, qualityResult],
  )
  const { config } = useDocumentConfig()
  const configRef = useRef(config)

  useEffect(() => {
    configRef.current = config
  }, [config])

  // Auto-Save: debounce 500ms 写入 localStorage
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => {
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY_TEXT, text)
      } catch {
        // localStorage 写入失败（空间不足等）静默忽略
      }
    }, 500)
    return () => clearTimeout(timerRef.current)
  }, [text])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_INPUT_FORMAT, inputFormatPreference)
    } catch {
      // 静默忽略
    }
  }, [inputFormatPreference])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_THEME, themeMode)
    } catch {
      // 静默忽略
    }
  }, [themeMode])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_APP_MODE, appMode)
    } catch {
      // 静默忽略
    }
  }, [appMode])

  useEffect(() => {
    setIgnoredQualityIssueIds((previous) => new Set(
      [...previous].filter((issueId) => issueId.startsWith('editor:')),
    ))
    setAppliedQualityFixes((previous) => previous.filter((fix) => (fix.sourceId ?? 'editor') === 'editor'))
    setAppliedQualityIssues((previous) => previous.filter((issue) => issue.sourceId === 'editor'))
    setQualityActionNotice(null)
  }, [comparisonState.left.original, comparisonState.right.original])

  const handleExport = useCallback(async () => {
    if (
      visibleQualityResult.summary.high > 0
      && !confirm(`规范检查发现 ${visibleQualityResult.summary.high} 个高风险项，仍要导出 Word 吗？`)
    ) {
      setShowQualityPanel(true)
      return
    }

    setExporting(true)

    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve())
    })

    try {
      const { downloadDocx } = await import('./exporter/download')
      // 成功后清 flag
      try { sessionStorage.removeItem('chunk-reload-export') } catch {
        // sessionStorage 不可用时忽略，导出流程不依赖该清理动作
      }
      await downloadDocx(ast, configRef.current)
    } catch (err) {
      if (reloadOnceOnChunkError(err, 'chunk-reload-export')) return
      console.error('导出失败:', err)
      alert(
        isChunkLoadError(err)
          ? '导出模块加载失败，可能是网页版本已更新。请强制刷新页面（Ctrl+F5 / Cmd+Shift+R）后重试。'
          : '导出失败，请检查控制台日志'
      )
    } finally {
      setExporting(false)
    }
  }, [ast, visibleQualityResult.summary.high])

  const handleEditorChange = useCallback((nextText: string) => {
    setText(nextText)
    setAppliedQualityFixes([])
    setAppliedQualityIssues([])
    setQualityActionNotice(null)
  }, [])

  const handleApplySafeFixes = useCallback(() => {
    if (appMode !== 'format') return
    const result = applySafeQualityFixes(text)
    if (result.count > 0) {
      setText(result.text)
      setAppliedQualityFixes([])
      setAppliedQualityIssues([])
      setQualityActionNotice(null)
    }
  }, [appMode, text])

  const handleApplyQualityIssue = useCallback((issue: QualityIssue) => {
    const result = appMode === 'format'
      ? applyQualityIssue(text, issue)
      : applyComparisonQualityIssue(comparisonState, issue)
    if (!result) return

    if (appMode === 'format' && 'text' in result) {
      setText(result.text)
    } else if (appMode === 'compare' && 'state' in result) {
      comparisonDispatch({ type: 'replaceState', state: result.state })
    }
    const appliedFix = 'appliedFix' in result ? result.appliedFix : result.fix
    setAppliedQualityFixes((prev) => [
      appliedFix,
      ...prev.filter((fix) => fix.id !== appliedFix.id),
    ])
    setAppliedQualityIssues((prev) => [
      issue,
      ...prev.filter((item) => item.id !== issue.id),
    ])
    setQualityActionNotice({
      type: 'applied',
      issueId: issue.id,
      lineNumber: issue.lineNumber,
      excerpt: issue.excerpt,
      sourceLabel: issue.sourceId === 'editor' ? undefined : issue.sourceLabel,
      locationLabel: issue.locationLabel,
    })
  }, [appMode, comparisonState, text])

  const handleIgnoreQualityIssue = useCallback((issue: QualityIssue) => {
    setIgnoredQualityIssueIds((prev) => {
      const next = new Set(prev)
      next.add(issue.id)
      return next
    })
    setQualityActionNotice({
      type: 'ignored',
      issueId: issue.id,
      lineNumber: issue.lineNumber,
      excerpt: issue.excerpt,
      sourceLabel: issue.sourceId === 'editor' ? undefined : issue.sourceLabel,
      locationLabel: issue.locationLabel,
    })
  }, [])

  const handleUndoQualityFix = useCallback((fix: QualityAppliedFix) => {
    const result = appMode === 'format'
      ? undoQualityIssueFix(text, fix)
      : undoComparisonQualityIssue(comparisonState, fix)
    if (result.count === 0) return

    if (appMode === 'format' && 'text' in result) {
      setText(result.text)
    } else if (appMode === 'compare' && 'state' in result) {
      comparisonDispatch({ type: 'replaceState', state: result.state })
    }
    const issue = appliedQualityIssues.find((item) => item.id === fix.issueId)
    setAppliedQualityFixes((prev) => prev.filter((item) => item.id !== fix.id))
    setAppliedQualityIssues((prev) => prev.filter((item) => item.id !== fix.issueId))
    setQualityActionNotice({
      type: 'undone',
      issueId: fix.issueId,
      lineNumber: fix.lineNumber,
      excerpt: fix.excerpt,
      sourceLabel: issue?.sourceId === 'editor' ? undefined : issue?.sourceLabel,
      locationLabel: issue?.locationLabel,
    })
  }, [appMode, appliedQualityIssues, comparisonState, text])

  const handleClear = useCallback(() => {
    setText('')
    setIgnoredQualityIssueIds(new Set())
    setAppliedQualityFixes([])
    setAppliedQualityIssues([])
    setQualityActionNotice(null)
    try {
      localStorage.removeItem(STORAGE_KEY_TEXT)
    } catch {
      // 静默忽略
    }
  }, [])

  const handleOpenQualityPanel = useCallback(() => {
    setActiveQualityCategory('all')
    setShowQualityPanel(true)
  }, [])

  const handleImport = useCallback(async (file: File) => {
    // 编辑器非空时，确认覆盖
    if (text.trim() && !confirm('导入文件将覆盖当前内容，是否继续？')) return

    setImporting(true)
    try {
      const { importFile } = await import('./utils/fileImporter')
      // 成功后清 flag
      try { sessionStorage.removeItem('chunk-reload-import') } catch {
        // sessionStorage 不可用时忽略，导入流程不依赖该清理动作
      }
      const result = await importFile(file)
      setText(result.text)
      setIgnoredQualityIssueIds(new Set())
      setAppliedQualityFixes([])
      setAppliedQualityIssues([])
      setQualityActionNotice(null)
    } catch (err) {
      if (reloadOnceOnChunkError(err, 'chunk-reload-import')) return
      alert(
        isChunkLoadError(err)
          ? '导入模块加载失败，可能是网页版本已更新。请强制刷新页面（Ctrl+F5 / Cmd+Shift+R）后重试。'
          : err instanceof Error ? err.message : '文件导入失败'
      )
    } finally {
      setImporting(false)
    }
  }, [text])

  const handleCompareFileSelect = useCallback(async (side: CompareSide, file: File) => {
    comparisonDispatch({ type: 'loading', side })
    try {
      const document = await parseCompareFile(file)
      comparisonDispatch({ type: 'loaded', side, document })
    } catch (error) {
      comparisonDispatch({
        type: 'failed',
        side,
        error: error instanceof Error ? error.message : '文件解析失败',
      })
    }
  }, [])

  const handleRecompare = useCallback(() => {
    const next = recomputeComparison(comparisonState)
    comparisonDispatch({ type: 'setResult', result: next.result, error: next.error })
  }, [comparisonState])

  return (
    <div className="app" data-theme={themeMode}>
      <Toolbar
        ast={ast}
        onExport={handleExport}
        onClear={handleClear}
        onImport={handleImport}
        importing={importing}
        exporting={exporting}
        qualityIssueCount={visibleQualityResult.summary.total}
        onQualityCheck={handleOpenQualityPanel}
        inputFormatPreference={inputFormatPreference}
        onInputFormatPreferenceChange={setInputFormatPreference}
        themeMode={themeMode}
        onThemeModeChange={setThemeMode}
        mode={appMode}
        onModeChange={setAppMode}
        comparisonDifferenceCount={comparisonState.result?.summary.differences ?? 0}
        onClearComparison={() => comparisonDispatch({ type: 'clear' })}
        onRecompare={handleRecompare}
      />
      {appMode === 'format' ? (
        <div className="app-main">
          <div className="app-editor">
            <Editor
              value={text}
              onChange={handleEditorChange}
              onFileImport={handleImport}
              importing={importing}
            />
          </div>
          <div className="app-preview">
            <Preview ast={ast} />
          </div>
        </div>
      ) : (
        <div className="app-main app-main--compare">
          <CompareWorkspace
            state={comparisonState}
            dispatch={comparisonDispatch}
            onFileSelect={handleCompareFileSelect}
          />
        </div>
      )}
      {showQualityPanel && (
        <QualityPanel
          result={visibleQualityResult}
          activeCategory={activeQualityCategory}
          onCategoryChange={setActiveQualityCategory}
          sourceTarget={appMode === 'compare' ? comparisonQualityTarget : undefined}
          onSourceTargetChange={appMode === 'compare' ? setComparisonQualityTarget : undefined}
          showSafeFixes={appMode === 'format'}
          appliedFixes={activeAppliedQualityFixes}
          actionNotice={qualityActionNotice}
          onClose={() => setShowQualityPanel(false)}
          onApplySafeFixes={handleApplySafeFixes}
          onApplyIssue={handleApplyQualityIssue}
          onIgnoreIssue={handleIgnoreQualityIssue}
          onUndoFix={handleUndoQualityFix}
        />
      )}
    </div>
  )
}

export default App
