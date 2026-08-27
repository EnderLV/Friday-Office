import type {
  QualityAppliedFix,
  QualityCheckResult,
  QualityIssue,
  QualityIssueCategory,
} from '../../utils/qualityCheck'
import './QualityPanel.css'

export type QualityActionNotice = {
  type: 'applied' | 'ignored' | 'undone'
  issueId: string
  lineNumber: number
  excerpt: string
  sourceLabel?: string
  locationLabel?: string
}

export type QualitySourceTarget = 'left' | 'right' | 'both'

interface QualityPanelProps {
  result: QualityCheckResult
  activeCategory?: QualityCategoryFilter
  onCategoryChange?: (category: QualityCategoryFilter) => void
  sourceTarget?: QualitySourceTarget
  onSourceTargetChange?: (target: QualitySourceTarget) => void
  showSafeFixes?: boolean
  appliedFixes: QualityAppliedFix[]
  actionNotice: QualityActionNotice | null
  onClose: () => void
  onApplySafeFixes: () => void
  onApplyIssue: (issue: QualityIssue) => void
  onIgnoreIssue: (issue: QualityIssue) => void
  onUndoFix: (fix: QualityAppliedFix) => void
}

const CATEGORY_LABELS: Record<QualityIssue['category'], string> = {
  sensitive: '敏感词',
  typo: '易错词',
  idiom: '成语',
  collocation: '固定搭配',
  suspectedTypo: '疑似错别字',
  punctuation: '标点',
  uncommon: '不常用字',
  repetition: '重复',
  spacing: '空白',
}

export type QualityCategoryFilter = 'all' | QualityIssueCategory

const CATEGORY_FILTERS: readonly QualityCategoryFilter[] = [
  'all',
  'typo',
  'idiom',
  'collocation',
  'suspectedTypo',
  'punctuation',
  'uncommon',
  'repetition',
  'sensitive',
  'spacing',
]

const SEVERITY_LABELS: Record<QualityIssue['severity'], string> = {
  high: '高',
  medium: '中',
  low: '低',
}

function issueTitle(issue: QualityIssue): string {
  return `${CATEGORY_LABELS[issue.category]} · ${SEVERITY_LABELS[issue.severity]}风险`
}

function classNames(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ')
}

const NOTICE_LABELS: Record<QualityActionNotice['type'], string> = {
  applied: '已应用',
  ignored: '已忽视',
  undone: '已撤回',
}

const SOURCE_TARGET_LABELS: Record<QualitySourceTarget, string> = {
  left: '原文件',
  right: '对比文件',
  both: '两侧',
}

function renderIssueContext(issue: QualityIssue) {
  const context = issue.context ?? {
    before: '',
    problem: issue.excerpt,
    after: '',
    hasBeforeEllipsis: false,
    hasAfterEllipsis: false,
  }

  return (
    <div className="quality-context" aria-label={`第 ${issue.lineNumber} 行上下文`}>
      {context.hasBeforeEllipsis && <span className="quality-context-ellipsis">...</span>}
      <span>{context.before}</span>
      <mark className="quality-context-problem">{context.problem}</mark>
      <span>{context.after}</span>
      {context.hasAfterEllipsis && <span className="quality-context-ellipsis">...</span>}
    </div>
  )
}

