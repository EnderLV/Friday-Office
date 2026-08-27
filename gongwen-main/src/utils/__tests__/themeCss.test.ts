import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

function readSource(path: string): string {
  return readFileSync(new URL(path, import.meta.url), 'utf8')
}

function getRuleBody(css: string, selector: string): string {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = css.match(new RegExp(`${escapedSelector}\\s*\\{([^}]+)\\}`))
  return match?.[1] ?? ''
}

describe('theme CSS', () => {
  it('uses a dark A4 page surface and page text variables in dark mode', () => {
    const appCss = readSource('../../App.css')
    const a4Css = readSource('../../components/Preview/A4Page.css')
    const darkThemeRule = getRuleBody(appCss, ".app[data-theme='dark']")

    expect(darkThemeRule).toMatch(/--page-bg:\s*#[0-9a-f]{6}/i)
    expect(darkThemeRule).not.toMatch(/--page-bg:\s*#(?:fff|ffffff)\b/i)
    expect(darkThemeRule).toMatch(/--page-text:\s*#[0-9a-f]{6}/i)
    expect(darkThemeRule).toMatch(/--page-rule-color:\s*#[0-9a-f]{6}/i)
    expect(a4Css).toContain('color: var(--page-text')
    expect(a4Css).toContain('var(--page-rule-color')
  })

  it('adds dark-mode-only contrast treatment for AI shortcut icons', () => {
    const toolbarCss = readSource('../../components/Toolbar/Toolbar.css')

    expect(toolbarCss).toContain(".app[data-theme='dark'] .toolbar-ai-link")
    expect(toolbarCss).toContain(".app[data-theme='dark'] .toolbar-ai-icon")
    expect(toolbarCss).toMatch(/\.app\[data-theme='dark'\]\s+\.toolbar-ai-link\s*\{[^}]*background:/s)
    expect(toolbarCss).toMatch(/\.app\[data-theme='dark'\]\s+\.toolbar-ai-icon\s*\{[^}]*filter:/s)
  })
})
