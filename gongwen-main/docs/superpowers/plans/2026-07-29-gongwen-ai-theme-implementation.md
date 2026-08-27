# Gongwen AI Format, Theme, Remark, and Logo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add theme modes, AI/Markdown input normalization, revised remarks, logo assets, new version branding, and heading line-spacing controls while preserving the original editor text.

**Architecture:** Keep the editor source text untouched and add a pure normalization layer before `sanitizeText` and `parseGongwen`. Extend existing document config types so preview, pagination, and DOCX export share the same h1/h2 line-spacing values. Implement UI changes in the existing toolbar/settings components and use `public` assets for logo and HTML icons.

**Tech Stack:** React 19, TypeScript, Vite 7, Vitest, docx, CSS modules by component CSS files.

## Global Constraints

- Keep the project as a no-backend frontend tool.
- Keep `npm run build:single` generating an independent HTML file for sharing.
- Preserve the user's original editor text; normalization affects preview and export only.
- Default version string is exactly `v2026.7.29-LvWenbo`.
- Problem email is exactly `317915518@outlook.com`.
- Remove donation QR codes, GitHub/Releases links, and the "下载离线版" button from the settings footer.
- Use `D:\Code\公文排版助手\公文排版LOGO.png` as the app logo source.
- Current environment may not have `git`; if `git` is unavailable, skip commit steps and record that reason.

---

## File Structure

- Create `src/utils/inputFormatNormalizer.ts`: pure format detection and normalization.
- Create `src/utils/__tests__/inputFormatNormalizer.test.ts`: tests for Markdown, AI, and plain normalization.
- Create `src/utils/__tests__/documentConfigHelpers.test.ts`: tests for default and legacy h1/h2 line-spacing normalization.
- Modify `src/App.tsx`: add input-format preference state and use normalized text before sanitation/parsing.
- Modify `src/hooks/useDocumentParser.ts`: accept the already-normalized/sanitized text as before, no interface change required.
- Modify `src/types/documentConfig.ts`: add `lineSpacing` to advanced heading config and update defaults.
- Modify `src/utils/documentConfigHelpers.ts`: normalize h1/h2 line-spacing and legacy config.
- Modify `src/exporter/styleFactory.ts`: use h1/h2 independent line-spacing.
- Modify `src/exporter/__tests__/styleFactory.test.ts`: verify heading line-spacing.
- Modify `src/components/SettingsModal/SettingsModal.tsx`: add h1/h2 line-spacing controls and replace project info with remarks.
- Modify `src/components/SettingsModal/SettingsModal.css`: restyle remarks card and support theme variables.
- Modify `src/components/Toolbar/Toolbar.tsx`: add logo, full version display, theme buttons, and format preference select.
- Modify `src/components/Toolbar/Toolbar.css`: style logo, segmented theme buttons, and format select.
- Modify `src/components/Preview/Preview.tsx`: pass h1/h2 line-spacing into pagination config and CSS variables.
- Modify `src/components/Preview/A4Page.css`: use `--h1-line-height` and `--h2-line-height`.
- Modify `src/hooks/usePagination.ts`: include h1/h2 line-spacing in config shape.
- Modify `src/App.css`, `src/index.css`, `src/components/Editor/Editor.css`, `src/components/Preview/Preview.css`, `src/components/SettingsModal/SettingsModal.css`: introduce theme CSS variables.
- Modify `vite.config.ts`: fixed default app version and PWA icon references.
- Modify `index.html`: use the new logo icon.
- Copy/create `public/gongwen-logo.png`, `public/favicon.png`, `public/pwa-192x192.png`, `public/pwa-512x512.png`.

---

### Task 1: Input Format Normalizer

**Files:**
- Create: `src/utils/inputFormatNormalizer.ts`
- Create: `src/utils/__tests__/inputFormatNormalizer.test.ts`
- Modify: `src/App.tsx`
- Modify: `src/components/Toolbar/Toolbar.tsx`
- Modify: `src/components/Toolbar/Toolbar.css`

