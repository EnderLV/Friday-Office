import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

describe('settings remarks contact', () => {
  const settingsModalPath = new URL('../../components/SettingsModal/SettingsModal.tsx', import.meta.url)
  const toolbarPath = new URL('../../components/Toolbar/Toolbar.tsx', import.meta.url)
  const viteConfigPath = new URL('../../../vite.config.ts', import.meta.url)
  const singleHtmlScriptPath = new URL('../../../scripts/build-single-html.mjs', import.meta.url)

  it('shows the updated about and suggestion copy', () => {
    const source = readFileSync(
      settingsModalPath,
      'utf8',
    )

    expect(source).toContain("contactEmail: 'lvwenbo1996@qq.com'")
    expect(source).toContain("contactLine: '联系人:lvwenbo1996@qq.com 请注明来意或需求。'")
    expect(source).toContain('关于&建议')
    expect(source).toContain('设计初衷')
    expect(source).toContain('打造本工具的初心，是辅助公文写作与排版，减少重复劳动，提高办公效率。')
    expect(source).toContain('把节省下来的时间留给自己，多喝一杯茶，早些下班，让每天都有星期五下午的好心情。Happy Friday~。')
    expect(source).toContain('功能概述')
    expect(source).toContain('本工具支持粘贴或导入文稿，可自动识别 Markdown 语法和常见 AI 文案结构，按公文格式实时预览，并支持导出 Word 文档。')
    expect(source).toContain('规范检查可提示常见错别字、标点符号、空白格式、重复字词、敏感词和疑似错别字等可疑问题，仅作提醒，不自动替用户修改正文。')
    expect(source).toContain('内容比对支持导入两个 Word 或 Excel 文件，快速查看文本、段落、表格内容差异，并在左右两侧用醒目颜色标出不同之处，方便核对修改痕迹。')
    expect(source).toContain('建议邮箱')
    expect(source).toContain('一级标题加粗')
    expect(source).toContain('boldHeading1')
    expect(source).not.toContain('Happty Friday')
    expect(source).not.toContain('317915518@qq.com')
    expect(source).not.toContain('317915518@outlook.com')
    expect(source).not.toContain('Firday')
  })

  it('shows the updated toolbar brand and fallback version', () => {
    const toolbarSource = readFileSync(toolbarPath, 'utf8')
    const viteSource = readFileSync(viteConfigPath, 'utf8')
    const singleHtmlScriptSource = readFileSync(singleHtmlScriptPath, 'utf8')

    expect(toolbarSource).toContain('friday-wide-logo.png')
    expect(toolbarSource).toContain('toolbar-brand-logo')
    expect(toolbarSource).not.toContain('<h1 className="toolbar-title">Friday·公文排版</h1>')
    expect(viteSource).toContain("v2026.8.26@LvWB")
    expect(singleHtmlScriptSource).toContain("v2026.8.26@LvWB")
  })
})
