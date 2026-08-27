import { describe, expect, it } from 'vitest'
import {
  inlineRunsToText,
  parseInlineMarkdown,
  stripMarkdownBlockSyntax,
} from '../markdownRichText'

describe('parseInlineMarkdown', () => {
  it('parses stable inline markdown styles', () => {
    expect(parseInlineMarkdown('这是**加粗**、*斜体*、~~删除~~、<u>下划线</u>、`code`。')).toEqual([
      { text: '这是' },
      { text: '加粗', bold: true },
      { text: '、' },
      { text: '斜体', italics: true },
      { text: '、' },
      { text: '删除', strike: true },
      { text: '、' },
      { text: '下划线', underline: true },
      { text: '、' },
      { text: 'code', code: true },
      { text: '。' },
    ])
  })

  it('parses links and drops markdown title display', () => {
    expect(parseInlineMarkdown('[预约](https://example.com "需提前预约")')).toEqual([
      { text: '预约', link: 'https://example.com' },
    ])
  })

  it('keeps malformed markdown as text', () => {
    expect(inlineRunsToText(parseInlineMarkdown('**未闭合'))).toBe('**未闭合')
  })

  it('combines nested inline styles', () => {
    expect(parseInlineMarkdown('**重点*斜体***')).toEqual([
      { text: '重点', bold: true },
      { text: '斜体', bold: true, italics: true },
    ])
  })
})

describe('stripMarkdownBlockSyntax', () => {
  it('keeps markdown text readable for public-document parsing', () => {
    expect(stripMarkdownBlockSyntax('# 标题\n- [x] 已完成\n[^1]: 脚注')).toBe(
      '标题\n已完成\n[1] 脚注',
    )
  })
})