export function QualityPanel({
  result,
  activeCategory = 'all',
  onCategoryChange,
  sourceTarget,
  onSourceTargetChange,
  showSafeFixes = true,
  appliedFixes,
  actionNotice,
  onClose,
  onApplySafeFixes,
  onApplyIssue,
  onIgnoreIssue,
  onUndoFix,
}: QualityPanelProps) {
  const { summary } = result
  const issues = activeCategory === 'all'
    ? result.issues
    : result.issues.filter((issue) => issue.category === activeCategory)
  const appliedFixByIssueId = new Map(appliedFixes.map((fix) => [fix.issueId, fix]))
  const categoryCounts = new Map<QualityIssueCategory, number>()
  for (const issue of result.issues) {
    categoryCounts.set(issue.category, (categoryCounts.get(issue.category) ?? 0) + 1)
  }

  return (
    <div className="quality-overlay" onClick={onClose}>
      <section className="quality-panel" onClick={(event) => event.stopPropagation()}>
        <header className="quality-header">
          <div>
            <h2 className="quality-title">规范检查</h2>
            <div className="quality-summary">
              <span>共 {summary.total} 项</span>
              <span>高 {summary.high}</span>
              <span>中 {summary.medium}</span>
              <span>低 {summary.low}</span>
            </div>
          </div>
          <button className="quality-close" type="button" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </header>

        {actionNotice && (
          <div className={`quality-action-notice quality-action-notice--${actionNotice.type}`}>
            {NOTICE_LABELS[actionNotice.type]}：
            {actionNotice.sourceLabel
              ? `${actionNotice.sourceLabel} · ${actionNotice.locationLabel ?? `第 ${actionNotice.lineNumber} 行`}`
              : `第 ${actionNotice.lineNumber} 行`}
            「{actionNotice.excerpt}」
          </div>
        )}

        {sourceTarget && (
          <div className="quality-source-target-row">
            <span className="quality-source-target-label">检查范围</span>
            <div className="quality-source-targets" aria-label="规范检查范围">
              {(Object.keys(SOURCE_TARGET_LABELS) as QualitySourceTarget[]).map((target) => (
                <button
                  key={target}
                  className={classNames(
                    'quality-source-target-btn',
                    sourceTarget === target && 'quality-source-target-btn--active',
                  )}
                  type="button"
                  onClick={() => onSourceTargetChange?.(target)}
                  aria-pressed={sourceTarget === target}
                >
                  {SOURCE_TARGET_LABELS[target]}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="quality-filters" aria-label="风险类别筛选">
          {CATEGORY_FILTERS.map((category) => {
            const count = category === 'all' ? summary.total : (categoryCounts.get(category) ?? 0)
            const label = category === 'all' ? '全部' : CATEGORY_LABELS[category]
            return (
              <button
                key={category}
                className={classNames(
                  'quality-filter-btn',
                  activeCategory === category && 'quality-filter-btn--active',
                )}
                type="button"
                onClick={() => onCategoryChange?.(category)}
                disabled={count === 0}
                aria-pressed={activeCategory === category}
              >
                <span>{label}</span>
                <span className="quality-filter-count">{count}</span>
              </button>
            )
          })}
        </div>

        {showSafeFixes && (
          <div className="quality-actions">
            <button
              className="quality-fix-btn"
              type="button"
              onClick={onApplySafeFixes}
              disabled={summary.safeFixable === 0}
            >
              一键修复安全项
            </button>
            <span className="quality-actions-note">
              可修复 {summary.safeFixable} 项
            </span>
          </div>
        )}

        <div className="quality-list">
          {issues.length === 0 ? (
            <div className="quality-empty">未发现明显问题</div>
          ) : issues.map((issue) => {
            const appliedFix = appliedFixByIssueId.get(issue.id)
            return (
              <article
                key={issue.id}
                className={classNames(
                  'quality-item',
                  `quality-item--${issue.severity}`,
                  actionNotice?.issueId === issue.id && 'quality-item--focused',
                  appliedFix && 'quality-item--applied',
                )}
              >
                <div className="quality-item-main">
                  <div className="quality-item-head">
                    <span className="quality-item-title">{issueTitle(issue)}</span>
                    <span className="quality-item-line">
                      {issue.sourceId === 'editor' ? `第 ${issue.lineNumber} 行` : `${issue.sourceLabel} · ${issue.locationLabel ?? `第 ${issue.lineNumber} 行`}`}
                    </span>
                  </div>
                  {renderIssueContext(issue)}
                  <div className="quality-item-body">
                    <span className="quality-message">{issue.message}</span>
                    <span className="quality-suggestion">建议：{issue.suggestion}</span>
                    {appliedFix && (
                      <span className="quality-status-inline">已应用，可点右侧撤回</span>
                    )}
                  </div>
                </div>
                <div className="quality-item-actions quality-item-actions--stacked" aria-label={`第 ${issue.lineNumber} 行风险操作`}>
                  <button
                    className={classNames(
                      'quality-action-btn',
                      'quality-action-btn--apply',
                      appliedFix && 'quality-action-btn--disabled',
                    )}
                    type="button"
                    onClick={() => onApplyIssue(issue)}
                    disabled={!!appliedFix}
                    aria-label={`应用第 ${issue.lineNumber} 行问题`}
                  >
                    应用
                  </button>
                  <button
                    className="quality-action-btn"
                    type="button"
                    onClick={() => onIgnoreIssue(issue)}
                    aria-label={`忽视第 ${issue.lineNumber} 行问题`}
                  >
                    忽视
                  </button>
                  <button
                    className={classNames(
                      'quality-action-btn',
                      appliedFix && 'quality-action-btn--undo',
                    )}
                    type="button"
                    disabled={!appliedFix}
                    onClick={() => appliedFix && onUndoFix(appliedFix)}
                    aria-label={`撤回第 ${issue.lineNumber} 行问题`}
                  >
                    撤回
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      </section>
    </div>
  )
}