**Interfaces:**
- Produces:
  - `export type InputFormatPreference = 'auto' | 'markdown' | 'ai'`
  - `export type DetectedInputFormat = 'plain' | 'markdown' | 'ai'`
  - `export interface InputFormatNormalizationResult { text: string; detectedFormat: DetectedInputFormat }`
  - `export function normalizeInputFormat(text: string, preference: InputFormatPreference): InputFormatNormalizationResult`
- Consumes:
  - `App.tsx` calls `normalizeInputFormat(text, inputFormatPreference)` before `sanitizeText`.
  - `Toolbar.tsx` receives `inputFormatPreference` and `onInputFormatPreferenceChange`.

- [ ] **Step 1: Write the failing normalizer tests**

Add `src/utils/__tests__/inputFormatNormalizer.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { normalizeInputFormat } from '../inputFormatNormalizer'

describe('normalizeInputFormat', () => {
  it('normalizes markdown headings and list markers without losing body text', () => {
    const input = [
      '# 关于加强作风建设的通知',
      '',
      '## 一、总体要求',
      '- 坚持问题导向。',
      '- 提高工作效率。',
    ].join('\n')

    const result = normalizeInputFormat(input, 'markdown')

    expect(result.detectedFormat).toBe('markdown')
    expect(result.text).toBe([
      '关于加强作风建设的通知',
      '',
      '一、总体要求',
      '坚持问题导向。',
      '提高工作效率。',
    ].join('\n'))
  })

  it('auto detects markdown when markdown markers are present', () => {
    const result = normalizeInputFormat('## 关于做好工作的通知\n\n> 各单位：', 'auto')

    expect(result.detectedFormat).toBe('markdown')
    expect(result.text).toContain('关于做好工作的通知')
    expect(result.text).toContain('各单位：')
  })

  it('normalizes common AI wrapper text and metadata fields', () => {
    const input = [
      '当然可以，以下是一份公文草稿：',
      '',
      '标题：关于做好近期重点工作的通知',
      '主送机关：各部门',
      '一、总体要求',
      '请结合实际抓好落实。',
      '供参考。',
    ].join('\n')

    const result = normalizeInputFormat(input, 'ai')

    expect(result.detectedFormat).toBe('ai')
    expect(result.text).toBe([
      '关于做好近期重点工作的通知',
      '各部门：',
      '一、总体要求',
      '请结合实际抓好落实。',
    ].join('\n'))
  })

  it('keeps plain text unchanged apart from line-end trimming', () => {
    const input = '关于做好工作的通知\n\n各单位：\n一、总体要求'

    const result = normalizeInputFormat(input, 'auto')

    expect(result.detectedFormat).toBe('plain')
    expect(result.text).toBe(input)
  })
})
```

- [ ] **Step 2: Run normalizer tests and verify RED**

Run:

```bash
npx vitest run src/utils/__tests__/inputFormatNormalizer.test.ts
```

Expected: fail because `src/utils/inputFormatNormalizer.ts` does not exist.

- [ ] **Step 3: Implement the normalizer**

Create `src/utils/inputFormatNormalizer.ts` with deterministic regex-based detection and normalization. Implement helpers:

```ts
const MARKDOWN_HEADING_RE = /^\s{0,3}#{1,6}\s+/
const MARKDOWN_LIST_RE = /^\s{0,3}(?:[-*+]|\d+[.)]|[•●▪])\s+/
const AI_META_RE = /^(标题|题目|主题|主送机关|发送对象|收文单位)\s*[：:]\s*(.+)$/
```

Required behavior:

```ts
export function normalizeInputFormat(
  text: string,
  preference: InputFormatPreference,
): InputFormatNormalizationResult {
  const detectedFormat = preference === 'auto' ? detectInputFormat(text) : preference
  if (detectedFormat === 'markdown') return { detectedFormat, text: normalizeMarkdown(text) }
  if (detectedFormat === 'ai') return { detectedFormat, text: normalizeAiText(text) }
  return { detectedFormat: 'plain', text: normalizePlain(text) }
}
```

- [ ] **Step 4: Run normalizer tests and verify GREEN**

Run:

```bash
npx vitest run src/utils/__tests__/inputFormatNormalizer.test.ts
```

Expected: all tests pass.

- [ ] **Step 5: Integrate preference state into App and Toolbar**

In `src/App.tsx`:

