import { NodeType } from '../types/ast'
import type {
  CodeBlockNode,
  GongwenBodyNode,
  InlineRun,
  MarkdownHeadingNode,
  MarkdownListItem,
  MarkdownListNode,
  MarkdownTableAlign,
  MarkdownTableCell,
  MarkdownTableNode,
} from '../types/ast'

type InlineStyle = Omit<InlineRun, 'text'>

const MARKDOWN_HEADING_RE = /^\s{0,3}#{1,6}\s+/
const MARKDOWN_QUOTE_RE = /^\s{0,3}>\s?/
const MARKDOWN_LIST_RE = /^(\s*)(?:[-*+]|\d+[.)]|[•●▪])\s+(?:\[(x|X| )\]\s+)?/
const MARKDOWN_LIST_DETAIL_RE = /^(\s*)([-*+]|\d+[.)]|[•●▪])\s+(?:\[(x|X| )\]\s+)?(.+)$/
const MARKDOWN_FENCE_RE = /^\s*(```|~~~)/
const MARKDOWN_FENCE_DETAIL_RE = /^\s*(```|~~~)\s*([A-Za-z0-9_-]+)?\s*$/
const MARKDOWN_FOOTNOTE_RE = /^\[\^([^\]]+)\]:\s*(.*)$/
const SUMMARY_RE = /^\s*<summary>(.*?)<\/summary>\s*$/i
const DETAILS_TAG_RE = /^\s*<\/?details>\s*$/i
const TABLE_SEPARATOR_RE = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/
const TABLE_ROW_RE = /^\s*\|.+\|\s*$/
const MARKDOWN_BLOCK_PLACEHOLDER_PREFIX = '__GONGWEN_MARKDOWN_BLOCK_'

export interface MarkdownLineMeta {
  sourceLineNumber: number
  richContent: InlineRun[]
  markdownHeadingLevel?: MarkdownHeadingNode['markdownLevel']
}

export interface MarkdownBlockParseResult {
  plainText: string
  lineMetaByPlainLine: Map<number, MarkdownLineMeta>
  blockByPlaceholder: Map<string, GongwenBodyNode>
}

function sameStyle(a: InlineRun, b: InlineRun): boolean {
  return a.bold === b.bold
    && a.italics === b.italics
    && a.strike === b.strike
    && a.underline === b.underline
    && a.code === b.code
    && a.link === b.link
}

function addRun(runs: InlineRun[], text: string, style: InlineStyle = {}): void {
  if (!text) return

  const next: InlineRun = { text, ...style }
  const last = runs[runs.length - 1]
  if (last && sameStyle(last, next)) {
    last.text += text
    return
  }
  runs.push(next)
}

function mergeStyle(runs: InlineRun[], style: InlineStyle): InlineRun[] {
  return runs.map((run) => ({ ...run, ...style }))
}

function findClosingMarker(input: string, fromIndex: number, marker: string): number {
  const markerChar = marker[0]
  let index = fromIndex

  while (index < input.length) {
    const found = input.indexOf(marker, index)
    if (found === -1) return -1

    if (marker.length === 1) {
      const prev = input[found - 1]
      const next = input[found + 1]
      if (prev !== markerChar && next !== markerChar) return found
      index = found + 1
      continue
    }

    let runLength = 0
    while (input[found + runLength] === markerChar) {
      runLength++
    }

    if (runLength > marker.length) {
      return found + runLength - marker.length
    }

    return found
  }

  return -1
}

