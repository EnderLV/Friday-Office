import React from 'react'
import { NodeType } from '../../types/ast'
import type {
  AttachmentNode,
  CodeBlockNode,
  InlineRun,
  MarkdownHeadingNode,
  MarkdownListNode,
  MarkdownTableAlign,
  MarkdownTableNode,
} from '../../types/ast'

export const NODE_CLASS_MAP: Record<NodeType, string> = {
  [NodeType.DOCUMENT_TITLE]: 'a4-title',
  [NodeType.HEADING_1]: 'a4-h1',
  [NodeType.HEADING_2]: 'a4-h2',
  [NodeType.HEADING_3]: 'a4-h3',
  [NodeType.HEADING_4]: 'a4-h4',
  [NodeType.PARAGRAPH]: 'a4-paragraph',
  [NodeType.ADDRESSEE]: 'a4-addressee',
  [NodeType.ATTACHMENT]: 'a4-attachment',
  [NodeType.SIGNATURE]: 'a4-signature',
  [NodeType.DATE]: 'a4-date',
  [NodeType.MARKDOWN_HEADING]: 'a4-md-heading',
  [NodeType.MARKDOWN_LIST]: 'a4-md-list',
  [NodeType.MARKDOWN_TABLE]: 'a4-md-table',
  [NodeType.CODE_BLOCK]: 'a4-md-code-block',
}

function getInlineClassName(run: InlineRun, extraClassName?: string): string | undefined {
  const classes = [
    extraClassName,
    run.bold ? 'a4-md-bold' : '',
    run.italics ? 'a4-md-italics' : '',
    run.strike ? 'a4-md-strike' : '',
    run.underline ? 'a4-md-underline' : '',
    run.code ? 'a4-md-code' : '',
  ].filter(Boolean)

  return classes.length > 0 ? classes.join(' ') : undefined
}

function splitRunsAtTextIndex(runs: readonly InlineRun[], splitIndex: number): [InlineRun[], InlineRun[]] {
  const before: InlineRun[] = []
  const after: InlineRun[] = []
  let consumed = 0

  for (const run of runs) {
    const start = consumed
    const end = consumed + run.text.length

    if (end <= splitIndex) {
      before.push(run)
    } else if (start >= splitIndex) {
      after.push(run)
    } else {
      before.push({ ...run, text: run.text.slice(0, splitIndex - start) })
      after.push({ ...run, text: run.text.slice(splitIndex - start) })
    }

    consumed = end
  }

  return [before.filter((run) => run.text), after.filter((run) => run.text)]
}

export function renderInlineRuns(
  runs: readonly InlineRun[] | undefined,
  fallbackText: string,
  extraClassName?: string,
): React.ReactNode[] {
  const source = runs && runs.length > 0 ? runs : [{ text: fallbackText }]

  return source.map((run, index) => {
    const className = getInlineClassName(run, extraClassName)
    if (run.link) {
      return (
        <a
          key={index}
          className={['a4-md-link', className].filter(Boolean).join(' ')}
          href={run.link}
          target="_blank"
          rel="noreferrer"
        >
          {run.text}
        </a>
      )
    }

    return <span key={index} className={className}>{run.text}</span>
  })
}

function renderSplitSentence(
  content: string,
  richContent: readonly InlineRun[] | undefined,
  headingClassName: string,
  bodyClassName = 'a4-paragraph-inline',
) {
  const runs = richContent && richContent.length > 0 ? richContent : [{ text: content }]
  const idx = content.indexOf('。')
  if (idx === -1 || idx === content.length - 1) {
    return <>{renderInlineRuns(runs, content, headingClassName)}</>
  }

  const [headingRuns, bodyRuns] = splitRunsAtTextIndex(runs, idx + 1)
  return (
    <>
      {renderInlineRuns(headingRuns, content.slice(0, idx + 1), headingClassName)}
      {renderInlineRuns(bodyRuns, content.slice(idx + 1), bodyClassName)}
    </>
  )
}

function calculateTextWidthEm(text: string): number {
  let width = 0
  for (const char of text) {
    if (/[\u4e00-\u9fff\u3400-\u4dbf]/.test(char)) {
      width += 1
    } else {
      width += 0.69
    }
  }
  return width
}

export function calculateSignatureIndentEm(
  signatureContent: string,
  dateContent: string,
  hasStamp: boolean
): number {
  const baseIndent = hasStamp ? 4 : 2
  const signatureWidth = calculateTextWidthEm(signatureContent)
  const dateWidth = calculateTextWidthEm(dateContent)
  const centerOffset = (dateWidth - signatureWidth) / 2
  return Math.max(0, baseIndent + centerOffset)
}

export function renderHeading1(content: string, bold = false, richContent?: readonly InlineRun[]) {
  const headingClassName = bold ? 'a4-h1-inline a4-h1-inline--bold' : 'a4-h1-inline'
  if (richContent) return renderSplitSentence(content, richContent, headingClassName)

  const idx = content.indexOf('。')
  if (idx === -1 || idx === content.length - 1) {
    return <span className={headingClassName}>{content}</span>
  }
  return (
    <>
      <span className={headingClassName}>{content.slice(0, idx + 1)}</span>
      <span className="a4-paragraph-inline">{content.slice(idx + 1)}</span>
    </>
  )
}