```ts
const STORAGE_KEY_INPUT_FORMAT = 'docx-input-format-preference'

function loadInputFormatPreference(): InputFormatPreference {
  try {
    const value = localStorage.getItem(STORAGE_KEY_INPUT_FORMAT)
    return value === 'markdown' || value === 'ai' || value === 'auto' ? value : 'auto'
  } catch {
    return 'auto'
  }
}
```

Then use:

```ts
const [inputFormatPreference, setInputFormatPreference] = useState<InputFormatPreference>(loadInputFormatPreference)
const normalized = useMemo(
  () => normalizeInputFormat(text, inputFormatPreference),
  [text, inputFormatPreference],
)
const sanitized = useMemo(() => sanitizeText(normalized.text).text, [normalized.text])
```

Persist preference in `useEffect`.

In `Toolbar.tsx`, add a select:

```tsx
<label className="toolbar-format">
  <span>识别</span>
  <select value={inputFormatPreference} onChange={(e) => onInputFormatPreferenceChange(e.target.value as InputFormatPreference)}>
    <option value="auto">自动识别</option>
    <option value="markdown">Markdown 优先</option>
    <option value="ai">AI 文案优先</option>
  </select>
</label>
```

- [ ] **Step 6: Run integrated type check**

Run:

```bash
npm run build
```

Expected: TypeScript and Vite build pass.

- [ ] **Step 7: Commit or record git unavailability**

Run:

```powershell
Get-Command git -ErrorAction SilentlyContinue
```

If `git` is available:

```bash
git add src/utils/inputFormatNormalizer.ts src/utils/__tests__/inputFormatNormalizer.test.ts src/App.tsx src/components/Toolbar/Toolbar.tsx src/components/Toolbar/Toolbar.css
git commit -m "feat: normalize markdown and ai input formats"
```

If `git` is unavailable, do not commit and record: `git unavailable in current shell`.

---

### Task 2: Heading Line Spacing and Default Fonts

**Files:**
- Create: `src/utils/__tests__/documentConfigHelpers.test.ts`
- Modify: `src/types/documentConfig.ts`
- Modify: `src/utils/documentConfigHelpers.ts`
- Modify: `src/exporter/styleFactory.ts`
- Modify: `src/exporter/__tests__/styleFactory.test.ts`
- Modify: `src/components/SettingsModal/SettingsModal.tsx`
- Modify: `src/components/Preview/Preview.tsx`
- Modify: `src/components/Preview/A4Page.css`
- Modify: `src/hooks/usePagination.ts`

**Interfaces:**
- Consumes: `AdvancedElementConfig`
- Produces: `AdvancedElementConfig.lineSpacing: number`
- Produces: `getParagraphStyle(NodeType.HEADING_1, config)` uses `config.advanced.h1.lineSpacing`.
- Produces: `getParagraphStyle(NodeType.HEADING_2, config)` uses `config.advanced.h2.lineSpacing`.

- [ ] **Step 1: Write failing document config helper tests**

Add `src/utils/__tests__/documentConfigHelpers.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG } from '../../types/documentConfig'
import { normalizeDocumentConfig, normalizeLineSpacing, type LegacyDocumentConfig } from '../documentConfigHelpers'

describe('documentConfigHelpers', () => {
  it('default config uses 仿宋 body font and 32pt h1/h2 line spacing', () => {
    expect(DEFAULT_CONFIG.body.fontFamily).toBe('仿宋')
    expect(DEFAULT_CONFIG.advanced.h1.lineSpacing).toBe(32)
    expect(DEFAULT_CONFIG.advanced.h2.lineSpacing).toBe(32)
    expect(DEFAULT_CONFIG.advanced.h3.fontFamily).toBe('仿宋')
  })

  it('fills missing h1/h2 line spacing in legacy configs', () => {
    const legacy: LegacyDocumentConfig = {
      advanced: {
        h1: { fontFamily: '黑体', asciiFontFamily: 'Times New Roman', fontSize: 16 },
        h2: { fontFamily: '楷体', asciiFontFamily: 'Times New Roman', fontSize: 16 },
      },
    }

    const normalized = normalizeDocumentConfig(legacy)

    expect(normalized.advanced.h1.lineSpacing).toBe(32)
    expect(normalized.advanced.h2.lineSpacing).toBe(32)
  })

  it('keeps h1/h2 line spacing at least as large as font size', () => {
    const normalized = normalizeLineSpacing({
      ...DEFAULT_CONFIG,
      advanced: {
        ...DEFAULT_CONFIG.advanced,
        h1: { ...DEFAULT_CONFIG.advanced.h1, fontSize: 36, lineSpacing: 20 },
        h2: { ...DEFAULT_CONFIG.advanced.h2, fontSize: 34, lineSpacing: 18 },
      },
    })

    expect(normalized.advanced.h1.lineSpacing).toBe(36)
    expect(normalized.advanced.h2.lineSpacing).toBe(34)
  })
})
```

