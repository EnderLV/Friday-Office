# Friday Document Compare Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a persistent Format/Compare mode switch and an offline side-by-side content comparison workspace for two DOCX or two XLSX files.

**Architecture:** Keep parsing and comparison logic in pure utility modules, use a reducer-backed comparison session for predictable state, and render Word and Excel differences through separate views. The toolbar owns global/common/mode action placement while `App` owns both independent workspaces so switching modes never loses data.

**Tech Stack:** React 19, TypeScript 5.9, Mammoth 1.11, `diff`, `exceljs`, Vitest 4, Vite single-file build

**Spec:** `docs/superpowers/specs/2026-08-26-document-compare-mode-design.md`

## Global Constraints

- DOCX and XLSX content comparison is fully offline and does not overwrite uploaded files.
- DOC/WPS/XLS files are rejected with explicit conversion guidance.
- Formatting differences are excluded.
- Word changes are aligned by paragraph and highlighted at character level.
- Excel changes compare sheet names, cell values, and formula text by address.
- The quality button remains stationary and available in both modes.
- Formatting mode state and comparison mode state remain independent.
- The final deliverable remains a single standalone HTML file.

---

### Task 1: Add Comparison Dependencies and Core Types

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`
- Create: `src/compare/compareTypes.ts`
- Create: `src/compare/fileKind.ts`
- Test: `src/compare/__tests__/fileKind.test.ts`

**Interfaces:**
- Produces: `CompareFileKind`, `CompareFileSide`, `ParsedWordDocument`, `ExcelWorkbookSnapshot`, `ComparisonSummary`, `detectCompareFileKind(fileName)`.
- Consumes: no earlier compare interfaces.

- [ ] **Step 1: Write the failing file-kind tests**

```ts
import { describe, expect, it } from 'vitest'
import { detectCompareFileKind } from '../fileKind'

describe('detectCompareFileKind', () => {
  it('accepts docx and xlsx and explains legacy formats', () => {
    expect(detectCompareFileKind('a.DOCX')).toEqual({ kind: 'word' })
    expect(detectCompareFileKind('a.xlsx')).toEqual({ kind: 'excel' })
    expect(detectCompareFileKind('a.doc')).toEqual({ kind: null, error: '请先将 .doc 文件另存为 .docx' })
    expect(detectCompareFileKind('a.xls')).toEqual({ kind: null, error: '请先将 .xls 文件另存为 .xlsx' })
  })
})
```

- [ ] **Step 2: Run the test and verify RED**

Run: `npx vitest run src/compare/__tests__/fileKind.test.ts`

Expected: FAIL because `fileKind.ts` does not exist.

- [ ] **Step 3: Install exact dependencies and implement types**

Run: `npm install diff@8.0.2 exceljs@4.4.0`

Implement `detectCompareFileKind` with lowercase final extensions and explicit errors for `.doc`, `.wps`, `.xls`, mixed or unknown formats. Define parsed models without storing library-specific workbook objects so views and tests remain independent of parsers.

- [ ] **Step 4: Run the test and verify GREEN**

Run: `npx vitest run src/compare/__tests__/fileKind.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit dependency and type changes**

```bash
git add gongwen-main/package.json gongwen-main/package-lock.json gongwen-main/src/compare
git commit -m "feat: define offline comparison file types"
```

### Task 2: Parse and Compare Word Content

**Files:**
- Create: `src/compare/wordCompare.ts`
- Test: `src/compare/__tests__/wordCompare.test.ts`
- Create: `src/compare/__tests__/fixtures.ts`

**Interfaces:**
- Consumes: `ParsedWordDocument` and the `diff` package.
- Produces: `parseWordFile(file)`, `compareWordDocuments(left, right)`, `WordDiffRow`, `WordDiffSegment`; test fixtures `wordDocument`, `excelWorkbookSnapshot`, `stateWithTwoWordFiles`, `changedWordResult`, and `changedExcelResult`.

- [ ] **Step 1: Write failing paragraph and character diff tests**

