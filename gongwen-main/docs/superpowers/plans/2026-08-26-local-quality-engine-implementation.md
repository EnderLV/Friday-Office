# Friday Local Quality Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expand the offline quality checker into nine filterable rule categories and add source-aware suspected-character checks without changing the existing apply, ignore, and undo contract.

**Architecture:** Move rule data into focused modules and keep `qualityCheck.ts` as the deterministic orchestration layer. Extend `QualityIssue` with rule and source metadata, then keep category selection controlled by `App` so `QualityPanel` remains directly testable as a pure component.

**Tech Stack:** React 19, TypeScript 5.9, Vitest 4, existing Vite single-file build

**Spec:** `docs/superpowers/specs/2026-08-26-local-quality-engine-design.md`

## Global Constraints

- All checks run offline and are bundled into the standalone HTML.
- Context remains exactly 10 Unicode characters before and after the issue.
- Suspected typo rules are low risk and never participate in bulk safe fixes.
- Every visible issue keeps the vertical Apply, Ignore, Undo controls.
- Rule matches must not make unconditional single-character replacements for 的/地/得、在/再、做/作.
- Existing quality-check behavior and tests must remain compatible.

---

### Task 1: Define Rule Types and Curated Corpora

**Files:**
- Create: `src/utils/qualityRules/types.ts`
- Create: `src/utils/qualityRules/lexicalRules.ts`
- Create: `src/utils/qualityRules/confusionRules.ts`
- Create: `src/utils/qualityRules/sensitiveRules.ts`
- Create: `src/utils/qualityRules/punctuationRules.ts`
- Create: `src/utils/qualityRules/uncommonRules.ts`
- Create: `src/utils/qualityRules/repetitionRules.ts`
- Test: `src/utils/__tests__/qualityRules.test.ts`

**Interfaces:**
- Produces: `QualityIssueCategory`, `TextRule`, `SensitiveRule`, `ConfusionRule`, `PUNCTUATION_PAIRS`, `HALFWIDTH_PUNCTUATION`, `REPETITION_ALLOWLIST`.
- Consumes: no production interfaces.

- [ ] **Step 1: Write the failing corpus test**

```ts
import { describe, expect, it } from 'vitest'
import { LEXICAL_RULES } from '../qualityRules/lexicalRules'
import { CONFUSION_RULES } from '../qualityRules/confusionRules'
import { SENSITIVE_RULES } from '../qualityRules/sensitiveRules'
import { UNCOMMON_RULES } from '../qualityRules/uncommonRules'

describe('quality rule corpus', () => {
  it('contains distinct curated rules for every requested lexical category', () => {
    expect(LEXICAL_RULES.filter((r) => r.category === 'typo').length).toBeGreaterThanOrEqual(60)
    expect(LEXICAL_RULES.filter((r) => r.category === 'idiom').length).toBeGreaterThanOrEqual(30)
    expect(LEXICAL_RULES.filter((r) => r.category === 'collocation').length).toBeGreaterThanOrEqual(30)
    expect(CONFUSION_RULES.length).toBeGreaterThanOrEqual(40)
    expect(SENSITIVE_RULES.length).toBeGreaterThanOrEqual(20)
    expect(UNCOMMON_RULES.length).toBeGreaterThanOrEqual(20)
    const ids = [...LEXICAL_RULES, ...CONFUSION_RULES, ...SENSITIVE_RULES, ...UNCOMMON_RULES].map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
```

- [ ] **Step 2: Run the test and verify RED**

Run: `npx vitest run src/utils/__tests__/qualityRules.test.ts`

Expected: FAIL because the `qualityRules` modules do not exist.

- [ ] **Step 3: Add exact typed rule contracts and corpora**

```ts
export type QualityIssueCategory =
  | 'sensitive' | 'typo' | 'idiom' | 'collocation' | 'suspectedTypo'
  | 'punctuation' | 'uncommon' | 'repetition' | 'spacing'

export interface TextRule {
  id: string
  term: string
  replacement: string
  suggestion: string
  category: Exclude<QualityIssueCategory, 'punctuation' | 'repetition' | 'spacing'>
  severity: 'high' | 'medium' | 'low'
  safeFixable: boolean
  message: string
}
```

Populate the corpora with public-language, office-document examples. Use full wrong phrases for ambiguous characters, including `部署工作`, `截至目前`, `再接再厉`, `按部就班`, and contextual suspected forms. Do not include political stance classification or automatic content censorship; sensitive rules cover circulation, secrecy, credentials, and personal-data reminders.

- [ ] **Step 4: Run the corpus test and verify GREEN**