function parseLink(input: string, start: number): { end: number; runs: InlineRun[] } | null {
  if (input[start] !== '[') return null

  const labelEnd = input.indexOf(']', start + 1)
  if (labelEnd === -1 || input[labelEnd + 1] !== '(') return null

  const urlEnd = input.indexOf(')', labelEnd + 2)
  if (urlEnd === -1) return null

  const label = input.slice(start + 1, labelEnd)
  const target = input.slice(labelEnd + 2, urlEnd).trim()
  const urlMatch = target.match(/^(\S+)(?:\s+"[^"]*")?$/)
  const link = urlMatch?.[1]

  if (!label || !link) return null

  return {
    end: urlEnd + 1,
    runs: mergeStyle(parseInlineMarkdown(label), { link }),
  }
}

export function parseInlineMarkdown(input: string): InlineRun[] {
  const runs: InlineRun[] = []
  let cursor = 0

  while (cursor < input.length) {
    const rest = input.slice(cursor)

    if (rest.startsWith('`')) {
      const end = input.indexOf('`', cursor + 1)
      if (end !== -1) {
        addRun(runs, input.slice(cursor + 1, end), { code: true })
        cursor = end + 1
        continue
      }
    }

    const link = parseLink(input, cursor)
    if (link) {
      runs.push(...link.runs)
      cursor = link.end
      continue
    }

    const marker =
      rest.startsWith('<u>') ? '<u>'
      : rest.startsWith('~~') ? '~~'
      : rest.startsWith('**') ? '**'
      : rest.startsWith('__') ? '__'
      : rest.startsWith('*') ? '*'
      : rest.startsWith('_') ? '_'
      : null

    if (marker) {
      const closing = marker === '<u>'
        ? input.indexOf('</u>', cursor + marker.length)
        : findClosingMarker(input, cursor + marker.length, marker)

      if (closing !== -1) {
        const closeLength = marker === '<u>' ? '</u>'.length : marker.length
        const inner = input.slice(cursor + marker.length, closing)
        const style: InlineStyle =
          marker === '<u>' ? { underline: true }
          : marker === '~~' ? { strike: true }
          : marker === '**' || marker === '__' ? { bold: true }
          : { italics: true }

        runs.push(...mergeStyle(parseInlineMarkdown(inner), style))
        cursor = closing + closeLength
        continue
      }
    }

    const nextSpecial = findNextSpecial(input, cursor + 1)
    addRun(runs, input.slice(cursor, nextSpecial))
    cursor = nextSpecial
  }

  return runs
}

function findNextSpecial(input: string, fromIndex: number): number {
  const candidates = ['`', '[', '<u>', '~~', '**', '__', '*', '_']
    .map((marker) => input.indexOf(marker, fromIndex))
    .filter((index) => index !== -1)

  return candidates.length > 0 ? Math.min(...candidates) : input.length
}

export function inlineRunsToText(runs: readonly InlineRun[]): string {
  return runs.map((run) => run.text).join('')
}

export function stripMarkdownBlockSyntax(text: string): string {
  const parsed = parseMarkdownBlocks(text)
  let plainText = parsed.plainText

  for (const [placeholder, node] of parsed.blockByPlaceholder) {
    plainText = plainText.split(placeholder).join(node.content)
  }

  return plainText
}

function parseMarkdownHeading(line: string): { level: MarkdownHeadingNode['markdownLevel']; text: string } | null {
  const match = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/)
  if (!match) return null

  return {
    level: match[1].length as MarkdownHeadingNode['markdownLevel'],
    text: match[2].trim(),
  }
}

function normalizeListIndent(rawIndent: string): number {
  return Math.floor(rawIndent.replace(/\t/g, '    ').length / 2)
}

function parseListItem(line: string): MarkdownListItem | null {
  const match = line.match(MARKDOWN_LIST_DETAIL_RE)
  if (!match) return null

  const [, rawIndent, marker, checkedMarker, text] = match
  const orderedIndex = /^\d+[.)]$/.test(marker) ? Number.parseInt(marker, 10) : undefined
  const richContent = parseInlineMarkdown(text.trim())

  return {
    content: inlineRunsToText(richContent),
    richContent,
    orderedIndex,
    checked: checkedMarker === undefined
      ? undefined
      : checkedMarker.toLowerCase() === 'x',
    level: normalizeListIndent(rawIndent),
  }
}

function isTableCandidate(headerLine: string | undefined, separatorLine: string | undefined): boolean {
  return !!headerLine
    && !!separatorLine
    && TABLE_ROW_RE.test(headerLine)
    && TABLE_SEPARATOR_RE.test(separatorLine)
}

function parsePipeRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())
}

function parseAlignment(cell: string): MarkdownTableAlign {
  const trimmed = cell.trim()
  const left = trimmed.startsWith(':')
  const right = trimmed.endsWith(':')
  if (left && right) return 'center'
  if (right) return 'right'
  return 'left'
}

function toTableCell(text: string): MarkdownTableCell {
  const richContent = parseInlineMarkdown(text)
  return {
    content: inlineRunsToText(richContent),
    richContent,
  }
}

function createBlockPlaceholder(index: number): string {
  return `${MARKDOWN_BLOCK_PLACEHOLDER_PREFIX}${index}__`
}

