# Markdown Word Preview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Preserve supported Markdown formatting in both the live A4 preview and exported Word documents while keeping existing GB/T 9704 public-document parsing behavior intact, and update the requested app name/version/about copy.

**Architecture:** Keep `DocumentNode.content` as the plain-text source for existing public-document parsing and layout calculations. Add a small Markdown subset parser that produces inline rich runs and block nodes, then teach the preview and DOCX exporter to render those richer nodes. Avoid a new Markdown dependency so the single-file offline build stays simple.

**Tech Stack:** React 19, TypeScript, Vite 7, Vitest, `docx` 9.6.1, JSZip test inspection.

## Global Constraints

- Preserve existing parser behavior for public-document title, headings, addressee, attachment, signature, and date detection.
- Preserve `DocumentNode.content: string` for file names, pagination estimates, and signature/date indentation.
- Supported Markdown subset: headings `#` through `######`, bold, italics, strike, `<u>` underline, inline code, links, unordered lists, ordered lists, task lists, pipe tables, fenced code blocks, expanded `details`, and readable footnotes.
- Do not implement full CommonMark, syntax highlighting, interactive Word checkbox controls, merged table cells, or complex table column width calculation.
- Task lists render and export as `☑` and `☐` text symbols.
- App title must display `Friday·公文排版`.
- Version fallback must be `v2026.8_LvWB`.
- Settings footer button must read `关于&建议`.
- Contact line must read `联系人:吕文博 317915518@qq.com 请注明来意或需求。` and keep the email linkable.
- “开发初衷” label must become `设计初衷`.
- Design-intent copy must be exactly two displayed lines: `设计本工具，是为了方便大家办公，减少重复劳动，提高工作效率。` and `节省出来的时间，可以多喝杯茶，早些下班每天都是星期五下午！Firday~。`, with a two-character first-line indent.
- Git may be unavailable in the current environment; if so, skip commit steps and report that condition.

---

## File Structure

- `src/types/ast.ts`: Extend AST node types for inline Markdown runs and Markdown block nodes while preserving existing node fields.
- `src/utils/markdownRichText.ts`: New focused parser for supported Markdown inline syntax and block syntax.
- `src/utils/inputFormatNormalizer.ts`: Preserve current text normalization behavior while exposing Markdown-aware normalization helpers.
- `src/parser/parser.ts`: Accept optional Markdown block metadata or add a wrapper that enriches parsed public-document nodes.
- `src/parser/index.ts`: Export the Markdown-aware parser entry point.
- `src/hooks/useDocumentParser.ts`: Use the Markdown-aware parser so preview receives rich AST.
- `src/components/Preview/previewRenderers.tsx`: Render inline rich runs, Markdown lists, tables, and code blocks.
- `src/components/Preview/DocumentFlow.tsx`: Dispatch block nodes to the new renderers while preserving signature spacing.
- `src/components/Preview/A4Page.css`: Add compact Markdown preview styles that fit inside the existing A4 page model.
- `src/exporter/docxBuilder.ts`: Convert rich inline runs and Markdown block nodes to `docx` objects.
- `src/exporter/__tests__/docxBuilder.test.ts`: Verify DOCX XML for rich text, hyperlinks, headings, tables, lists, and code.
- `src/utils/__tests__/markdownRichText.test.ts`: New parser tests for Markdown inline/block behavior.
- `src/utils/__tests__/inputFormatNormalizer.test.ts`: Update expectations for Markdown normalization.
- `src/parser/__tests__/parser.test.ts`: Add Markdown compatibility tests.
- `src/components/Toolbar/Toolbar.tsx`: Change displayed app title.
- `vite.config.ts`: Change default fallback app version.
- `src/components/SettingsModal/SettingsModal.tsx`: Change “关于&建议” copy and contact/design-intent content.
- `src/components/SettingsModal/SettingsModal.css`: Adjust contact/design-intent layout if needed.
- `src/utils/__tests__/settingsRemarks.test.ts`: Update copy assertions.

---

### Task 1: UI Copy Updates