```ts
it('aligns replacement and insertion rows and marks changed characters', () => {
  const result = compareWordDocuments(
    { fileName: '原稿.docx', paragraphs: ['一、要求', '每月25日前报送。'] },
    { fileName: '修订稿.docx', paragraphs: ['一、要求', '每月20日前报送。', '新增保密要求。'] },
  )
  expect(result.summary.differences).toBe(2)
  expect(result.rows[1].leftSegments).toContainEqual({ text: '25', changed: true })
  expect(result.rows[1].rightSegments).toContainEqual({ text: '20', changed: true })
  expect(result.rows[2].type).toBe('added')
  expect(result.rows[2].leftText).toBeNull()
})
```

- [ ] **Step 2: Run the test and verify RED**

Run: `npx vitest run src/compare/__tests__/wordCompare.test.ts`

Expected: FAIL because Word comparison is absent.

- [ ] **Step 3: Implement DOCX parsing and two-stage diffing**

Use `mammoth.extractRawText` for parsing. Normalize CRLF to LF, preserve intentional empty paragraphs between non-empty paragraphs, and trim only terminal blank paragraphs. Use line/paragraph diff for row alignment, then `diffChars` for paired replacements. Assign stable row IDs from the aligned row index and type.

Create typed fixture builders in `src/compare/__tests__/fixtures.ts`:

```ts
export const wordDocument = (fileName: string, paragraphs: string[]): ParsedWordDocument => ({ fileName, paragraphs })

export const excelWorkbookSnapshot = (
  fileName: string,
  sheets: ExcelWorkbookSnapshot['sheets'],
): ExcelWorkbookSnapshot => ({ fileName, sheets })
```

Build `stateWithTwoWordFiles`, `changedWordResult`, and `changedExcelResult` from those two builders so later tests do not depend on undeclared helpers.

- [ ] **Step 4: Run Word tests and verify GREEN**

Run: `npx vitest run src/compare/__tests__/wordCompare.test.ts`

Expected: PASS for identical, added, removed, replaced, Chinese text, and empty paragraphs.

- [ ] **Step 5: Commit Word comparison**

```bash
git add gongwen-main/src/compare/wordCompare.ts gongwen-main/src/compare/__tests__/wordCompare.test.ts
git commit -m "feat: compare Word paragraphs and characters"
```

### Task 3: Parse and Compare Excel Content

**Files:**
- Create: `src/compare/excelCompare.ts`
- Test: `src/compare/__tests__/excelCompare.test.ts`

**Interfaces:**
- Consumes: `ExcelWorkbookSnapshot` and `exceljs`.
- Produces: `parseExcelFile(file)`, `parseExcelArrayBuffer(buffer, fileName)`, `compareExcelWorkbooks(left, right)`, `ExcelSheetDiff`.

- [ ] **Step 1: Write failing workbook comparison tests**

```ts
it('reports sheet, value, and formula differences by address', () => {
  const left = excelWorkbookSnapshot('原表.xlsx', [
    { name: '统计表', cells: { A1: { value: '部门' }, B2: { value: '12' }, C2: { value: '3', formula: 'SUM(A2:B2)' } } },
  ])
  const right = excelWorkbookSnapshot('修订表.xlsx', [
    { name: '统计表', cells: { A1: { value: '部门' }, B2: { value: '15' }, C2: { value: '3', formula: 'SUM(B2:B2)' } } },
    { name: '新增表', cells: { A1: { value: '说明' } } },
  ])
  const result = compareExcelWorkbooks(left, right)
  expect(result.summary.differences).toBe(3)
  expect(result.sheets.find((s) => s.name === '统计表')?.cells.map((c) => c.address)).toEqual(['B2', 'C2'])
  expect(result.sheets.find((s) => s.name === '新增表')?.type).toBe('added')
})
```

- [ ] **Step 2: Run the test and verify RED**

Run: `npx vitest run src/compare/__tests__/excelCompare.test.ts`

Expected: FAIL because Excel comparison is absent.

- [ ] **Step 3: Implement XLSX snapshots and address-based comparison**

Load buffers with `new ExcelJS.Workbook().xlsx.load(buffer)`. Convert dates to ISO-like display text, rich text to concatenated text, hyperlinks to visible text plus target, errors to their error code, and formulas to `{ formula, value }`. Store only populated cells. Compare the union of sheet names and cell addresses; ignore style, dimensions, and trailing empty cells.