export function parseMarkdownBlocks(text: string): MarkdownBlockParseResult {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const plainLines: string[] = []
  const lineMetaByPlainLine = new Map<number, MarkdownLineMeta>()
  const blockByPlaceholder = new Map<string, GongwenBodyNode>()

  function addPlainLine(
    plainText: string,
    sourceLineNumber: number,
    richContent = parseInlineMarkdown(plainText),
    markdownHeadingLevel?: MarkdownHeadingNode['markdownLevel'],
  ) {
    plainLines.push(plainText)
    lineMetaByPlainLine.set(plainLines.length, {
      sourceLineNumber,
      richContent,
      markdownHeadingLevel,
    })
  }

  function addBlock(node: GongwenBodyNode) {
    const placeholder = createBlockPlaceholder(blockByPlaceholder.size)
    plainLines.push(placeholder)
    blockByPlaceholder.set(placeholder, node)
  }

  for (let index = 0; index < lines.length; index++) {
    const rawLine = lines[index]
    const line = rawLine.trim()

    const fence = line.match(MARKDOWN_FENCE_DETAIL_RE)
    if (fence) {
      const startLineNumber = index + 1
      const language = fence[2]
      const codeLines: string[] = []
      index++

      while (index < lines.length && !MARKDOWN_FENCE_RE.test(lines[index].trim())) {
        codeLines.push(lines[index])
        index++
      }

      const code = codeLines.join('\n')
      const node: CodeBlockNode = {
        type: NodeType.CODE_BLOCK,
        content: code,
        lineNumber: startLineNumber,
        language,
        code,
      }
      addBlock(node)
      continue
    }

    if (isTableCandidate(lines[index], lines[index + 1])) {
      const sourceLineNumber = index + 1
      const header = parsePipeRow(lines[index]).map(toTableCell)
      const alignments = parsePipeRow(lines[index + 1]).map(parseAlignment)
      const rows: MarkdownTableNode['rows'] = []
      index += 2

      while (index < lines.length && TABLE_ROW_RE.test(lines[index])) {
        rows.push(parsePipeRow(lines[index]).map(toTableCell))
        index++
      }
      index--

      const node: MarkdownTableNode = {
        type: NodeType.MARKDOWN_TABLE,
        content: [
          header.map((cell) => cell.content).join('\t'),
          ...rows.map((row) => row.map((cell) => cell.content).join('\t')),
        ].join('\n'),
        lineNumber: sourceLineNumber,
        alignments,
        header,
        rows,
      }
      addBlock(node)
      continue
    }

    const firstListItem = parseListItem(rawLine)
    if (firstListItem) {
      const sourceLineNumber = index + 1
      const items: MarkdownListItem[] = [firstListItem]
      index++

      while (index < lines.length) {
        const item = parseListItem(lines[index])
        if (!item) break
        items.push(item)
        index++
      }
      index--

      const node: MarkdownListNode = {
        type: NodeType.MARKDOWN_LIST,
        content: items.map((item) => item.content).join('\n'),
        lineNumber: sourceLineNumber,
        ordered: items.some((item) => item.orderedIndex !== undefined),
        items,
      }
      addBlock(node)
      continue
    }

    if (DETAILS_TAG_RE.test(line)) {
      continue
    }

    const summary = line.match(SUMMARY_RE)
    if (summary) {
      const richContent = parseInlineMarkdown(summary[1].trim())
      addPlainLine(inlineRunsToText(richContent), index + 1, richContent)
      continue
    }

    const footnote = line.match(MARKDOWN_FOOTNOTE_RE)
    if (footnote) {
      const richContent = parseInlineMarkdown(`[${footnote[1]}] ${footnote[2].trim()}`)
      addPlainLine(inlineRunsToText(richContent), index + 1, richContent)
      continue
    }

    const heading = parseMarkdownHeading(rawLine)
    if (heading) {
      const richContent = parseInlineMarkdown(heading.text)
      addPlainLine(
        inlineRunsToText(richContent),
        index + 1,
        richContent,
        heading.level,
      )
      continue
    }

    const stripped = line
      .replace(MARKDOWN_QUOTE_RE, '')
      .replace(MARKDOWN_HEADING_RE, '')
      .replace(MARKDOWN_LIST_RE, '')
    const richContent = parseInlineMarkdown(stripped)
    addPlainLine(inlineRunsToText(richContent), index + 1, richContent)
  }

  return {
    plainText: plainLines.join('\n'),
    lineMetaByPlainLine,
    blockByPlaceholder,
  }
}
