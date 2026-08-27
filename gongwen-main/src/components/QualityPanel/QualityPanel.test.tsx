import { describe, expect, it, vi } from 'vitest'
import { analyzeDocumentQuality } from '../../utils/qualityCheck'
import { QualityPanel } from './QualityPanel'

type ReactLikeNode = {
  type?: unknown
  props?: Record<string, unknown>
} | string | number | boolean | null | undefined

function collectButtons(node: ReactLikeNode, result: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (!node || typeof node !== 'object') return result
  if (node.type === 'button' && node.props) {
    result.push(node.props)
  }
  const children = node.props?.children
  if (Array.isArray(children)) {
    children.forEach((child) => collectButtons(child as ReactLikeNode, result))
  } else {
    collectButtons(children as ReactLikeNode, result)
  }
  return result
}

function textFromChildren(children: unknown): string {
  if (Array.isArray(children)) return children.map(textFromChildren).join('')
  return typeof children === 'string' || typeof children === 'number' ? String(children) : ''
}

describe('QualityPanel', () => {
  it('renders category filters with counts and only shows the selected category', () => {
    const rendered = QualityPanel({
      result: analyzeDocumentQuality('请再接再励并按装设备,内部资料。'),
      activeCategory: 'idiom',
      onCategoryChange: () => undefined,
      appliedFixes: [],
      actionNotice: null,
      onClose: () => undefined,
      onApplySafeFixes: () => undefined,
      onApplyIssue: () => undefined,
      onIgnoreIssue: () => undefined,
      onUndoFix: () => undefined,
    })
    const json = JSON.stringify(rendered)

    expect(json).toContain('quality-filters')
    expect(json).toContain('全部')
    expect(json).toContain('成语')
    expect(json).toContain('固定搭配')
    expect(json).toContain('疑似错别字')
    expect(json).toContain('再接再励')
    expect(json.match(/"type":"article"/g)).toHaveLength(1)
    expect(json).not.toContain('建议：","安装')
    expect(json).not.toContain('建议：","确认是否适合对外流转')
  })

  it('renders issue summaries and the safe-fix action', () => {
    const rendered = QualityPanel({
      result: analyzeDocumentQuality('内部资料,做为牵头单位。'),
      appliedFixes: [],
      actionNotice: null,
      onClose: () => undefined,
      onApplySafeFixes: () => undefined,
      onApplyIssue: () => undefined,
      onIgnoreIssue: () => undefined,
      onUndoFix: () => undefined,
    })
    const json = JSON.stringify(rendered)

    expect(json).toContain('规范检查')
    expect(json).toContain('内部资料')
    expect(json).toContain('作为')
    expect(json).toContain('一键修复安全项')
    expect(json).toContain('应用')
    expect(json).toContain('忽视')
    expect(json).toContain('撤回')
  })

  it('renders context with the problem highlighted and stacks issue actions on the right', () => {
    const rendered = QualityPanel({
      result: analyzeDocumentQuality('前置说明节约小时的波动,又可能把普通事项继续带偏。'),
      appliedFixes: [],
      actionNotice: null,
      onClose: () => undefined,
      onApplySafeFixes: () => undefined,
      onApplyIssue: () => undefined,
      onIgnoreIssue: () => undefined,
      onUndoFix: () => undefined,
    })
    const json = JSON.stringify(rendered)

    expect(json).toContain('quality-item-main')
    expect(json).toContain('quality-item-actions quality-item-actions--stacked')
    expect(json).toContain('quality-context')
    expect(json).toContain('quality-context-problem')
    expect(json).toContain('置说明节约小时的波动')
    expect(json).toContain('又可能把普通事项继续')
  })

  it('highlights the last clicked action without showing bottom undo records', () => {
    const result = analyzeDocumentQuality('做为牵头单位。')
    const issue = result.issues[0]
    const rendered = QualityPanel({
      result,
      appliedFixes: [{
        id: 'fix-1',
        issueId: issue.id,
        lineNumber: issue.lineNumber,
        excerpt: issue.excerpt,
        originalText: issue.excerpt,
        replacement: issue.replacement,
        startOffset: issue.startOffset,
      }],
      actionNotice: {
        type: 'applied',
        issueId: issue.id,
        lineNumber: issue.lineNumber,
        excerpt: issue.excerpt,
      },
      onClose: () => undefined,
      onApplySafeFixes: () => undefined,
      onApplyIssue: () => undefined,
      onIgnoreIssue: () => undefined,
      onUndoFix: () => undefined,
    })
    const json = JSON.stringify(rendered)

    expect(json).toContain('已应用')
    expect(json).toContain('第 1 行')
    expect(json).not.toContain('已处理记录')
    expect(json).not.toContain('quality-applied')
    expect(json).toContain('撤回')
  })

  it('disables apply and enables inline undo when an issue has been applied', () => {
    const result = analyzeDocumentQuality('做为牵头单位。')
    const issue = result.issues[0]
    const undoFix = vi.fn()
    const rendered = QualityPanel({
      result,
      appliedFixes: [{
        id: 'fix-1',
        issueId: issue.id,
        lineNumber: issue.lineNumber,
        excerpt: issue.excerpt,
        originalText: issue.excerpt,
        replacement: issue.replacement,
        startOffset: issue.startOffset,
      }],
      actionNotice: null,
      onClose: () => undefined,
      onApplySafeFixes: () => undefined,
      onApplyIssue: () => undefined,
      onIgnoreIssue: () => undefined,
      onUndoFix: undoFix,
    })
    const buttons = collectButtons(rendered)
    const apply = buttons.find((button) => textFromChildren(button.children) === '应用')
    const inlineUndo = buttons.find((button) => button['aria-label'] === '撤回第 1 行问题')

    expect(apply?.disabled).toBe(true)
    expect(String(apply?.className)).toContain('quality-action-btn--disabled')
    expect(inlineUndo?.disabled).toBe(false)
    expect(String(inlineUndo?.className)).toContain('quality-action-btn--undo')
    expect(typeof inlineUndo?.onClick).toBe('function')

    const onClick = inlineUndo?.onClick
    if (typeof onClick === 'function') onClick()
    expect(undoFix).toHaveBeenCalledOnce()
  })

  it('renders comparison source targets and can hide bulk fixes', () => {
    const rendered = QualityPanel({
      result: analyzeDocumentQuality('请登陆系统。'),
      appliedFixes: [],
      actionNotice: null,
      sourceTarget: 'both',
      onSourceTargetChange: () => undefined,
      showSafeFixes: false,
      onClose: () => undefined,
      onApplySafeFixes: () => undefined,
      onApplyIssue: () => undefined,
      onIgnoreIssue: () => undefined,
      onUndoFix: () => undefined,
    })
    const json = JSON.stringify(rendered)

    expect(json).toContain('检查范围')
    expect(json).toContain('原文件')
    expect(json).toContain('对比文件')
    expect(json).toContain('两侧')
    expect(json).not.toContain('一键修复安全项')
  })
})
