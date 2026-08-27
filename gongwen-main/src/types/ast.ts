/** 公文 AST 节点类型 */
export enum NodeType {
  /** 公文标题（居中、小标宋 22pt） */
  DOCUMENT_TITLE = 'DOCUMENT_TITLE',
  /** 一级标题：「一、」黑体 */
  HEADING_1 = 'HEADING_1',
  /** 二级标题：「（一）」楷体 */
  HEADING_2 = 'HEADING_2',
  /** 三级标题：「1.」仿宋，是否加粗由设置决定 */
  HEADING_3 = 'HEADING_3',
  /** 四级标题：「（1）」仿宋 */
  HEADING_4 = 'HEADING_4',
  /** 正文段落 */
  PARAGRAPH = 'PARAGRAPH',
  /** 主送机关（顶格，以冒号结尾） */
  ADDRESSEE = 'ADDRESSEE',
  /** 附件说明（"附件："开头） */
  ATTACHMENT = 'ATTACHMENT',
  /** 发文机关署名（成文日期正上方，以成文日期为基准居中） */
  SIGNATURE = 'SIGNATURE',
  /** 成文日期（"XXXX年X月X日"） */
  DATE = 'DATE',
  /** Markdown 普通标题（不覆盖公文一至四级标题） */
  MARKDOWN_HEADING = 'MARKDOWN_HEADING',
  /** Markdown 列表 */
  MARKDOWN_LIST = 'MARKDOWN_LIST',
  /** Markdown 表格 */
  MARKDOWN_TABLE = 'MARKDOWN_TABLE',
  /** Markdown 围栏代码块 */
  CODE_BLOCK = 'CODE_BLOCK',
}

/** 单个文档节点 */
export interface InlineRun {
  text: string
  bold?: boolean
  italics?: boolean
  strike?: boolean
  underline?: boolean
  code?: boolean
  link?: string
}

export interface DocumentNode {
  type: NodeType
  content: string
  /** 原始文本中的行号（从 1 开始） */
  lineNumber: number
  /** Markdown 行内富文本内容；content 始终保留纯文本 */
  richContent?: InlineRun[]
}

/** 附件项 */
export interface AttachmentItem {
  /** 附件序号（1, 2, 3...），单附件时为 0 */
  index: number
  /** 附件名称（不含序号和点号） */
  name: string
}

/** 附件说明节点 */
export interface AttachmentNode extends DocumentNode {
  type: NodeType.ATTACHMENT
  /** 是否为多附件模式 */
  isMultiple: boolean
  /** 附件列表（单附件时只有一项，index 为 0） */
  items: AttachmentItem[]
}

export interface MarkdownHeadingNode extends DocumentNode {
  type: NodeType.MARKDOWN_HEADING
  markdownLevel: 1 | 2 | 3 | 4 | 5 | 6
}

export interface MarkdownListItem {
  content: string
  richContent: InlineRun[]
  orderedIndex?: number
  checked?: boolean
  level: number
}

export interface MarkdownListNode extends DocumentNode {
  type: NodeType.MARKDOWN_LIST
  ordered: boolean
  items: MarkdownListItem[]
}

export type MarkdownTableAlign = 'left' | 'center' | 'right'

export interface MarkdownTableCell {
  content: string
  richContent: InlineRun[]
}

export interface MarkdownTableNode extends DocumentNode {
  type: NodeType.MARKDOWN_TABLE
  alignments: MarkdownTableAlign[]
  header: MarkdownTableCell[]
  rows: MarkdownTableCell[][]
}

export interface CodeBlockNode extends DocumentNode {
  type: NodeType.CODE_BLOCK
  language?: string
  code: string
}

export type GongwenBodyNode =
  | DocumentNode
  | AttachmentNode
  | MarkdownHeadingNode
  | MarkdownListNode
  | MarkdownTableNode
  | CodeBlockNode

/** 完整公文 AST */
export interface GongwenAST {
  title: DocumentNode | null
  body: GongwenBodyNode[]
}
