import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

describe('editor placeholder copy', () => {
  const editorPath = new URL('../../components/Editor/Editor.tsx', import.meta.url)

  it('shows a default official-document sample and markdown hints when empty', () => {
    const source = readFileSync(editorPath, 'utf8')

    expect(source).toContain('关于XXX的通知')
    expect(source).toContain('一、总体要求')
    expect(source).toContain('为深入贯彻落实......')
    expect(source).toContain('(一)指导思想')
    expect(source).toContain('1.加强组织领导')
    expect(source).toContain('(1)制定实施方案')
    expect(source).toContain('Markdown 常用格式提示')
    expect(source).toContain('**XXX** 代表加粗 XXX')
    expect(source).toContain('*XXX* 代表斜体 XXX')
    expect(source).toContain('~~XXX~~ 代表删除线 XXX')
    expect(source).toContain('- XXX 代表无序列表')
    expect(source).toContain('1. XXX 代表有序列表')
    expect(source).toContain('[文字](链接) 代表超链接')
    expect(source).toContain('`代码` 代表行内代码')
    expect(source).toContain('| 表头 | 表头 | 代表表格')
  })
})