**Files:**
- Modify: `src/components/Toolbar/Toolbar.tsx`
- Modify: `vite.config.ts`
- Modify: `src/components/SettingsModal/SettingsModal.tsx`
- Modify: `src/components/SettingsModal/SettingsModal.css`
- Test: `src/utils/__tests__/settingsRemarks.test.ts`

**Interfaces:**
- Consumes: Existing `__APP_VERSION__` define and Settings modal info card markup.
- Produces: Updated static UI copy with no API changes.

- [ ] **Step 1: Write failing settings remarks assertions**

```ts
it('contains updated about and suggestion copy', () => {
  const source = readFileSync(settingsModalPath, 'utf8')

  expect(source).toContain('关于&建议')
  expect(source).toContain('设计初衷')
  expect(source).toContain('设计本工具，是为了方便大家办公，减少重复劳动，提高工作效率。')
  expect(source).toContain('节省出来的时间，可以多喝杯茶，早些下班每天都是星期五下午！Firday~。')
  expect(source).toContain('建议邮箱')
  expect(source).toContain('联系人:吕文博 317915518@qq.com 请注明来意或需求。')
})
```

- [ ] **Step 2: Add app title/version assertions**

```ts
it('contains updated toolbar brand and fallback version', () => {
  const toolbarSource = readFileSync(toolbarPath, 'utf8')
  const viteSource = readFileSync(viteConfigPath, 'utf8')

  expect(toolbarSource).toContain('Friday·公文排版')
  expect(viteSource).toContain("v2026.8_LvWB")
})
```

- [ ] **Step 3: Run copy tests to verify failure**

Run: `npm exec vitest run src/utils/__tests__/settingsRemarks.test.ts`

Expected: FAIL because old copy still says `公文排版工具`, `v2026.7.29-LvWenbo`, `一些备注`, `开发初衷`, and `问题邮箱`.

- [ ] **Step 4: Update UI copy**

Change `Toolbar.tsx`:

```tsx
<h1 className="toolbar-title">Friday·公文排版</h1>
```

Change `vite.config.ts`:

```ts
const appVersion = process.env.APP_VERSION?.trim() || 'v2026.8_LvWB'
```

Change `SettingsModal.tsx`:

```tsx
const REMARKS_INFO = {
  contactName: '吕文博',
  contactEmail: '317915518@qq.com',
  contactLine: '联系人:吕文博 317915518@qq.com 请注明来意或需求。',
}
```

```tsx
关于&建议
```

```tsx
<div className="settings-info-item">
  <span className="settings-info-label">设计初衷</span>
  <p className="settings-info-text settings-info-text--indent">
    设计本工具，是为了方便大家办公，减少重复劳动，提高工作效率。<br />
    节省出来的时间，可以多喝杯茶，早些下班每天都是星期五下午！Firday~。
  </p>
</div>
```

```tsx
<div className="settings-info-item settings-info-contact settings-info-contact--line">
  <span className="settings-info-label">建议邮箱</span>
  <span className="settings-info-text">
    联系人:吕文博{' '}
    <a className="settings-info-link" href={`mailto:${REMARKS_INFO.contactEmail}`}>
      {REMARKS_INFO.contactEmail}
    </a>{' '}
    请注明来意或需求。
  </span>
</div>
```

Change `SettingsModal.css`:

```css
.settings-info-text--indent {
  text-indent: 2em;
}

.settings-info-contact--line {
  max-width: none;
}
```

- [ ] **Step 5: Run copy tests to verify pass**