- [ ] **Step 4: Run Excel tests and verify GREEN**

Run: `npx vitest run src/compare/__tests__/excelCompare.test.ts`

Expected: PASS for value, formula, sheet, and empty-cell cases.

- [ ] **Step 5: Commit Excel comparison**

```bash
git add gongwen-main/src/compare/excelCompare.ts gongwen-main/src/compare/__tests__/excelCompare.test.ts
git commit -m "feat: compare Excel sheets and cells"
```

### Task 4: Build the Comparison Session Reducer

**Files:**
- Create: `src/compare/comparisonSession.ts`
- Test: `src/compare/__tests__/comparisonSession.test.ts`

**Interfaces:**
- Consumes: parsed Word/Excel models and comparison results.
- Produces: `ComparisonSessionState`, `comparisonSessionReducer`, `initialComparisonSession`, action types for select, load, fail, swap, clear, compare, and update working copy.

- [ ] **Step 1: Write failing state-transition tests**

```ts
it('swaps files and clears comparison without touching formatting state', () => {
  const loaded = stateWithTwoWordFiles()
  const swapped = comparisonSessionReducer(loaded, { type: 'swap' })
  expect(swapped.left.fileName).toBe('right.docx')
  expect(swapped.right.fileName).toBe('left.docx')
  expect(swapped.result).toBeNull()
  expect(comparisonSessionReducer(swapped, { type: 'clear' })).toEqual(initialComparisonSession)
})
```

- [ ] **Step 2: Run the test and verify RED**

Run: `npx vitest run src/compare/__tests__/comparisonSession.test.ts`

Expected: FAIL because the reducer does not exist.

- [ ] **Step 3: Implement immutable reducer transitions**

Keep loading and parsing errors per side. Reject comparison when kinds differ. Preserve original parsed data and mutable working copies separately so quality fixes can be undone without rereading files.

- [ ] **Step 4: Run reducer tests and verify GREEN**

Run: `npx vitest run src/compare/__tests__/comparisonSession.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit reducer**

```bash
git add gongwen-main/src/compare/comparisonSession.ts gongwen-main/src/compare/__tests__/comparisonSession.test.ts
git commit -m "feat: manage comparison session state"
```

### Task 5: Add the Mode Switch and Contextual Toolbar

**Files:**
- Create: `src/components/Toolbar/AppModeSwitch.tsx`
- Modify: `src/components/Toolbar/Toolbar.tsx`
- Modify: `src/components/Toolbar/Toolbar.css`
- Create: `src/components/Toolbar/Toolbar.test.tsx`
- Modify: `src/App.tsx`
- Modify: `src/App.css`

**Interfaces:**
- Consumes: `AppMode = 'format' | 'compare'`, comparison summary and callbacks.
- Produces: `AppModeSwitch`, contextual toolbar actions, persisted `docx-app-mode` state.

- [ ] **Step 1: Write failing toolbar-mode tests**

```ts
import { renderToStaticMarkup } from 'react-dom/server'

const baseToolbarProps = {
  ast: { title: null, body: [] },
  onExport: () => undefined,
  onClear: () => undefined,
  onImport: () => undefined,
  qualityIssueCount: 0,
  onQualityCheck: () => undefined,
  inputFormatPreference: 'auto' as const,
  onInputFormatPreferenceChange: () => undefined,
  themeMode: 'light' as const,
  onThemeModeChange: () => undefined,
  onModeChange: () => undefined,
  comparisonDifferenceCount: 7,
  onRecompare: () => undefined,
}

const renderToolbar = (mode: 'format' | 'compare') => renderToStaticMarkup(
  <Toolbar {...baseToolbarProps} mode={mode} />,
)

it('shows only formatting actions in format mode', () => {
  const json = renderToolbar('format')
  expect(json).toContain('识别')
  expect(json).toContain('导入')
  expect(json).toContain('导出 Word')
  expect(json).not.toContain('重新比对')
})