- [ ] **Step 2: Extend styleFactory tests and verify RED**

Append to `src/exporter/__tests__/styleFactory.test.ts`:

```ts
it('一级标题使用独立行距', () => {
  const style = getParagraphStyle(NodeType.HEADING_1, {
    ...DEFAULT_CONFIG,
    advanced: {
      ...DEFAULT_CONFIG.advanced,
      h1: { ...DEFAULT_CONFIG.advanced.h1, lineSpacing: 32 },
    },
  })

  expect(style.spacing).toMatchObject({ line: 640 })
})

it('二级标题使用独立行距', () => {
  const style = getParagraphStyle(NodeType.HEADING_2, {
    ...DEFAULT_CONFIG,
    advanced: {
      ...DEFAULT_CONFIG.advanced,
      h2: { ...DEFAULT_CONFIG.advanced.h2, lineSpacing: 34 },
    },
  })

  expect(style.spacing).toMatchObject({ line: 680 })
})
```

Run:

```bash
npx vitest run src/utils/__tests__/documentConfigHelpers.test.ts src/exporter/__tests__/styleFactory.test.ts
```

Expected: fail because `lineSpacing` does not exist on `AdvancedElementConfig` and heading paragraph styles still use body line spacing.

- [ ] **Step 3: Implement config type, defaults, and normalization**

In `src/types/documentConfig.ts`:

```ts
export interface AdvancedElementConfig {
  fontFamily: string
  asciiFontFamily: string
  fontSize: number
  lineSpacing: number
}
```

Set defaults:

```ts
body: {
  fontFamily: '仿宋',
  ...
},
advanced: {
  h1: { fontFamily: '黑体', asciiFontFamily: 'Times New Roman', fontSize: 16, lineSpacing: 32 },
  h2: { fontFamily: '楷体_GB2312', asciiFontFamily: 'Times New Roman', fontSize: 16, lineSpacing: 32 },
  h3: { fontFamily: '仿宋', asciiFontFamily: 'Times New Roman', fontSize: 16, lineSpacing: 29.6 },
},
```

In `normalizeLineSpacing`, compute:

```ts
const h1LineSpacing = Math.max(config.advanced.h1.lineSpacing, config.advanced.h1.fontSize)
const h2LineSpacing = Math.max(config.advanced.h2.lineSpacing, config.advanced.h2.fontSize)
```

Return updated `advanced.h1.lineSpacing` and `advanced.h2.lineSpacing` when needed.

- [ ] **Step 4: Implement exporter line spacing**

In `getParagraphStyle`, use a helper:

```ts
function getBaseSpacing(lineSpacingPt: number) {
  return {
    line: ptToTwip(lineSpacingPt),
    lineRule: LineRuleType.EXACT,
    before: 0,
    after: 0,
  } as const
}
```

Add explicit cases:

```ts
case NodeType.HEADING_1:
  return {
    alignment: AlignmentType.JUSTIFIED,
    spacing: getBaseSpacing(config.advanced.h1.lineSpacing),
    indent: BODY_INDENT,
  }
case NodeType.HEADING_2:
  return {
    alignment: AlignmentType.JUSTIFIED,
    spacing: getBaseSpacing(config.advanced.h2.lineSpacing),
    indent: BODY_INDENT,
  }
```

- [ ] **Step 5: Implement settings controls**

In `SettingsModal.tsx`, compute:

