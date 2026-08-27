export type InputFormatPreference = 'auto' | 'markdown' | 'ai'
export type DetectedInputFormat = 'plain' | 'markdown' | 'ai'

export interface InputFormatNormalizationResult {
  text: string
  detectedFormat: DetectedInputFormat
}

const MARKDOWN_HEADING_RE = /^\s{0,3}#{1,6}\s+/
const MARKDOWN_QUOTE_RE = /^\s{0,3}>\s?/
const MARKDOWN_FENCE_RE = /^\s*(```|~~~)/
const MARKDOWN_BOLD_RE = /(\*\*|__)(.*?)\1/g
const MARKDOWN_INLINE_CODE_RE = /`([^`]+)`/g

const AI_META_RE = /^(标题|题目|主题|主送机关|发送对象|收文单位)\s*[：:]\s*(.+)$/
const AI_LIST_RE = /^\s*(?:[-*+]|[•●▪]|[①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳])\s*/
const AI_WRAPPER_RE = /^(?:当然可以[，,]?)?(?:以下是|下面是|这是一份|给你一份|为你整理|现提供|供参考|仅供参考).*(?:公文|文稿|草稿|通知|材料|参考).*[：:]?$/
const AI_TRAILING_NOTE_RE = /^(?:供参考|仅供参考|以上内容供参考|可根据实际情况修改|如需.*(?:可以|请).*)[。.!！]?$/

function stripInlineMarkdown(line: string): string {
  return line
    .replace(MARKDOWN_BOLD_RE, '$2')
    .replace(MARKDOWN_INLINE_CODE_RE, '$1')
}

function normalizeLines(text: string): string[] {
  return text.replace(/\r\n?/g, '\n').split('\n').map((line) => line.trim())
}

function trimOuterBlankLines(lines: string[]): string[] {
  let start = 0
  let end = lines.length

  while (start < end && lines[start] === '') start++
  while (end > start && lines[end - 1] === '') end--

  return lines.slice(start, end)
}

function normalizePlain(text: string): string {
  return text.replace(/\r\n?/g, '\n').split('\n').map((line) => line.trim()).join('\n')
}

function normalizeMarkdown(text: string): string {
  return trimOuterBlankLines(normalizeLines(text)).join('\n')
}

function ensureChineseColon(text: string): string {
  const trimmed = text.trim().replace(/[：:]+$/, '')
  return trimmed ? `${trimmed}：` : ''
}

function normalizeAiMetaLine(line: string): string | null {
  const match = line.match(AI_META_RE)
  if (!match) return null

  const [, key, value] = match
  const cleanedValue = stripInlineMarkdown(value.trim())
  if (!cleanedValue) return ''

  if (key === '主送机关' || key === '发送对象' || key === '收文单位') {
    return ensureChineseColon(cleanedValue)
  }

  return cleanedValue
}

function normalizeAiText(text: string): string {
  const lines = normalizeLines(text)
  const result: string[] = []

  for (const rawLine of lines) {
    let line = stripInlineMarkdown(rawLine)
      .replace(MARKDOWN_QUOTE_RE, '')
      .replace(AI_LIST_RE, '')
      .trim()

    if (!line) {
      if (result.length > 0 && result[result.length - 1] !== '') {
        result.push('')
      }
      continue
    }

    if (AI_WRAPPER_RE.test(line) || AI_TRAILING_NOTE_RE.test(line)) {
      continue
    }

    const metaLine = normalizeAiMetaLine(line)
    if (metaLine !== null) {
      line = metaLine
    }

    if (line) {
      result.push(line)
    }
  }

  return trimOuterBlankLines(result).join('\n').replace(/\n{3,}/g, '\n\n')
}

function countMatches(text: string, pattern: RegExp): number {
  return normalizeLines(text).filter((line) => pattern.test(line)).length
}

function detectInputFormat(text: string): DetectedInputFormat {
  const markdownSignals =
    countMatches(text, MARKDOWN_HEADING_RE)
    + countMatches(text, MARKDOWN_QUOTE_RE)
    + countMatches(text, MARKDOWN_FENCE_RE)
    + (MARKDOWN_BOLD_RE.test(text) ? 1 : 0)

  if (markdownSignals > 0) return 'markdown'

  const lines = normalizeLines(text)
  const aiSignals = lines.filter((line) => {
    if (AI_META_RE.test(line)) return true
    if (AI_WRAPPER_RE.test(line) || AI_TRAILING_NOTE_RE.test(line)) return true
    if (AI_LIST_RE.test(line)) return true
    return false
  }).length

  return aiSignals > 0 ? 'ai' : 'plain'
}

export function normalizeInputFormat(
  text: string,
  preference: InputFormatPreference,
): InputFormatNormalizationResult {
  const detectedFormat = preference === 'auto' ? detectInputFormat(text) : preference

  if (detectedFormat === 'markdown') {
    return { detectedFormat, text: normalizeMarkdown(text) }
  }

  if (detectedFormat === 'ai') {
    return { detectedFormat, text: normalizeAiText(text) }
  }

  return { detectedFormat: 'plain', text: normalizePlain(text) }
}
