import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Toolbar } from './Toolbar'

const baseProps = {
  ast: { title: null, body: [] },
  onExport: () => undefined,
  onClear: () => undefined,
  onImport: () => undefined,
  qualityIssueCount: 3,
  onQualityCheck: () => undefined,
  inputFormatPreference: 'auto' as const,
  onInputFormatPreferenceChange: () => undefined,
  themeMode: 'light' as const,
  onThemeModeChange: () => undefined,
  onModeChange: () => undefined,
  comparisonDifferenceCount: 7,
  onClearComparison: () => undefined,
  onRecompare: () => undefined,
}

function renderToolbar(mode: 'format' | 'compare'): string {
  return renderToStaticMarkup(<Toolbar {...baseProps} mode={mode} />)
}

describe('contextual toolbar', () => {
  it('renders the wide brand logo and animated mode capsule hooks', () => {
    const html = renderToolbar('format')

    expect(html).toContain('toolbar-brand-logo')
    expect(html).toContain('Friday 公文排版 内容比对')
    expect(html).toContain('app-mode-switch-glow')
    expect(html).toContain('app-mode-switch-icon--format')
    expect(html).toContain('app-mode-switch-icon--compare')
    expect(html).not.toContain('toolbar-title')
  })

  it('shows only formatting actions in format mode', () => {
    const html = renderToolbar('format')

    expect(html).toContain('排版')
    expect(html).toContain('比对')
    expect(html).toContain('规范检查')
    expect(html).toContain('识别')
    expect(html).toContain('导入')
    expect(html).toContain('设置')
    expect(html).toContain('导出 Word')
    expect(html).not.toContain('重新比对')
  })

  it('keeps quality check and shows only comparison actions in compare mode', () => {
    const html = renderToolbar('compare')

    expect(html).toContain('规范检查')
    expect(html).toContain('已发现 7 处差异')
    expect(html).toContain('重新比对')
    expect(html).not.toContain('导出 Word')
    expect(html).not.toContain('设置')
    expect(html).not.toContain('自动识别')
  })
})
