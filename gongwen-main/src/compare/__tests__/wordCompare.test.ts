import { describe, expect, it } from 'vitest'
import { compareWordDocuments, normalizeWordParagraphs } from '../wordCompare'
import type { ParsedWordDocument } from '../compareTypes'

function word(fileName: string, paragraphs: string[]): ParsedWordDocument {
  return { kind: 'word', fileName, paragraphs }
}

describe('Word content comparison', () => {
  it('aligns replacements and insertions and marks changed characters', () => {
    const result = compareWordDocuments(
      word('原稿.docx', ['一、要求', '每月25日前报送。', '联系人：办公室']),
      word('修订稿.docx', ['一、要求', '每月20日前报送。', '新增保密要求。', '联系人：办公室']),
    )

    expect(result.summary).toEqual({ differences: 2, added: 1, removed: 0, changed: 1 })
    expect(result.rows[1].type).toBe('changed')
    expect(result.rows[1].leftSegments).toContainEqual({ text: '5', changed: true })
    expect(result.rows[1].rightSegments).toContainEqual({ text: '0', changed: true })
    expect(result.rows[2].type).toBe('added')
    expect(result.rows[2].leftText).toBeNull()
  })

  it('keeps removed paragraphs aligned with an empty right side', () => {
    const result = compareWordDocuments(
      word('原稿.docx', ['第一段', '需要删除', '第三段']),
      word('修订稿.docx', ['第一段', '第三段']),
    )

    expect(result.summary).toEqual({ differences: 1, added: 0, removed: 1, changed: 0 })
    expect(result.rows[1]).toEqual(expect.objectContaining({
      type: 'removed',
      leftText: '需要删除',
      rightText: null,
    }))
  })

  it('normalizes line endings while preserving intentional empty paragraphs', () => {
    expect(normalizeWordParagraphs('第一段\r\n\r\n第三段\r\n')).toEqual(['第一段', '', '第三段'])
  })
})