Run: `npm exec vitest run src/utils/__tests__/settingsRemarks.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit if git is available**

```bash
git add src/components/Toolbar/Toolbar.tsx vite.config.ts src/components/SettingsModal/SettingsModal.tsx src/components/SettingsModal/SettingsModal.css src/utils/__tests__/settingsRemarks.test.ts
git commit -m "chore: update app copy"
```

---

### Task 2: Markdown Rich Text Types And Inline Parser

**Files:**
- Modify: `src/types/ast.ts`
- Create: `src/utils/markdownRichText.ts`
- Test: `src/utils/__tests__/markdownRichText.test.ts`

**Interfaces:**
- Produces:
  - `export type InlineStyle = { bold?: boolean; italics?: boolean; strike?: boolean; underline?: boolean; code?: boolean; link?: string }`
  - `export interface InlineRun extends InlineStyle { text: string }`
  - `export function parseInlineMarkdown(input: string): InlineRun[]`
  - `export function inlineRunsToText(runs: readonly InlineRun[]): string`

- [ ] **Step 1: Write failing inline parser tests**

```ts
it('parses stable inline markdown styles', () => {
  expect(parseInlineMarkdown('这是**加粗**、*斜体*、~~删除~~、<u>下划线</u>、`code`。')).toEqual([
    { text: '这是' },
    { text: '加粗', bold: true },
    { text: '、' },
    { text: '斜体', italics: true },
    { text: '、' },
    { text: '删除', strike: true },
    { text: '、' },
    { text: '下划线', underline: true },
    { text: '、' },
    { text: 'code', code: true },
    { text: '。' },
  ])
})

it('parses links and drops markdown title display', () => {
  expect(parseInlineMarkdown('[预约](https://example.com \"需提前预约\")')).toEqual([
    { text: '预约', link: 'https://example.com' },
  ])
})

