import { describe, expect, it } from 'vitest'
import { normalizeInputFormat } from '../inputFormatNormalizer'

describe('normalizeInputFormat', () => {
  it('preserves markdown syntax for rich preview and export parsing', () => {
    const input = [
      '# 关于加强作风建设的通知',
      '',
      '## 一、总体要求',
      '- 坚持问题导向。',
      '- 提高工作效率。',
    ].join('\n')

    const result = normalizeInputFormat(input, 'markdown')

    expect(result.detectedFormat).toBe('markdown')
    expect(result.text).toBe([
      '# 关于加强作风建设的通知',
      '',
      '## 一、总体要求',
      '- 坚持问题导向。',
      '- 提高工作效率。',
    ].join('\n'))
  })

  it('auto detects markdown when markdown markers are present', () => {
    const result = normalizeInputFormat('## 关于做好工作的通知\n\n> 各单位：', 'auto')

    expect(result.detectedFormat).toBe('markdown')
    expect(result.text).toContain('## 关于做好工作的通知')
    expect(result.text).toContain('> 各单位：')
  })

  it('preserves markdown links without normalizing URL punctuation', () => {
    const result = normalizeInputFormat('[官网](https://example.com "标题")', 'markdown')

    expect(result.text).toBe('[官网](https://example.com "标题")')
  })

  it('normalizes common AI wrapper text and metadata fields', () => {
    const input = [
      '当然可以，以下是一份公文草稿：',
      '',
      '标题：关于做好近期重点工作的通知',
      '主送机关：各部门',
      '一、总体要求',
      '请结合实际抓好落实。',
      '供参考。',
    ].join('\n')

    const result = normalizeInputFormat(input, 'ai')

    expect(result.detectedFormat).toBe('ai')
    expect(result.text).toBe([
      '关于做好近期重点工作的通知',
      '各部门：',
      '一、总体要求',
      '请结合实际抓好落实。',
    ].join('\n'))
  })

  it('keeps plain text unchanged apart from line-end trimming', () => {
    const input = '关于做好工作的通知\n\n各单位：\n一、总体要求'

    const result = normalizeInputFormat(input, 'auto')

    expect(result.detectedFormat).toBe('plain')
    expect(result.text).toBe(input)
  })
})