Run: `npx vitest run src/utils/__tests__/qualityRules.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit the rule modules**

```bash
git add gongwen-main/src/utils/qualityRules gongwen-main/src/utils/__tests__/qualityRules.test.ts
git commit -m "feat: expand offline quality rule corpus"
```

### Task 2: Extend the Deterministic Analyzer

**Files:**
- Modify: `src/utils/qualityCheck.ts`
- Modify: `src/utils/__tests__/qualityCheck.test.ts`

**Interfaces:**
- Consumes: all Task 1 rule exports.
- Produces: extended `QualityIssue`, `QualityCategorySummary`, `analyzeDocumentQuality(text, source?)`, and existing apply/undo helpers.

- [ ] **Step 1: Add failing category, priority, and suspicion tests**

```ts
it('classifies explicit errors separately from suspected confusion errors', () => {
  const result = analyzeDocumentQuality('请再接再励，并按装设备，避免一科大树式重复投入。')
  expect(result.issues.map((i) => [i.category, i.excerpt, i.suggestion])).toEqual([
    ['idiom', '再接再励', '再接再厉'],
    ['typo', '按装', '安装'],
    ['suspectedTypo', '一科大树', '疑似“一棵大树”'],
  ])
  expect(result.issues.at(-1)?.safeFixable).toBe(false)
})

it('keeps only the longest highest-priority overlap', () => {
  const result = analyzeDocumentQuality('截止目前已完成。')
  expect(result.issues.filter((i) => i.startOffset === 0)).toHaveLength(1)
  expect(result.issues[0].excerpt).toBe('截止目前')
})
```

- [ ] **Step 2: Run the focused tests and verify RED**

Run: `npx vitest run src/utils/__tests__/qualityCheck.test.ts`

Expected: FAIL because the new categories and overlap resolution are absent.

- [ ] **Step 3: Implement source-aware rule matching and overlap resolution**

```ts
export interface QualitySource {
  id: string
  label: string
  locationLabel?: string
}

export interface QualityIssue {
  ruleId: string
  sourceId: string
  sourceLabel: string
  locationLabel?: string
  // retain all existing fields
}

export function analyzeDocumentQuality(text: string, source: QualitySource = {
  id: 'editor',
  label: '编辑正文',
}): QualityCheckResult
```

Collect candidates, sort by start offset, descending match length, then category priority. Reject an overlapping candidate once a higher-priority range has been accepted. Preserve the existing issue ID stability by prefixing IDs with `source.id` and `rule.id`.

- [ ] **Step 4: Run existing and new analyzer tests and verify GREEN**

Run: `npx vitest run src/utils/__tests__/qualityCheck.test.ts src/utils/__tests__/qualityRules.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit analyzer changes**

```bash
git add gongwen-main/src/utils/qualityCheck.ts gongwen-main/src/utils/__tests__/qualityCheck.test.ts
git commit -m "feat: classify and deduplicate quality findings"
```

### Task 3: Add Paired Punctuation, Repetition, and Protected Markdown Ranges

**Files:**
- Modify: `src/utils/qualityCheck.ts`
- Modify: `src/utils/__tests__/qualityCheck.test.ts`

**Interfaces:**
- Consumes: `PUNCTUATION_PAIRS`, `HALFWIDTH_PUNCTUATION`, `REPETITION_ALLOWLIST`.
- Produces: punctuation and repetition issues through `analyzeDocumentQuality`.

- [ ] **Step 1: Write failing structural-rule tests**

```ts
it('reports unclosed paired punctuation across lines', () => {
  const result = analyzeDocumentQuality('根据《管理办法\n开展工作。')
  expect(result.issues).toContainEqual(expect.objectContaining({
    category: 'punctuation',
    excerpt: '《',
    message: '标点未闭合',
  }))
})

it('ignores halfwidth punctuation inside markdown code and link URLs', () => {
  const result = analyzeDocumentQuality('执行 `fn(a,b)`，访问 [系统](https://a.example/x?q=1,2)。')
  expect(result.issues.filter((i) => i.message === '半角标点')).toHaveLength(0)
})

it('reports accidental repetition but allows conventional reduplication', () => {
  const result = analyzeDocumentQuality('各部门要要及时办理，人人负责。')
  expect(result.issues.filter((i) => i.category === 'repetition').map((i) => i.excerpt)).toEqual(['要要'])
})
```

- [ ] **Step 2: Run the focused test and verify RED**

Run: `npx vitest run src/utils/__tests__/qualityCheck.test.ts`

Expected: FAIL on paired punctuation, protected ranges, and repetition.

- [ ] **Step 3: Implement protected ranges, stack pairing, and bounded repetition detection**

Build protected offset ranges for inline code and Markdown URL targets before scanning. Use a stack entry `{ opener, offset, lineNumber }` for paired punctuation. Detect repeated CJK characters and 2-to-6-character phrases with bounded regular expressions, then discard allowlisted matches.

- [ ] **Step 4: Run tests and verify GREEN**

Run: `npx vitest run src/utils/__tests__/qualityCheck.test.ts`

Expected: PASS with no regex timeout.

- [ ] **Step 5: Commit structural checks**

```bash
git add gongwen-main/src/utils/qualityCheck.ts gongwen-main/src/utils/__tests__/qualityCheck.test.ts
git commit -m "feat: check paired punctuation and repetition"
```

### Task 4: Add Multi-Source Analysis Helpers