```ts
const h1LineSpacingMin = Math.max(LINE_SPACING_MIN, config.advanced.h1.fontSize)
const h2LineSpacingMin = Math.max(LINE_SPACING_MIN, config.advanced.h2.fontSize)
```

In the advanced rows, render line-spacing fields only for `h1` and `h2`:

```tsx
{(key === 'h1' || key === 'h2') && (
  <NumberInputField
    label="行距"
    value={config.advanced[key].lineSpacing}
    min={key === 'h1' ? h1LineSpacingMin : h2LineSpacingMin}
    max={LINE_SPACING_MAX}
    unit="磅"
    options={LINE_SPACING_OPTIONS}
    onChange={(v) => patch({ advanced: { [key]: { lineSpacing: v } } })}
  />
)}
```

When h1/h2 font size changes, keep its line spacing at least as large:

```ts
advanced: { [key]: { fontSize: v, lineSpacing: Math.max(config.advanced[key].lineSpacing, v) } }
```

- [ ] **Step 6: Implement preview and pagination support**

In `Preview.tsx`, include:

```ts
h1: {
  fontFamily: deferredConfig.advanced.h1.fontFamily,
  fontSize: deferredConfig.advanced.h1.fontSize,
  lineSpacing: deferredConfig.advanced.h1.lineSpacing,
},
h2: {
  fontFamily: deferredConfig.advanced.h2.fontFamily,
  fontSize: deferredConfig.advanced.h2.fontSize,
  lineSpacing: deferredConfig.advanced.h2.lineSpacing,
},
```

Add CSS variables:

```ts
'--h1-line-height': `${deferredConfig.advanced.h1.lineSpacing}px`,
'--h2-line-height': `${deferredConfig.advanced.h2.lineSpacing}px`,
```

In `A4Page.css`:

```css
.a4-h1 { line-height: var(--h1-line-height, var(--body-line-height, 29px)); }
.a4-h2 { line-height: var(--h2-line-height, var(--body-line-height, 29px)); }
```

- [ ] **Step 7: Run tests and build**

Run:

```bash
npx vitest run src/utils/__tests__/documentConfigHelpers.test.ts src/exporter/__tests__/styleFactory.test.ts
npm run build
```

Expected: tests and build pass.

- [ ] **Step 8: Commit or record git unavailability**

Use the same git availability check as Task 1. If available, commit:

```bash
git add src/types/documentConfig.ts src/utils/documentConfigHelpers.ts src/utils/__tests__/documentConfigHelpers.test.ts src/exporter/styleFactory.ts src/exporter/__tests__/styleFactory.test.ts src/components/SettingsModal/SettingsModal.tsx src/components/Preview/Preview.tsx src/components/Preview/A4Page.css src/hooks/usePagination.ts
git commit -m "feat: add independent h1 h2 line spacing"
```

---

### Task 3: Theme Modes, Toolbar Branding, and Version

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/components/Toolbar/Toolbar.tsx`
- Modify: `src/components/Toolbar/Toolbar.css`
- Modify: `src/App.css`
- Modify: `src/index.css`
- Modify: `src/components/Editor/Editor.css`
- Modify: `src/components/Preview/Preview.css`
- Modify: `src/components/SettingsModal/SettingsModal.css`
- Modify: `vite.config.ts`

**Interfaces:**
- Produces `type AppThemeMode = 'light' | 'dark' | 'paper'`.
- `App.tsx` writes `data-theme` on `.app`.
- `Toolbar.tsx` displays `__APP_VERSION__` exactly.

- [ ] **Step 1: Write a small pure theme helper test if a helper is created**

If `src/utils/themeMode.ts` is created, add `src/utils/__tests__/themeMode.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { normalizeThemeMode } from '../themeMode'

