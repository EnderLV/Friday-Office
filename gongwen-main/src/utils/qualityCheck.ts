import { CONFUSION_RULES } from './qualityRules/confusionRules'
import { LEXICAL_RULES } from './qualityRules/lexicalRules'
import { HALFWIDTH_PUNCTUATION, PUNCTUATION_PAIRS } from './qualityRules/punctuationRules'
import { REPETITION_ALLOWLIST } from './qualityRules/repetitionRules'
import { SENSITIVE_RULES } from './qualityRules/sensitiveRules'
import type { QualityIssueCategory, QualityIssueSeverity, TextRule } from './qualityRules/types'
import { UNCOMMON_RULES } from './qualityRules/uncommonRules'

export type { QualityIssueCategory, QualityIssueSeverity } from './qualityRules/types'

export interface QualitySource {
  id: string
  label: string
  locationLabel?: string
}

export interface QualityIssueContext {
  before: string
  problem: string
  after: string
  hasBeforeEllipsis: boolean
  hasAfterEllipsis: boolean
}

export interface QualityIssue {
  id: string
  ruleId: string
  sourceId: string
  sourceLabel: string
  locationLabel?: string
  category: QualityIssueCategory
  severity: QualityIssueSeverity
  lineNumber: number
  columnStart: number
  columnEnd: number
  startOffset: number
  endOffset: number
  excerpt: string
  originalText: string
  message: string
  suggestion: string
  replacement: string
  safeFixable: boolean
  context?: QualityIssueContext
}

export interface QualitySummary {
  total: number
  high: number
  medium: number
  low: number
  safeFixable: number
}

export interface QualityCheckResult {
  issues: QualityIssue[]
  summary: QualitySummary
}

export interface QualityFixResult {
  text: string
  count: number
}

export interface QualityAppliedFix {
  id: string
  issueId: string
  sourceId?: string
  lineNumber: number
  startOffset: number
  excerpt: string
  originalText: string
  replacement: string
}

export interface QualityIssueApplyResult {
  text: string
  appliedFix: QualityAppliedFix
}

const DEFAULT_SOURCE: QualitySource = { id: 'editor', label: '编辑正文' }
const CONTEXT_RADIUS = 10
const TEXT_RULES: readonly TextRule[] = [
  ...SENSITIVE_RULES,
  ...LEXICAL_RULES,
  ...CONFUSION_RULES,
  ...UNCOMMON_RULES,
]

interface ProtectedRange {
  start: number
  end: number
}

const OVERLAP_PRIORITY: Record<QualityIssueCategory, number> = {
  sensitive: 0,
  typo: 1,
  idiom: 2,
  collocation: 3,
  suspectedTypo: 4,
  punctuation: 5,
  uncommon: 6,
  repetition: 7,
  spacing: 8,
}

function displayGroup(category: QualityIssueCategory): number {
  if (category === 'punctuation' || category === 'spacing') return 0
  if (category === 'sensitive') return 1
  return 2
}

export function summarizeQualityIssues(issues: QualityIssue[]): QualitySummary {
  return {
    total: issues.length,
    high: issues.filter((issue) => issue.severity === 'high').length,
    medium: issues.filter((issue) => issue.severity === 'medium').length,
    low: issues.filter((issue) => issue.severity === 'low').length,
    safeFixable: issues.filter((issue) => issue.safeFixable).length,
  }
}

export function buildIssueContext(text: string, startOffset: number, endOffset: number): QualityIssueContext {
  const beforeChars = Array.from(text.slice(0, startOffset))
  const problem = text.slice(startOffset, endOffset)
  const afterChars = Array.from(text.slice(endOffset))
  return {
    before: beforeChars.slice(-CONTEXT_RADIUS).join(''),
    problem,
    after: afterChars.slice(0, CONTEXT_RADIUS).join(''),
    hasBeforeEllipsis: beforeChars.length > CONTEXT_RADIUS,
    hasAfterEllipsis: afterChars.length > CONTEXT_RADIUS,
  }
}

function createIssue(
  source: QualitySource,
  partial: Omit<QualityIssue, 'id' | 'sourceId' | 'sourceLabel' | 'locationLabel' | 'context'>,
): QualityIssue {
  return {
    ...partial,
    id: `${source.id}:${partial.ruleId}:${partial.lineNumber}:${partial.startOffset}`,
    sourceId: source.id,
    sourceLabel: source.label,
    locationLabel: source.locationLabel,
  }
}