**Files:**
- Create: `src/utils/qualitySources.ts`
- Test: `src/utils/__tests__/qualitySources.test.ts`

**Interfaces:**
- Consumes: `analyzeDocumentQuality` and `QualityIssue`.
- Produces: `QualityTextSource`, `analyzeQualitySources(sources)`, `applyIssueToSource(sources, issue)`, `undoIssueInSource(sources, fix)`.

- [ ] **Step 1: Write failing multi-source tests**

```ts
it('keeps identical issues distinct across two sources', () => {
  const result = analyzeQualitySources([
    { id: 'left', label: '原文件', locationLabel: '第 1 行', text: '请登陆系统。' },
    { id: 'right', label: '对比文件', locationLabel: 'Sheet1!A1', text: '请登陆系统。' },
  ])
  expect(result.issues.map((i) => i.sourceLabel)).toEqual(['原文件', '对比文件'])
  expect(new Set(result.issues.map((i) => i.id)).size).toBe(2)
})
```

- [ ] **Step 2: Run the focused test and verify RED**

Run: `npx vitest run src/utils/__tests__/qualitySources.test.ts`

Expected: FAIL because the helper does not exist.

- [ ] **Step 3: Implement immutable source updates**

```ts
export interface QualityTextSource {
  id: string
  label: string
  locationLabel?: string
  text: string
}

export function analyzeQualitySources(sources: readonly QualityTextSource[]): QualityCheckResult
```

Aggregate source results and call `summarizeQualityIssues` once. Applying and undoing must return a new source array and identify the changed source ID.

- [ ] **Step 4: Run tests and verify GREEN**

Run: `npx vitest run src/utils/__tests__/qualitySources.test.ts src/utils/__tests__/qualityCheck.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit source helpers**

```bash
git add gongwen-main/src/utils/qualitySources.ts gongwen-main/src/utils/__tests__/qualitySources.test.ts
git commit -m "feat: support source-aware quality checks"
```

### Task 5: Add Category Filters to the Quality Panel

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/components/QualityPanel/QualityPanel.tsx`
- Modify: `src/components/QualityPanel/QualityPanel.css`
- Modify: `src/components/QualityPanel/QualityPanel.test.tsx`

**Interfaces:**
- Consumes: extended `QualityIssueCategory` and `QualityCheckResult`.
- Produces: controlled `activeCategory` and `onCategoryChange` panel props.

- [ ] **Step 1: Add failing rendering and filtering tests**

```ts
it('renders all category filters with counts and only selected issues', () => {
  const result = analyzeDocumentQuality('请再接再励并按装设备,内部资料。')
  const rendered = QualityPanel({
    result,
    activeCategory: 'idiom',
    onCategoryChange: () => undefined,
    appliedFixes: [], actionNotice: null,
    onClose: () => undefined, onApplySafeFixes: () => undefined,
    onApplyIssue: () => undefined, onIgnoreIssue: () => undefined,
    onUndoFix: () => undefined,
  })
  const json = JSON.stringify(rendered)
  expect(json).toContain('成语')
  expect(json).toContain('再接再励')
  expect(json).not.toContain('按装')
})
```

- [ ] **Step 2: Run the component test and verify RED**

Run: `npx vitest run src/components/QualityPanel/QualityPanel.test.tsx`

Expected: FAIL because category props and filter controls are absent.

- [ ] **Step 3: Implement controlled filters and source labels**

Add `activeQualityCategory` state to `App`, reset it to `all` when a new check target opens, and render a wrapping filter row above the safe-fix row. Filter `issues` only for list rendering; retain the unfiltered summary at the top. Show `sourceLabel` and `locationLabel ?? 第 N 行` in item headers and action notices.

- [ ] **Step 4: Run component and utility tests and verify GREEN**

Run: `npx vitest run src/components/QualityPanel/QualityPanel.test.tsx src/utils/__tests__/qualityCheck.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit panel filters**

```bash
git add gongwen-main/src/App.tsx gongwen-main/src/components/QualityPanel
git commit -m "feat: filter quality findings by category"
```

### Task 6: Verify the Offline Quality Deliverable

**Files:**
- None; this task verifies the files changed by Tasks 1 through 5.

**Interfaces:**
- Consumes: Tasks 1 through 5.
- Produces: a verified quality-engine increment.

- [ ] **Step 1: Run the complete test suite**

Run: `npx vitest run`

Expected: all tests pass.

- [ ] **Step 2: Run lint and production build**

Run: `npm run lint`

Expected: exit code 0.

Run: `npm run build`

Expected: exit code 0.

- [ ] **Step 3: Build and inspect the standalone HTML**

Run: `npm run build:single`

Expected: `dist/Friday-gongwen-v2026.8.24@LvWB.html` exists.

Run: `rg -n "<script[^>]+src=|<link[^>]+href=|https?://" dist/Friday-gongwen-v2026.8.24@LvWB.html`

Expected: no external runtime script or stylesheet references; AI shortcut URLs may appear only as ordinary anchor targets.