it('keeps quality check and shows only compare actions in compare mode', () => {
  const json = renderToolbar('compare')
  expect(json).toContain('规范检查')
  expect(json).toContain('重新比对')
  expect(json).not.toContain('导出 Word')
  expect(json).not.toContain('设置')
})
```

- [ ] **Step 2: Run toolbar tests and verify RED**

Run: `npx vitest run src/components/Toolbar/Toolbar.test.tsx`

Expected: FAIL because mode props and switch are absent.

- [ ] **Step 3: Implement stationary common actions and animated mode actions**

Place the capsule at the far left, retain theme/brand/AI and the quality button, then crossfade only the right contextual group. Use a CSS pseudo-element or child indicator translated by 100%; honor `prefers-reduced-motion`. In `App`, render existing editor/preview only for format mode and comparison workspace only for compare mode, without unmounting state owners.

- [ ] **Step 4: Run tests and verify GREEN**

Run: `npx vitest run src/components/Toolbar/Toolbar.test.tsx src/components/Toolbar/aiShortcuts.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit mode toolbar**

```bash
git add gongwen-main/src/App.tsx gongwen-main/src/App.css gongwen-main/src/components/Toolbar
git commit -m "feat: add formatting and comparison modes"
```

### Task 6: Render the Word and Excel Comparison Workspace

**Files:**
- Create: `src/components/CompareWorkspace/CompareWorkspace.tsx`
- Create: `src/components/CompareWorkspace/CompareWorkspace.css`
- Create: `src/components/CompareWorkspace/FilePickerPane.tsx`
- Create: `src/components/CompareWorkspace/WordDiffView.tsx`
- Create: `src/components/CompareWorkspace/ExcelDiffView.tsx`
- Create: `src/components/CompareWorkspace/CompareWorkspace.test.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: comparison session state/actions and Task 2/3 result types.
- Produces: file selection, replace, swap, only-differences, expand-all, sheet tabs, and side-by-side views.

- [ ] **Step 1: Write failing static rendering tests**

```ts
it('renders aligned red Word changes on both sides', () => {
  const json = JSON.stringify(WordDiffView({ result: changedWordResult(), onlyDifferences: false }))
  expect(json).toContain('compare-change-text')
  expect(json).toContain('每月25日前')
  expect(json).toContain('每月20日前')
})

it('renders Excel sheet tabs and changed cells', () => {
  const json = JSON.stringify(ExcelDiffView({ result: changedExcelResult(), activeSheet: '统计表' }))
  expect(json).toContain('统计表')
  expect(json).toContain('B2')
  expect(json).toContain('compare-cell--changed')
})
```

- [ ] **Step 2: Run the component tests and verify RED**

Run: `npx vitest run src/components/CompareWorkspace/CompareWorkspace.test.tsx`

Expected: FAIL because the comparison components do not exist.

- [ ] **Step 3: Implement the workspace and file loading flow**

Use native file inputs accepting `.docx,.xlsx,.doc,.wps,.xls`. Parse after selection, show independent loading/error states, compare automatically after both compatible sides load, and expose explicit swap/clear/recompare callbacks to `App` for toolbar actions. Keep file controls inside the workspace.

- [ ] **Step 4: Implement aligned views and controls**

Render Word rows in a shared row grid so null counterparts occupy the same vertical slot. Render Excel cells in semantic tables with sheet tabs. Add “仅看差异”, “展开全部”, and synchronized scroll enabled by default with a checkbox to disable it. Use red text plus pale red background and a shape cue so color is not the only signal.

- [ ] **Step 5: Run component, reducer, and comparison tests and verify GREEN**

Run: `npx vitest run src/components/CompareWorkspace/CompareWorkspace.test.tsx src/compare/__tests__`

Expected: PASS.

- [ ] **Step 6: Commit comparison workspace**

```bash
git add gongwen-main/src/components/CompareWorkspace gongwen-main/src/App.tsx
git commit -m "feat: render side-by-side file comparisons"
```

### Task 7: Integrate Quality Checks with Comparison Sources

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/components/Toolbar/Toolbar.tsx`
- Modify: `src/components/QualityPanel/QualityPanel.tsx`
- Modify: `src/components/QualityPanel/QualityPanel.test.tsx`
- Modify: `src/compare/comparisonSession.ts`
- Modify: `src/compare/__tests__/comparisonSession.test.ts`
- Create: `src/compare/comparisonQuality.ts`
- Test: `src/compare/__tests__/comparisonQuality.test.ts`