export function renderHeading2(content: string, bold = false, richContent?: readonly InlineRun[]) {
  const headingClassName = bold ? 'a4-h2-inline a4-h2-inline--bold' : 'a4-h2-inline'
  if (richContent) return renderSplitSentence(content, richContent, headingClassName)

  const idx = content.indexOf('。')
  if (idx === -1 || idx === content.length - 1) {
    return <span className={headingClassName}>{content}</span>
  }
  return (
    <>
      <span className={headingClassName}>{content.slice(0, idx + 1)}</span>
      <span className="a4-paragraph-inline">{content.slice(idx + 1)}</span>
    </>
  )
}

export function renderHeading3(content: string, bold = true, richContent?: readonly InlineRun[]) {
  const headingClassName = bold ? 'a4-h3-inline a4-h3-inline--bold' : 'a4-h3-inline'
  if (richContent) return renderSplitSentence(content, richContent, headingClassName)

  const idx = content.indexOf('。')
  if (idx === -1 || idx === content.length - 1) {
    return <span className={headingClassName}>{content}</span>
  }
  return (
    <>
      <span className={headingClassName}>{content.slice(0, idx + 1)}</span>
      <span className="a4-paragraph-inline">{content.slice(idx + 1)}</span>
    </>
  )
}

export function renderHeading4(content: string, richContent?: readonly InlineRun[]) {
  if (richContent) return renderSplitSentence(content, richContent, 'a4-h4-inline')

  const idx = content.indexOf('。')
  if (idx === -1 || idx === content.length - 1) {
    return <span className="a4-h4-inline">{content}</span>
  }
  return (
    <>
      <span className="a4-h4-inline">{content.slice(0, idx + 1)}</span>
      <span className="a4-paragraph-inline">{content.slice(idx + 1)}</span>
    </>
  )
}

export function renderBoldFirstSentence(content: string, richContent?: readonly InlineRun[]) {
  if (richContent) return renderSplitSentence(content, richContent, 'a4-bold-first', '')

  const idx = content.indexOf('。')
  if (idx === -1 || idx === content.length - 1) {
    return <span className="a4-bold-first">{content}</span>
  }
  return (
    <>
      <span className="a4-bold-first">{content.slice(0, idx + 1)}</span>
      <span>{content.slice(idx + 1)}</span>
    </>
  )
}

function getListMarker(node: MarkdownListNode, index: number): string {
  const item = node.items[index]
  if (item.checked === true) return '☑ '
  if (item.checked === false) return '☐ '
  if (node.ordered) return `${item.orderedIndex ?? index + 1}. `
  return '• '
}

export function renderMarkdownHeading(
  node: MarkdownHeadingNode,
  boldHeading1 = false,
  boldHeading2 = false,
  boldHeading3 = false,
): React.ReactNode {
  const shouldBold = node.markdownLevel === 1
    ? boldHeading1
    : node.markdownLevel === 2
      ? boldHeading2
      : node.markdownLevel === 3
        ? boldHeading3
        : false
  const className = [
    'a4-md-heading',
    `a4-md-heading--level-${node.markdownLevel}`,
    shouldBold ? 'a4-md-heading--bold' : '',
  ].filter(Boolean).join(' ')

  return (
    <p className={className}>
      {renderInlineRuns(node.richContent, node.content)}
    </p>
  )
}

export function renderMarkdownList(node: MarkdownListNode): React.ReactNode {
  return (
    <>
      {node.items.map((item, index) => (
        <p
          key={`${node.lineNumber}-${index}`}
          className="a4-md-list-item"
          style={{ paddingLeft: `calc(var(--body-indent, 2em) + ${item.level * 2}em)` }}
        >
          <span className="a4-md-list-marker">{getListMarker(node, index)}</span>
          {renderInlineRuns(item.richContent, item.content)}
        </p>
      ))}
    </>
  )
}

function getTableAlignStyle(align: MarkdownTableAlign | undefined): React.CSSProperties | undefined {
  if (!align) return undefined
  return { textAlign: align }
}

export function renderMarkdownTable(node: MarkdownTableNode): React.ReactNode {
  return (
    <table className="a4-md-table">
      <thead>
        <tr>
          {node.header.map((cell, index) => (
            <th key={index} style={getTableAlignStyle(node.alignments[index])}>
              {renderInlineRuns(cell.richContent, cell.content)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {node.rows.map((row, rowIndex) => (
          <tr key={rowIndex}>
            {row.map((cell, cellIndex) => (
              <td key={cellIndex} style={getTableAlignStyle(node.alignments[cellIndex])}>
                {renderInlineRuns(cell.richContent, cell.content)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function renderCodeBlock(node: CodeBlockNode): React.ReactNode {
  return (
    <pre className="a4-md-code-block">
      <code>{node.code}</code>
    </pre>
  )
}

export function renderAttachment(node: AttachmentNode): React.ReactNode {
  if (!node.isMultiple) {
    return (
      <p className="a4-attachment a4-attachment--single">
        附件：{node.items[0].name}
      </p>
    )
  }

  const elements: React.ReactNode[] = []
  const firstItem = node.items[0]
  elements.push(
    <p key="first" className="a4-attachment a4-attachment--multi-first">
      附件：{firstItem.index}.{firstItem.name}
    </p>
  )

  for (let i = 1; i < node.items.length; i++) {
    const item = node.items[i]
    elements.push(
      <p key={i} className="a4-attachment-item a4-attachment-item--multi">
        {item.index}.{item.name}
      </p>
    )
  }

  return <>{elements}</>
}