function addTermIssues(
  issues: QualityIssue[], line: string, lineNumber: number, lineOffset: number, source: QualitySource,
) {
  for (const rule of TEXT_RULES) {
    let fromIndex = 0
    while (fromIndex < line.length) {
      const index = line.indexOf(rule.term, fromIndex)
      if (index === -1) break
      issues.push(createIssue(source, {
        ruleId: rule.id,
        category: rule.category,
        severity: rule.severity,
        lineNumber,
        columnStart: index + 1,
        columnEnd: index + rule.term.length,
        startOffset: lineOffset + index,
        endOffset: lineOffset + index + rule.term.length,
        excerpt: rule.term,
        originalText: rule.term,
        message: rule.message,
        suggestion: rule.suggestion,
        replacement: rule.replacement,
        safeFixable: rule.safeFixable,
      }))
      fromIndex = index + rule.term.length
    }
  }
}

function addPunctuationIssues(
  issues: QualityIssue[],
  line: string,
  lineNumber: number,
  lineOffset: number,
  source: QualitySource,
  protectedRanges: readonly ProtectedRange[],
) {
  for (let index = 0; index < line.length; index++) {
    const absoluteOffset = lineOffset + index
    if (protectedRanges.some((range) => absoluteOffset >= range.start && absoluteOffset < range.end)) continue
    const suggestion = HALFWIDTH_PUNCTUATION.get(line[index])
    if (!suggestion) continue
    issues.push(createIssue(source, {
      ruleId: 'punctuation-halfwidth', category: 'punctuation', severity: 'low', lineNumber,
      columnStart: index + 1, columnEnd: index + 1, startOffset: lineOffset + index,
      endOffset: lineOffset + index + 1, excerpt: line[index], originalText: line[index],
      message: '半角标点', suggestion, replacement: suggestion, safeFixable: true,
    }))
  }
}