**Interfaces:**
- Consumes: `analyzeQualitySources`, compare working copies, and comparison actions.
- Produces: `ComparisonQualityTarget = 'left' | 'right' | 'both'`, `comparisonQualitySources(state, target)`, `applyComparisonQualityIssue(state, issue)`, source-labeled findings, and recompare-after-apply behavior.

- [ ] **Step 1: Write failing target and recompare tests**

```ts
it('checks both comparison sources and applies a fix only to the selected side', () => {
  const sources = comparisonQualitySources(stateWithTwoWordFiles(), 'both')
  const result = analyzeQualitySources(sources)
  const rightIssue = result.issues.find((i) => i.sourceId === 'right')!
  const next = applyComparisonQualityIssue(stateWithTwoWordFiles(), rightIssue)
  expect(next.right.workingCopy.paragraphs.join('\n')).toContain('登录')
  expect(next.left.workingCopy.paragraphs.join('\n')).toContain('登陆')
  expect(next.result).not.toBeNull()
})
```

- [ ] **Step 2: Run focused tests and verify RED**

Run: `npx vitest run src/compare/__tests__/comparisonQuality.test.ts src/components/QualityPanel/QualityPanel.test.tsx`

Expected: FAIL because compare quality targets and working-copy updates are absent.

- [ ] **Step 3: Implement quality target selection**

In compare mode, make the stationary quality button a split control or open a compact target menu with “原文件 / 对比文件 / 两侧文件”. Convert Word paragraphs and Excel text cells into `QualityTextSource` entries with labels. Prefix issue IDs by side and paragraph/cell identity.

- [ ] **Step 4: Implement apply and undo against working copies**

Route issue updates through the comparison reducer, update only the referenced paragraph or cell, and immediately recompute the comparison result. Keep original parsed copies unchanged. Action notices must use `原文件 · 第 N 行` or `对比文件 · Sheet!A1`.

- [ ] **Step 5: Run integration tests and verify GREEN**

Run: `npx vitest run src/compare/__tests__/comparisonQuality.test.ts src/components/QualityPanel/QualityPanel.test.tsx src/utils/__tests__/qualitySources.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit shared quality integration**

```bash
git add gongwen-main/src/App.tsx gongwen-main/src/components/Toolbar gongwen-main/src/components/QualityPanel gongwen-main/src/compare
git commit -m "feat: check quality in both comparison files"
```

### Task 8: Verify Themes, Responsiveness, and Standalone Packaging

**Files:**
- None; this task verifies the files changed by Tasks 1 through 7.

**Interfaces:**
- Consumes: Tasks 1 through 7 and the completed quality-engine plan.
- Produces: the final standalone application.

- [ ] **Step 1: Run all automated checks**

Run: `npx vitest run`

Expected: all tests pass.

Run: `npm run lint`

Expected: exit code 0.

Run: `npm run build`

Expected: exit code 0.

- [ ] **Step 2: Start the development server**

Run: `npm run dev -- --host 127.0.0.1`

Expected: Vite prints an available local URL and remains running for browser checks.

- [ ] **Step 3: Perform browser checks**

At desktop and narrow widths, inspect light, dark, and paper themes. Verify the capsule does not resize the toolbar, no text overlaps, file names truncate, both diff panes align, changed text is readable, and mode-specific controls never appear in the wrong mode. Exercise DOCX and XLSX samples containing additions, deletions, replacements, formulas, multiple sheets, and quality issues.

- [ ] **Step 4: Build the standalone HTML**

Run: `npm run build:single`

Expected: `dist/Friday-gongwen-v2026.8.24@LvWB.html` exists and opens without a server.

- [ ] **Step 5: Check offline asset closure**

Run: `rg -n "<script[^>]+src=|<link[^>]+href=" dist/Friday-gongwen-v2026.8.24@LvWB.html`

Expected: no external or relative runtime script/style assets.