describe('normalizeThemeMode', () => {
  it('accepts known theme modes and falls back to light', () => {
    expect(normalizeThemeMode('dark')).toBe('dark')
    expect(normalizeThemeMode('paper')).toBe('paper')
    expect(normalizeThemeMode('bad')).toBe('light')
    expect(normalizeThemeMode(null)).toBe('light')
  })
})
```

Run:

```bash
npx vitest run src/utils/__tests__/themeMode.test.ts
```

Expected: fail until helper exists. If no helper is created, skip this step and verify through `npm run build`.

- [ ] **Step 2: Implement theme state and version**

In `App.tsx`, add:

```ts
const STORAGE_KEY_THEME = 'docx-app-theme'
type AppThemeMode = 'light' | 'dark' | 'paper'
```

Load and persist theme. Render:

```tsx
<div className="app" data-theme={themeMode}>
```

Pass `themeMode` and `onThemeModeChange` to `Toolbar`.

In `Toolbar.tsx`, change:

```ts
const displayVersion = __APP_VERSION__
```

- [ ] **Step 3: Implement toolbar logo and controls**

Add logo near the title:

```tsx
<img className="toolbar-logo" src={`${import.meta.env.BASE_URL}gongwen-logo.png`} alt="" aria-hidden="true" />
```

Add theme buttons:

```tsx
<div className="toolbar-theme" aria-label="主题模式">
  <button type="button" className={themeMode === 'light' ? 'toolbar-theme-btn toolbar-theme-btn--active' : 'toolbar-theme-btn'} onClick={() => onThemeModeChange('light')}>亮色</button>
  <button type="button" className={themeMode === 'dark' ? 'toolbar-theme-btn toolbar-theme-btn--active' : 'toolbar-theme-btn'} onClick={() => onThemeModeChange('dark')}>暗色</button>
  <button type="button" className={themeMode === 'paper' ? 'toolbar-theme-btn toolbar-theme-btn--active' : 'toolbar-theme-btn'} onClick={() => onThemeModeChange('paper')}>护眼</button>
</div>
```

- [ ] **Step 4: Implement theme CSS variables**

In `index.css`, define default variables:

```css
:root {
  --app-bg: #ffffff;
  --surface-bg: #ffffff;
  --panel-bg: #fafafa;
  --text-main: #111827;
  --text-muted: #6b7280;
  --border-subtle: #e5e7eb;
  --editor-bg: #fafafa;
  --preview-bg: #f3f4f6;
  --button-bg: #f3f4f6;
}
```

In `[data-theme='dark']` and `[data-theme='paper']`, override variables. Then replace hard-coded component backgrounds/borders where needed.

- [ ] **Step 5: Implement fixed default version**

In `vite.config.ts`:

```ts
const appVersion = process.env.APP_VERSION?.trim() || 'v2026.7.29-LvWenbo'
```

Do not remove `APP_VERSION` override support.

- [ ] **Step 6: Run type/build verification**

Run:

```bash
npm run build
```

Expected: build pass, toolbar uses new props and version compiles.

- [ ] **Step 7: Commit or record git unavailability**

If `git` is available:

```bash
git add src/App.tsx src/components/Toolbar/Toolbar.tsx src/components/Toolbar/Toolbar.css src/App.css src/index.css src/components/Editor/Editor.css src/components/Preview/Preview.css src/components/SettingsModal/SettingsModal.css vite.config.ts
git commit -m "feat: add app themes and toolbar branding"
```

---

### Task 4: Remarks Panel and Logo Assets

**Files:**
- Modify: `src/components/SettingsModal/SettingsModal.tsx`
- Modify: `src/components/SettingsModal/SettingsModal.css`
- Modify: `index.html`
- Modify: `vite.config.ts`
- Create/modify: `public/gongwen-logo.png`
- Create/modify: `public/favicon.png`
- Create/modify: `public/pwa-192x192.png`
- Create/modify: `public/pwa-512x512.png`

**Interfaces:**
- Produces settings footer button text: `一些备注`.
- Produces contact email: `317915518@outlook.com`.
- Produces `public/gongwen-logo.png` usable via `import.meta.env.BASE_URL`.

- [ ] **Step 1: Copy and generate logo assets**

Use PowerShell `Copy-Item` for the source logo:

```powershell
Copy-Item -Path 'D:\Code\公文排版助手\公文排版LOGO.png' -Destination 'D:\Code\公文排版助手\gongwen-main\public\gongwen-logo.png' -Force
```

Use a Node or Python image library available locally to generate 192x192 and 512x512 PNGs. If no image library is available, use the original PNG for `gongwen-logo.png` and keep existing PWA PNGs unchanged, then record the limitation. Preferred outputs:

```text
public/favicon.png
public/pwa-192x192.png
public/pwa-512x512.png
```

- [ ] **Step 2: Implement remarks UI**

In `SettingsModal.tsx`, replace:

```ts
const PROJECT_INFO = { ... }
const DONATION_QR_CODES = [...]
```

with:

```ts
const REMARKS_INFO = {
  contactEmail: '317915518@outlook.com',
}
```

Remove the "下载离线版" anchor entirely.

Replace the info button with:

```tsx
<button className="settings-btn settings-btn--info" ...>
  一些备注
