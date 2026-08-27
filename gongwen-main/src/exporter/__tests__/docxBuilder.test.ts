import { describe, expect, it } from 'vitest'
import { AlignmentType, HeadingLevel, Packer } from 'docx'
import JSZip from 'jszip'
import { NodeType, type GongwenAST } from '../../types/ast'
import { DEFAULT_CONFIG } from '../../types/documentConfig'
import { parseGongwenMarkdown } from '../../parser'
import { buildDocument, getPageNumberParagraphOptions, getWordHeadingMeta } from '../docxBuilder'

async function getDocumentXml(ast: GongwenAST): Promise<string> {
  const buffer = await Packer.toBuffer(buildDocument(ast, DEFAULT_CONFIG))
  const zip = await JSZip.loadAsync(buffer)
  const xml = await zip.file('word/document.xml')?.async('string')
  expect(xml).toBeDefined()
  return xml ?? ''
}

describe('getPageNumberParagraphOptions', () => {
  it('国标样式使用单右双左', () => {
    const options = getPageNumberParagraphOptions('mirrored', 280)

    expect(options).toEqual({
      evenAndOddHeaderAndFooters: true,
      defaultOptions: {
        alignment: AlignmentType.RIGHT,
        indent: { right: 280 },
      },
      evenOptions: {
        alignment: AlignmentType.LEFT,
        indent: { left: 280 },
      },
    })
  })

  it('全居中样式关闭奇偶页差异', () => {
    const options = getPageNumberParagraphOptions('center', 280)

    expect(options).toEqual({
      evenAndOddHeaderAndFooters: false,
      defaultOptions: {
        alignment: AlignmentType.CENTER,
        indent: {},
      },
    })
  })
})

describe('getWordHeadingMeta', () => {
  it('一级到四级标题映射到 Word 标题层级', () => {
    expect(getWordHeadingMeta(NodeType.HEADING_1)).toEqual({
      heading: HeadingLevel.HEADING_1,
      outlineLevel: 0,
    })
    expect(getWordHeadingMeta(NodeType.HEADING_2)).toEqual({
      heading: HeadingLevel.HEADING_2,
      outlineLevel: 1,
    })
    expect(getWordHeadingMeta(NodeType.HEADING_3)).toEqual({
      heading: HeadingLevel.HEADING_3,
      outlineLevel: 2,
    })
    expect(getWordHeadingMeta(NodeType.HEADING_4)).toEqual({
      heading: HeadingLevel.HEADING_4,
      outlineLevel: 3,
    })
    expect(getWordHeadingMeta(NodeType.PARAGRAPH)).toBeUndefined()
  })

  it('导出的标题段落带有 Word 标题样式', async () => {
    const ast: GongwenAST = {
      title: null,
      body: [
        { type: NodeType.HEADING_1, content: '一、总体要求。后续内容', lineNumber: 1 },
        { type: NodeType.HEADING_2, content: '（一）工作目标。后续内容', lineNumber: 2 },
        { type: NodeType.HEADING_4, content: '（1）执行要求。后续内容', lineNumber: 3 },
        { type: NodeType.PARAGRAPH, content: '这是正文。', lineNumber: 4 },
      ],
    }

    const buffer = await Packer.toBuffer(buildDocument(ast, DEFAULT_CONFIG))
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')?.async('string')

    expect(xml).toBeDefined()
    expect(xml).toContain('w:pStyle w:val="Heading1"')
    expect(xml).toContain('w:pStyle w:val="Heading2"')
    expect(xml).toContain('w:pStyle w:val="Heading4"')
    expect(xml).toContain('w:outlineLvl w:val="0"')
    expect(xml).toContain('w:outlineLvl w:val="1"')
    expect(xml).toContain('w:i w:val="false"')
  })

  it('版记导出包含首末粗线、中间细线和左右空字缩进', async () => {
    const ast: GongwenAST = {
      title: null,
      body: [],
    }
    const config = {
      ...DEFAULT_CONFIG,
      specialOptions: {
        ...DEFAULT_CONFIG.specialOptions,
        showPageNumber: false,
      },
      footerNote: {
        enabled: true,
        cc: '甲单位',
        printer: '办公室',
        printDate: '2026年5月1日',
      },
    }

    const buffer = await Packer.toBuffer(buildDocument(ast, config))
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')?.async('string')

    expect(xml).toBeDefined()
    expect(xml).toContain('<w:top w:val="single" w:color="000000" w:sz="8"/>')
    expect(xml).toContain('<w:bottom w:val="single" w:color="000000" w:sz="8"/>')
    expect(xml).toContain('<w:insideH w:val="single" w:color="000000" w:sz="6"/>')
    expect(xml).toContain('抄送：甲单位。')
    expect(xml).toMatch(/<w:ind[^>]*w:left="1280"[^>]*w:right="320"[^>]*w:hanging="960"/)
  })
})

describe('markdown docx export', () => {
  it('exports markdown inline styles to docx runs', async () => {
    const ast = parseGongwenMarkdown('标题\n\n这是**加粗**、*斜体*、~~删除~~、<u>下划线</u>、`code`。')
    const xml = await getDocumentXml(ast)

    expect(xml).toContain('<w:b')
    expect(xml).toContain('<w:i')
    expect(xml).toContain('<w:strike')
    expect(xml).toContain('<w:u')
    expect(xml).toContain('Consolas')
  })

  it('exports markdown table and link relationships', async () => {
    const ast = parseGongwenMarkdown([
      '标题',
      '',
      '[官网](https://example.com)',
      '',
      '| 项目 | 状态 |',
      '| --- | ---: |',
      '| A | 完成 |',
    ].join('\n'))
    const buffer = await Packer.toBuffer(buildDocument(ast, DEFAULT_CONFIG))
    const zip = await JSZip.loadAsync(buffer)
    const xml = await zip.file('word/document.xml')?.async('string')
    const rels = await zip.file('word/_rels/document.xml.rels')?.async('string')

    expect(xml).toBeDefined()
    expect(rels).toBeDefined()
    expect(xml).toContain('<w:tbl>')
    expect(xml).toContain('w:jc w:val="right"')
    expect(rels).toContain('https://example.com')
  })

  it('exports markdown heading bold based on configured heading options', async () => {
    const ast = parseGongwenMarkdown([
      '一、正文',
      '## 普通二级标题',
      '### 普通三级标题',
    ].join('\n'))
    const markdownOnlyAst = {
      ...ast,
      body: ast.body.filter((node) => node.type !== NodeType.HEADING_1),
    }
    const disabledBuffer = await Packer.toBuffer(buildDocument(markdownOnlyAst, {
      ...DEFAULT_CONFIG,
      specialOptions: {
        ...DEFAULT_CONFIG.specialOptions,
        boldHeading2: false,
        boldHeading3: false,
      },
    }))
    const disabledZip = await JSZip.loadAsync(disabledBuffer)
    const disabledXml = await disabledZip.file('word/document.xml')?.async('string')
    const enabledBuffer = await Packer.toBuffer(buildDocument(markdownOnlyAst, {
      ...DEFAULT_CONFIG,
      specialOptions: {
        ...DEFAULT_CONFIG.specialOptions,
        boldHeading2: true,
        boldHeading3: true,
      },
    }))
    const enabledZip = await JSZip.loadAsync(enabledBuffer)
    const enabledXml = await enabledZip.file('word/document.xml')?.async('string')

    expect(disabledXml).not.toContain('<w:b/>')
    expect(enabledXml).toContain('<w:b/>')
  })
})