function findProtectedRanges(text: string): ProtectedRange[] {
  const ranges: ProtectedRange[] = []
  for (const pattern of [/`[^`\n]*`/g, /\]\([^\n)]*\)/g]) {
    let match: RegExpExecArray | null
    while ((match = pattern.exec(text)) !== null) {
      ranges.push({ start: match.index, end: match.index + match[0].length })
    }
  }
  return ranges
}

function isProtected(offset: number, ranges: readonly ProtectedRange[]): boolean {
  return ranges.some((range) => offset >= range.start && offset < range.end)
}

function linePositionAt(text: string, offset: number): { lineNumber: number; column: number } {
  const before = text.slice(0, offset)
  const lines = before.split('\n')
  return { lineNumber: lines.length, column: (lines.at(-1)?.length ?? 0) + 1 }
}

function addPairedPunctuationIssues(
  issues: QualityIssue[],
  text: string,
  source: QualitySource,
  protectedRanges: readonly ProtectedRange[],
) {
  const closerToOpener = new Map([...PUNCTUATION_PAIRS].map(([opener, closer]) => [closer, opener]))
  const stack: Array<{ opener: string; offset: number }> = []

  for (let offset = 0; offset < text.length; offset++) {
    if (isProtected(offset, protectedRanges)) continue
    const char = text[offset]
    if (PUNCTUATION_PAIRS.has(char)) {
      stack.push({ opener: char, offset })
      continue
    }
    const expectedOpener = closerToOpener.get(char)
    if (!expectedOpener) continue
    const top = stack.at(-1)
    if (top?.opener === expectedOpener) {
      stack.pop()
      continue
    }
    const position = linePositionAt(text, offset)
    issues.push(createIssue(source, {
      ruleId: 'punctuation-mismatched-close', category: 'punctuation', severity: 'low',
      lineNumber: position.lineNumber, columnStart: position.column, columnEnd: position.column,
      startOffset: offset, endOffset: offset + 1, excerpt: char, originalText: char,
      message: '配对标点错序', suggestion: top ? `此处应使用“${PUNCTUATION_PAIRS.get(top.opener)}”` : `缺少起始标点“${expectedOpener}”`,
      replacement: top ? (PUNCTUATION_PAIRS.get(top.opener) ?? char) : `${expectedOpener}${char}`,
      safeFixable: false,
    }))
  }

  for (const entry of stack) {
    const closer = PUNCTUATION_PAIRS.get(entry.opener) ?? ''
    const position = linePositionAt(text, entry.offset)
    issues.push(createIssue(source, {
      ruleId: 'punctuation-unclosed', category: 'punctuation', severity: 'low',
      lineNumber: position.lineNumber, columnStart: position.column, columnEnd: position.column,
      startOffset: entry.offset, endOffset: entry.offset + 1, excerpt: entry.opener, originalText: entry.opener,
      message: '标点未闭合', suggestion: `补充配对标点“${closer}”`,
      replacement: `${entry.opener}${closer}`, safeFixable: false,
    }))
  }
}

function addRepetitionIssues(
  issues: QualityIssue[], line: string, lineNumber: number, lineOffset: number, source: QualitySource,
) {
  const seen = new Set<string>()
  for (let index = 0; index < line.length - 1; index++) {
    for (let length = 1; length <= 6 && index + length * 2 <= line.length; length++) {
      const unit = line.slice(index, index + length)
      if (!/^[\u3400-\u9fff]+$/.test(unit)) continue
      const repeated = `${unit}${unit}`
      if (line.slice(index, index + length * 2) !== repeated || REPETITION_ALLOWLIST.has(repeated)) continue
      const key = `${index}:${length}`
      if (seen.has(key)) continue
      seen.add(key)
      issues.push(createIssue(source, {
        ruleId: `repetition-${length}`, category: 'repetition', severity: 'low', lineNumber,
        columnStart: index + 1, columnEnd: index + repeated.length,
        startOffset: lineOffset + index, endOffset: lineOffset + index + repeated.length,
        excerpt: repeated, originalText: repeated, message: length === 1 ? '疑似重复字' : '疑似重复词',
        suggestion: unit, replacement: unit, safeFixable: false,
      }))
    }
  }
}

function addRepeatedPunctuationIssues(
  issues: QualityIssue[], line: string, lineNumber: number, lineOffset: number, source: QualitySource,
) {
  const pattern = /([，。！？；：])\1+/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(line)) !== null) {
    issues.push(createIssue(source, {
      ruleId: 'punctuation-repeated', category: 'punctuation', severity: 'low', lineNumber,
      columnStart: match.index + 1, columnEnd: match.index + match[0].length,
      startOffset: lineOffset + match.index, endOffset: lineOffset + match.index + match[0].length,
      excerpt: match[0], originalText: match[0], message: '重复标点', suggestion: match[1],
      replacement: match[1], safeFixable: true,
    }))
  }
}

function addSpacingIssues(
  issues: QualityIssue[], line: string, lineNumber: number, lineOffset: number, source: QualitySource,
) {
  if (line.trim() === line) return
  issues.push(createIssue(source, {
    ruleId: 'spacing-line-edge', category: 'spacing', severity: 'low', lineNumber,
    columnStart: 1, columnEnd: line.length, startOffset: lineOffset, endOffset: lineOffset + line.length,
    excerpt: line, originalText: line, message: '行首尾空格', suggestion: line.trim(),
    replacement: line.trim(), safeFixable: true,
  }))
}

function rangesOverlap(left: QualityIssue, right: QualityIssue): boolean {
  return left.startOffset < right.endOffset && right.startOffset < left.endOffset
}

function resolveOverlaps(candidates: QualityIssue[]): QualityIssue[] {
  const ranked = [...candidates].sort((left, right) => (
    left.startOffset - right.startOffset
    || (right.endOffset - right.startOffset) - (left.endOffset - left.startOffset)
    || OVERLAP_PRIORITY[left.category] - OVERLAP_PRIORITY[right.category]
  ))
  const accepted: QualityIssue[] = []
  for (const candidate of ranked) {
    if (accepted.some((issue) => rangesOverlap(issue, candidate))) continue
    accepted.push(candidate)
  }
  return accepted.sort((left, right) => (
    displayGroup(left.category) - displayGroup(right.category)
    || left.startOffset - right.startOffset
    || left.endOffset - right.endOffset
  ))
}

function attachIssueContexts(text: string, issues: QualityIssue[]): QualityIssue[] {
  return issues.map((issue) => ({
    ...issue,
    context: buildIssueContext(text, issue.startOffset, issue.endOffset),
  }))
}

export function createVisibleQualityResult(
  result: QualityCheckResult,
  ignoredIssueIds: ReadonlySet<string>,
  appliedIssues: readonly QualityIssue[],
): QualityCheckResult {
  const seen = new Set<string>()
  const issues: QualityIssue[] = []
  for (const issue of result.issues) {
    if (ignoredIssueIds.has(issue.id)) continue
    seen.add(issue.id)
    issues.push(issue)
  }
  for (const issue of appliedIssues) {
    if (ignoredIssueIds.has(issue.id) || seen.has(issue.id)) continue
    seen.add(issue.id)
    issues.push(issue)
  }
  return { issues, summary: summarizeQualityIssues(issues) }
}

export function analyzeDocumentQuality(
  text: string,
  source: QualitySource = DEFAULT_SOURCE,
): QualityCheckResult {
  const candidates: QualityIssue[] = []
  const lines = text.split('\n')
  const protectedRanges = findProtectedRanges(text)
  let lineOffset = 0
  lines.forEach((line, index) => {
    const lineNumber = index + 1
    addPunctuationIssues(candidates, line, lineNumber, lineOffset, source, protectedRanges)
    addRepeatedPunctuationIssues(candidates, line, lineNumber, lineOffset, source)
    addSpacingIssues(candidates, line, lineNumber, lineOffset, source)
    addTermIssues(candidates, line, lineNumber, lineOffset, source)
    addRepetitionIssues(candidates, line, lineNumber, lineOffset, source)
    lineOffset += line.length + 1
  })

  addPairedPunctuationIssues(candidates, text, source, protectedRanges)

  const blankLines = /\n{3,}/.exec(text)
  if (blankLines) {
    candidates.push(createIssue(source, {
      ruleId: 'spacing-blank-lines', category: 'spacing', severity: 'low',
      lineNumber: text.slice(0, blankLines.index).split('\n').length,
      columnStart: 1, columnEnd: 1, startOffset: blankLines.index,
      endOffset: blankLines.index + blankLines[0].length, excerpt: '连续空行',
      originalText: blankLines[0], message: '连续空行过多', suggestion: '保留一个空行',
      replacement: '\n\n', safeFixable: true,
    }))
  }

  const issues = attachIssueContexts(text, resolveOverlaps(candidates))
  return { issues, summary: summarizeQualityIssues(issues) }
}

export function applyQualityIssue(text: string, issue: QualityIssue): QualityIssueApplyResult | null {
  const originalText = text.slice(issue.startOffset, issue.endOffset)
  if (originalText !== issue.originalText || originalText === issue.replacement) return null
  const next = `${text.slice(0, issue.startOffset)}${issue.replacement}${text.slice(issue.endOffset)}`
  return {
    text: next,
    appliedFix: {
      id: `${issue.id}-${issue.startOffset}-${issue.replacement}`,
      issueId: issue.id,
      sourceId: issue.sourceId,
      lineNumber: issue.lineNumber,
      startOffset: issue.startOffset,
      excerpt: issue.excerpt,
      originalText,
      replacement: issue.replacement,
    },
  }
}

export function undoQualityIssueFix(text: string, fix: QualityAppliedFix): QualityFixResult {
  const directEnd = fix.startOffset + fix.replacement.length
  if (text.slice(fix.startOffset, directEnd) === fix.replacement) {
    return { text: `${text.slice(0, fix.startOffset)}${fix.originalText}${text.slice(directEnd)}`, count: 1 }
  }
  const fallbackIndex = text.indexOf(fix.replacement)
  if (fallbackIndex === -1) return { text, count: 0 }
  return {
    text: `${text.slice(0, fallbackIndex)}${fix.originalText}${text.slice(fallbackIndex + fix.replacement.length)}`,
    count: 1,
  }
}

function replaceAndCountGroup(text: string, pattern: RegExp, replacement: string): QualityFixResult {
  const next = text.replace(pattern, replacement)
  return { text: next, count: next === text ? 0 : 1 }
}

export function applySafeQualityFixes(text: string): QualityFixResult {
  let result = text
  let count = 0
  const punctuation = result.replace(/[,:;?!()]/g, (match) => HALFWIDTH_PUNCTUATION.get(match) ?? match)
  if (punctuation !== result) { result = punctuation; count++ }
  const repeated = replaceAndCountGroup(result, /([，。！？；：])\1+/g, '$1')
  result = repeated.text
  count += repeated.count
  const trimmedLines = result.split('\n').map((line) => line.trim()).join('\n')
  if (trimmedLines !== result) { result = trimmedLines; count++ }
  const blankLines = replaceAndCountGroup(result, /\n{3,}/g, '\n\n')
  result = blankLines.text
  count += blankLines.count
  return { text: result, count }
}
