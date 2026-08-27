import { describe, expect, it } from 'vitest'
import { NodeType, type CodeBlockNode, type MarkdownHeadingNode, type MarkdownListNode, type MarkdownTableNode } from '../../types/ast'
import {
  renderCodeBlock,
  renderInlineRuns,
  renderMarkdownHeading,
  renderMarkdownList,
  renderMarkdownTable,
} from './previewRenderers'

describe('markdown preview renderers', () => {
  it('renders inline markdown classes', () => {
    const elements = renderInlineRuns([
      { text: '重点', bold: true },
      { text: '代码', code: true },
      { text: '链接', link: 'https://example.com' },
    ], '')

    expect(JSON.stringify(elements)).toContain('a4-md-bold')
    expect(JSON.stringify(elements)).toContain('a4-md-code')
    expect(JSON.stringify(elements)).toContain('https://example.com')
  })

  it('renders task list symbols', () => {
    const node: MarkdownListNode = {
      type: NodeType.MARKDOWN_LIST,
      content: '已完成\n未完成',
      lineNumber: 1,
      ordered: false,
      items: [
        { content: '已完成', richContent: [{ text: '已完成' }], checked: true, level: 0 },
        { content: '未完成', richContent: [{ text: '未完成' }], checked: false, level: 0 },
      ],
    }

    const rendered = renderMarkdownList(node)
    expect(JSON.stringify(rendered)).toContain('☑')
    expect(JSON.stringify(rendered)).toContain('☐')
  })

  it('renders markdown heading bold class from user setting', () => {
    const node: MarkdownHeadingNode = {
      type: NodeType.MARKDOWN_HEADING,
      content: '普通二级标题',
      richContent: [{ text: '普通二级标题' }],
      lineNumber: 1,
      markdownLevel: 2,
    }

    expect(JSON.stringify(renderMarkdownHeading(node, false, false, true))).not.toContain('a4-md-heading--bold')
    expect(JSON.stringify(renderMarkdownHeading(node, false, true, true))).toContain('a4-md-heading--bold')
  })

  it('renders table alignment and code block content', () => {
    const tableNode: MarkdownTableNode = {
      type: NodeType.MARKDOWN_TABLE,
      content: '项目\t状态\nA\t完成',
      lineNumber: 1,
      alignments: ['left', 'right'],
      header: [
        { content: '项目', richContent: [{ text: '项目' }] },
        { content: '状态', richContent: [{ text: '状态' }] },
      ],
      rows: [[
        { content: 'A', richContent: [{ text: 'A' }] },
        { content: '完成', richContent: [{ text: '完成' }] },
      ]],
    }
    const codeNode: CodeBlockNode = {
      type: NodeType.CODE_BLOCK,
      content: 'const a = 1',
      lineNumber: 2,
      language: 'ts',
      code: 'const a = 1',
    }

    expect(JSON.stringify(renderMarkdownTable(tableNode))).toContain('"textAlign":"right"')
    expect(JSON.stringify(renderCodeBlock(codeNode))).toContain('const a = 1')
  })
})