it('keeps malformed markdown as text', () => {
  expect(inlineRunsToText(parseInlineMarkdown('**未闭合'))).toBe('**未闭合')
})
```

- [ ] **Step 2: Run inline parser tests to verify failure**

Run: `npm exec vitest run src/utils/__tests__/markdownRichText.test.ts`

Expected: FAIL because `markdownRichText.ts` does not exist.

- [ ] **Step 3: Add AST rich text types**

```ts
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
  lineNumber: number
  richContent?: InlineRun[]
}
```

- [ ] **Step 4: Implement `parseInlineMarkdown`**

Implement a single-pass scanner that:

- Treats backtick code spans as highest priority.
- Parses links with `/^\[([^\]]+)\]\((\S+)(?:\s+\"[^\"]*\")?\)/`.
- Parses paired `**`, `__`, `*`, `_`, and `~~` only when a closing marker exists.
- Parses `<u>...</u>` only when a closing tag exists.
- Recursively parses nested content and merges style flags onto child runs.
- Pushes unmatched markers as plain text.

- [ ] **Step 5: Run inline parser tests to verify pass**

Run: `npm exec vitest run src/utils/__tests__/markdownRichText.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit if git is available**

```bash
git add src/types/ast.ts src/utils/markdownRichText.ts src/utils/__tests__/markdownRichText.test.ts
git commit -m "feat: parse markdown inline styles"
```

---

### Task 3: Markdown Block Parser And Public-Document Enrichment

**Files:**
- Modify: `src/types/ast.ts`
- Modify: `src/utils/markdownRichText.ts`
- Modify: `src/parser/parser.ts`
- Modify: `src/parser/index.ts`
- Modify: `src/hooks/useDocumentParser.ts`
- Test: `src/parser/__tests__/parser.test.ts`
- Test: `src/utils/__tests__/inputFormatNormalizer.test.ts`

**Interfaces:**
- Consumes: `parseInlineMarkdown(input: string): InlineRun[]`.
- Produces:
  - `MarkdownTableNode`, `MarkdownListNode`, and `CodeBlockNode` types in `ast.ts`.
  - `export function parseGongwenMarkdown(text: string): GongwenAST`.
  - `export function stripMarkdownBlockSyntax(text: string): string`.

- [ ] **Step 1: Write failing parser compatibility tests**

```ts
it('preserves markdown heading text for public-document heading detection', () => {
  const ast = parseGongwenMarkdown(['# 关于做好工作的通知', '', '## 一、总体要求', '这是**重点**内容。'].join('\n'))

  expect(ast.title?.content).toBe('关于做好工作的通知')
  expect(ast.title?.richContent?.[0]).toEqual({ text: '关于做好工作的通知' })
  expect(ast.body[0].type).toBe(NodeType.HEADING_1)
  expect(ast.body[0].content).toBe('一、总体要求')
  expect(ast.body[1].content).toBe('这是重点内容。')
  expect(ast.body[1].richContent).toContainEqual({ text: '重点', bold: true })
})

it('creates markdown list, table, and code block nodes', () => {
  const ast = parseGongwenMarkdown([
    '标题',
    '',
    '- [x] 已完成',
    '- [ ] 未完成',
    '',
    '| 项目 | 状态 |',
    '| :--- | ---: |',
    '| A | **完成** |',
    '',
    '```ts',
    'const a = 1',
    '```',
  ].join('\n'))

  expect(ast.body.some((node) => node.type === NodeType.MARKDOWN_LIST)).toBe(true)
  expect(ast.body.some((node) => node.type === NodeType.MARKDOWN_TABLE)).toBe(true)
  expect(ast.body.some((node) => node.type === NodeType.CODE_BLOCK)).toBe(true)
})
```

- [ ] **Step 2: Run parser tests to verify failure**

Run: `npm exec vitest run src/parser/__tests__/parser.test.ts`

Expected: FAIL because `parseGongwenMarkdown` and new node types do not exist.

- [ ] **Step 3: Add block node types**

```ts
MARKDOWN_HEADING = 'MARKDOWN_HEADING',
MARKDOWN_LIST = 'MARKDOWN_LIST',
MARKDOWN_TABLE = 'MARKDOWN_TABLE',
CODE_BLOCK = 'CODE_BLOCK',
```

Define:

```ts
export type MarkdownTableAlign = 'left' | 'center' | 'right'

export interface MarkdownListItem {
  content: string
  richContent: InlineRun[]
  orderedIndex?: number
  checked?: boolean
  level: number
}
```

- [ ] **Step 4: Implement block parsing**

Implement:

```ts
export function stripMarkdownBlockSyntax(text: string): string
export function parseMarkdownBlocks(text: string): MarkdownBlockParseResult
```

Rules:

- Strip `#` heading markers from line content but preserve the heading level in metadata.
- Convert list item markers to item records with `level`, `orderedIndex`, and `checked`.
- Detect pipe tables only when a header line is followed by a valid separator line.
- Parse table alignment from separator cells.
- Convert fenced code blocks to `CodeBlockNode` records.
- Expand `<details>`, `</details>`, and `<summary>...</summary>` by removing the tags and preserving inner text.
- Convert footnote definitions like `[^1]: 说明` to readable paragraphs like `[1] 说明`.

- [ ] **Step 5: Implement `parseGongwenMarkdown`**

Use plain text from `stripMarkdownBlockSyntax` for `parseGongwen`, then enrich matching nodes by line number and content. Insert table/list/code block nodes at their original positions, preserving `content` as readable plain text.

- [ ] **Step 6: Switch hook to Markdown-aware parser**

Change:

```ts
import { parseGongwenMarkdown } from '../parser'
```

```ts
return useMemo(() => parseGongwenMarkdown(text), [text])
```

- [ ] **Step 7: Run parser and normalizer tests**

Run: `npm exec vitest run src/parser/__tests__/parser.test.ts src/utils/__tests__/inputFormatNormalizer.test.ts`

Expected: PASS.

- [ ] **Step 8: Commit if git is available**

```bash
git add src/types/ast.ts src/utils/markdownRichText.ts src/parser/parser.ts src/parser/index.ts src/hooks/useDocumentParser.ts src/parser/__tests__/parser.test.ts src/utils/__tests__/inputFormatNormalizer.test.ts
git commit -m "feat: enrich gongwen ast with markdown blocks"
```

---

### Task 4: Live Preview Rendering

**Files:**
- Modify: `src/components/Preview/previewRenderers.tsx`
- Modify: `src/components/Preview/DocumentFlow.tsx`
- Modify: `src/components/Preview/A4Page.css`

**Interfaces:**
- Consumes: `InlineRun[]`, `MarkdownListNode`, `MarkdownTableNode`, `CodeBlockNode`.
- Produces:
  - `renderInlineRuns(runs, fallbackText, classNamePrefix?)`
  - `renderMarkdownList(node)`
  - `renderMarkdownTable(node)`
  - `renderCodeBlock(node)`

- [ ] **Step 1: Add render helpers**

Create `renderInlineRuns` in `previewRenderers.tsx`:

```tsx
export function renderInlineRuns(runs: readonly InlineRun[] | undefined, fallbackText: string): React.ReactNode {
  const source = runs && runs.length > 0 ? runs : [{ text: fallbackText }]
  return source.map((run, index) => {
    if (run.link) {
      return <a key={index} className="a4-md-link" href={run.link} target="_blank" rel="noreferrer">{run.text}</a>
    }
    return <span key={index} className={getInlineClassName(run)}>{run.text}</span>
  })
}
```

- [ ] **Step 2: Update heading and paragraph renderers**

When existing heading split functions create heading/body segments, preserve run styles by splitting rich runs at the first `。` boundary. If no rich content exists, keep current string behavior.

- [ ] **Step 3: Add block renderers**

Render list/table/code nodes with stable class names:

```tsx
<p className="a4-md-list-item">☑ {renderInlineRuns(item.richContent, item.content)}</p>
<table className="a4-md-table">...</table>
<pre className="a4-md-code-block"><code>{node.code}</code></pre>
```

- [ ] **Step 4: Dispatch new node types in `DocumentFlow`**

Add cases before ordinary paragraph rendering:

```tsx
if (node.type === NodeType.MARKDOWN_LIST) return renderMarkdownList(node as MarkdownListNode)
if (node.type === NodeType.MARKDOWN_TABLE) return renderMarkdownTable(node as MarkdownTableNode)
if (node.type === NodeType.CODE_BLOCK) return renderCodeBlock(node as CodeBlockNode)
```

- [ ] **Step 5: Add CSS**

Add compact styles:

```css
.a4-md-bold { font-weight: bold; }
.a4-md-italics { font-style: italic; }
.a4-md-strike { text-decoration: line-through; }
.a4-md-underline { text-decoration: underline; }
.a4-md-code { font-family: Consolas, 'Courier New', monospace; background: rgba(148, 163, 184, 0.16); padding: 0 2px; border-radius: 2px; }
.a4-md-link { color: #1d4ed8; text-decoration: underline; }
.a4-md-table { width: 100%; border-collapse: collapse; margin: var(--body-line-height, 29px) 0; font-family: var(--body-font); font-size: var(--body-size); line-height: var(--body-line-height); }
.a4-md-table th,
.a4-md-table td { border: 1px solid var(--border-subtle, #d1d5db); padding: 2px 6px; vertical-align: top; }
.a4-md-list-item { font-family: var(--body-font); font-size: var(--body-size); line-height: var(--body-line-height); margin: 0; padding-left: var(--body-indent, 2em); }
.a4-md-code-block { margin: var(--body-line-height, 29px) 0; white-space: pre-wrap; font-family: Consolas, 'Courier New', monospace; font-size: calc(var(--body-size, 16px) * 0.92); line-height: 1.55; }
```

- [ ] **Step 6: Run parser tests and build**

Run: `npm exec vitest run src/parser/__tests__/parser.test.ts`

Run: `npm run build`

Expected: PASS.

- [ ] **Step 7: Commit if git is available**

```bash
git add src/components/Preview/previewRenderers.tsx src/components/Preview/DocumentFlow.tsx src/components/Preview/A4Page.css
git commit -m "feat: render markdown formatting in preview"
```

---

### Task 5: Word Export Rendering

**Files:**
- Modify: `src/exporter/docxBuilder.ts`
- Test: `src/exporter/__tests__/docxBuilder.test.ts`

**Interfaces:**
- Consumes: enriched AST from Task 3.
- Produces DOCX paragraphs/tables with Markdown rich formatting.

- [ ] **Step 1: Write failing DOCX XML tests**

```ts
it('exports markdown inline styles to docx runs', async () => {
  const ast = parseGongwenMarkdown('标题\n\n这是**加粗**、*斜体*、~~删除~~、<u>下划线</u>、`code`。')
  const xml = await getDocumentXml(buildDocument(ast, DEFAULT_CONFIG))

  expect(xml).toContain('<w:b/>')
  expect(xml).toContain('<w:i/>')
  expect(xml).toContain('<w:strike/>')
  expect(xml).toContain('<w:u')
  expect(xml).toContain('Consolas')
})

it('exports markdown table and link relationships', async () => {
  const ast = parseGongwenMarkdown(['标题', '', '[官网](https://example.com)', '', '| 项目 | 状态 |', '| --- | ---: |', '| A | 完成 |'].join('\n'))
  const buffer = await Packer.toBuffer(buildDocument(ast, DEFAULT_CONFIG))
  const zip = await JSZip.loadAsync(buffer)
  const xml = await zip.file('word/document.xml')?.async('string')
  const rels = await zip.file('word/_rels/document.xml.rels')?.async('string')

  expect(xml).toContain('<w:tbl>')
  expect(xml).toContain('w:jc w:val="right"')
  expect(rels).toContain('https://example.com')
})
```

- [ ] **Step 2: Run DOCX tests to verify failure**

Run: `npm exec vitest run src/exporter/__tests__/docxBuilder.test.ts`

Expected: FAIL because exporter ignores rich content and new block nodes.

- [ ] **Step 3: Add inline DOCX conversion**

Implement:

```ts
function inlineRunsToDocxChildren(
  runs: readonly InlineRun[] | undefined,
  fallbackText: string,
  baseStyle: Partial<IRunOptions>,
): ParagraphChild[]
```

Rules:

- Plain text maps to `new TextRun({ ...baseStyle, text })`.
- `bold`, `italics`, `strike`, and `underline` map to `TextRun` properties.
- `code` overrides font to Consolas/Courier New and disables character spacing.
- `link` wraps text runs in `new ExternalHyperlink({ link, children })`.

- [ ] **Step 4: Update paragraph generation**

Use `inlineRunsToDocxChildren` in `nodeToParagraph` for non-heading paragraphs. For existing public-document headings, split rich runs at the first `。` and apply heading/body base styles to each side.

- [ ] **Step 5: Add block DOCX builders**

Implement:

```ts
function markdownListToParagraphs(node: MarkdownListNode, config: DocumentConfig, cache: BuildStyleCache): Paragraph[]
function markdownTableToTable(node: MarkdownTableNode, config: DocumentConfig, cache: BuildStyleCache): Table
function codeBlockToParagraphs(node: CodeBlockNode, config: DocumentConfig): Paragraph[]
```

Use text prefixes for lists:

```ts
const marker = item.checked === true ? '☑ ' : item.checked === false ? '☐ ' : node.ordered ? `${item.orderedIndex}. ` : '• '
```

- [ ] **Step 6: Dispatch block nodes in `buildDocument`**

Before attachment/signature special handling:

```ts
if (node.type === NodeType.MARKDOWN_LIST) {
  children.push(...markdownListToParagraphs(node as MarkdownListNode, config, cache))
  continue
}
```

Add equivalent branches for table and code block.

- [ ] **Step 7: Run DOCX tests**

Run: `npm exec vitest run src/exporter/__tests__/docxBuilder.test.ts`

Expected: PASS.

- [ ] **Step 8: Commit if git is available**

```bash
git add src/exporter/docxBuilder.ts src/exporter/__tests__/docxBuilder.test.ts
git commit -m "feat: export markdown formatting to word"
```

---

### Task 6: Full Regression And Build

**Files:**
- No source file changes expected unless verification exposes a defect.

**Interfaces:**
- Consumes all prior tasks.
- Produces verified build-ready app.

- [ ] **Step 1: Run focused Markdown and copy tests**

Run: `npm exec vitest run src/utils/__tests__/markdownRichText.test.ts src/parser/__tests__/parser.test.ts src/exporter/__tests__/docxBuilder.test.ts src/utils/__tests__/settingsRemarks.test.ts`

Expected: PASS.

- [ ] **Step 2: Run full test suite**

Run: `npm exec vitest run`

Expected: PASS.

- [ ] **Step 3: Run production build**

Run: `npm run build`

Expected: PASS.

- [ ] **Step 4: If build fails on existing unrelated warnings, fix only blocking errors**

Apply the smallest necessary patch in the file named by the error. Re-run `npm run build` until it passes or a non-local blocker is identified.

- [ ] **Step 5: Commit if git is available**

```bash
git add src docs/superpowers/plans/2026-07-30-markdown-word-preview-implementation.md docs/superpowers/specs/2026-07-30-markdown-word-preview-design.md vite.config.ts
git commit -m "feat: support markdown preview and word export"
```
