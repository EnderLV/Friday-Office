import { diffArrays, diffChars } from 'diff'
import type {
  ComparisonSummary,
  ParsedWordDocument,
  WordComparisonResult,
  WordDiffRow,
  WordDiffSegment,
  WordDiffRowType,
} from './compareTypes'

export function normalizeWordParagraphs(text: string): string[] {
  const paragraphs = text.replace(/\r\n?/g, '\n').split('\n')
  while (paragraphs.at(-1) === '') paragraphs.pop()
  return paragraphs
}

export async function parseWordFile(file: File): Promise<ParsedWordDocument> {
  const [{ default: mammoth }, arrayBuffer] = await Promise.all([
    import('mammoth'),
    file.arrayBuffer(),
  ])
  const result = await mammoth.extractRawText({ arrayBuffer })
  return { kind: 'word', fileName: file.name, paragraphs: normalizeWordParagraphs(result.value) }
}

function characterSegments(left: string, right: string): {
  leftSegments: WordDiffSegment[]
  rightSegments: WordDiffSegment[]
} {
  const parts = diffChars(left, right)
  return {
    leftSegments: parts
      .filter((part) => !part.added)
      .map((part) => ({ text: part.value, changed: !!part.removed })),
    rightSegments: parts
      .filter((part) => !part.removed)
      .map((part) => ({ text: part.value, changed: !!part.added })),
  }
}

function createRow(
  index: number,
  type: WordDiffRowType,
  leftLineNumber: number | null,
  rightLineNumber: number | null,
  leftText: string | null,
  rightText: string | null,
): WordDiffRow {
  const segments = leftText !== null && rightText !== null
    ? characterSegments(leftText, rightText)
    : {
        leftSegments: leftText === null ? [] : [{ text: leftText, changed: type !== 'equal' }],
        rightSegments: rightText === null ? [] : [{ text: rightText, changed: type !== 'equal' }],
      }
  return {
    id: `word-row-${index}-${type}`,
    type,
    leftLineNumber,
    rightLineNumber,
    leftText,
    rightText,
    ...segments,
  }
}

export function compareWordDocuments(
  left: ParsedWordDocument,
  right: ParsedWordDocument,
): WordComparisonResult {
  const parts = diffArrays(left.paragraphs, right.paragraphs)
  const rows: WordDiffRow[] = []
  let leftLine = 1
  let rightLine = 1

  const pushRow = (
    type: WordDiffRowType,
    leftText: string | null,
    rightText: string | null,
  ) => {
    rows.push(createRow(
      rows.length,
      type,
      leftText === null ? null : leftLine++,
      rightText === null ? null : rightLine++,
      leftText,
      rightText,
    ))
  }

  for (let partIndex = 0; partIndex < parts.length; partIndex++) {
    const part = parts[partIndex]
    const values = part.value
    if (!part.added && !part.removed) {
      values.forEach((value) => pushRow('equal', value, value))
      continue
    }

    const next = parts[partIndex + 1]
    if (part.removed && next?.added) {
      const pairCount = Math.min(values.length, next.value.length)
      for (let index = 0; index < pairCount; index++) {
        pushRow('changed', values[index], next.value[index])
      }
      values.slice(pairCount).forEach((value) => pushRow('removed', value, null))
      next.value.slice(pairCount).forEach((value) => pushRow('added', null, value))
      partIndex++
      continue
    }

    if (part.added) values.forEach((value) => pushRow('added', null, value))
    if (part.removed) values.forEach((value) => pushRow('removed', value, null))
  }

  const summary: ComparisonSummary = {
    differences: rows.filter((row) => row.type !== 'equal').length,
    added: rows.filter((row) => row.type === 'added').length,
    removed: rows.filter((row) => row.type === 'removed').length,
    changed: rows.filter((row) => row.type === 'changed').length,
  }
  return {
    kind: 'word',
    leftFileName: left.fileName,
    rightFileName: right.fileName,
    rows,
    summary,
  }
}