</button>
```

Replace popover content with:

```tsx
<div className="settings-info-card" id="settings-project-info" role="dialog" aria-label="一些备注">
  <div className="settings-info-main">
    <div className="settings-info-item">
      <span className="settings-info-label">开发初衷</span>
      <p className="settings-info-text">开发这个工具，是为了方便大家办公，减少重复劳动，提高工作效率。节省出来的时间，可以多喝杯茶，早下会儿班。</p>
    </div>
    <div className="settings-info-item">
      <span className="settings-info-label">功能概述</span>
      <p className="settings-info-text">支持粘贴或导入文稿，自动识别 Markdown 和常见 AI 文案结构，按公文预设实时预览，并导出 Word 文档。</p>
    </div>
    <div className="settings-info-item settings-info-contact">
      <span className="settings-info-label">问题邮箱</span>
      <a className="settings-info-link" href={`mailto:${REMARKS_INFO.contactEmail}`}>
        {REMARKS_INFO.contactEmail}
      </a>
    </div>
  </div>
</div>
```

- [ ] **Step 3: Update icon references**

In `index.html`, ensure:

```html
<link rel="icon" type="image/png" href="/favicon.png" />
```

In `vite.config.ts`, set PWA icons:

```ts
icons: [
  { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
  { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
],
```

Ensure `includeAssets` includes `favicon.png`.

- [ ] **Step 4: Verify removed links by search**

Run:

```powershell
Select-String -Path 'src\components\SettingsModal\SettingsModal.tsx' -Pattern '下载离线版|github.com|releases|DONATION_QR_CODES|alipay|wechat'
```

Expected: no matches.

- [ ] **Step 5: Build verification**

Run:

```bash
npm run build
```

Expected: build pass.

- [ ] **Step 6: Commit or record git unavailability**

If `git` is available:

```bash
git add src/components/SettingsModal/SettingsModal.tsx src/components/SettingsModal/SettingsModal.css index.html vite.config.ts public/gongwen-logo.png public/favicon.png public/pwa-192x192.png public/pwa-512x512.png
git commit -m "feat: revise remarks and add logo assets"
```

---

### Task 5: Final Verification and Single HTML Build

**Files:**
- No new files expected.

**Interfaces:**
- Produces `dist/index.html` from `npm run build:single`.

- [ ] **Step 1: Run full test suite**

Run:

```bash
npx vitest run
```

Expected: all tests pass.

- [ ] **Step 2: Run standard build**

Run:

```bash
npm run build
```

Expected: build pass.

- [ ] **Step 3: Run single-file build**

Run:

```bash
npm run build:single
```

Expected: `dist/index.html` exists and build pass.

- [ ] **Step 4: Inspect generated artifact**

Run:

```powershell
Get-Item -Path 'D:\Code\公文排版助手\gongwen-main\dist\index.html' | Format-List FullName,Length,LastWriteTime
Select-String -Path 'D:\Code\公文排版助手\gongwen-main\dist\index.html' -Pattern 'v2026.7.29-LvWenbo|317915518@outlook.com|一些备注'
```

Expected: file exists and contains the version, email, and remarks label.

- [ ] **Step 5: Run optional local preview**

If the build passes and no server is running, run:

```bash
npm run preview -- --host 127.0.0.1
```

Expected: Vite preview prints a local URL.

- [ ] **Step 6: Final report**

Report:

```text
Changed: input normalization, themes, toolbar logo/version, remarks, h1/h2 line spacing, logo assets.
Verified: npx vitest run, npm run build, npm run build:single.
Artifact: D:\Code\公文排版助手\gongwen-main\dist\index.html
Git: committed or skipped because git unavailable.
```

