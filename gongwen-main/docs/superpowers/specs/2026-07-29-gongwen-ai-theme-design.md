# 公文排版助手功能优化设计

## 背景

项目是 React 19、TypeScript、Vite 构建的纯前端公文排版工具，现有核心链路为：

用户输入文本 -> `sanitizeText` 净化 -> `parseGongwen` 解析 AST -> A4 预览与 DOCX 导出。

项目已有 `npm run build:single`，可生成独立 HTML 文件用于离线传播。本次优化保持无后端、无新增运行时服务、尽量不新增依赖。

## 目标

1. 顶部栏左侧加入暗色模式和牛皮纸护眼模式按钮。
2. 版本号显示为 `v2026.7.29-LvWenbo`。
3. 自动识别 Markdown 和常见 AI 文案格式，并按默认预设排版。
4. 顶部栏加入格式优先识别下拉，用户可选当前优先识别的格式。
5. “项目信息”改为“一些备注”，去除打赏二维码、GitHub 地址、Releases 跳转和“下载离线版”按钮。
6. 备注内容只保留问题邮箱 `317915518@outlook.com`，增加工具开发初衷和功能概述。
7. 默认正文由 `仿宋_GB2312` 改为 `仿宋`，三级标题默认同步改为 `仿宋`。
8. 一级标题、二级标题增加可修改的行间距控制项，默认值均为 `32` 磅。
9. 使用用户提供的 `D:\Code\公文排版助手\公文排版LOGO.png` 作为应用 logo，并尽量复用于 HTML 工具图标。

## 非目标

1. 不改变编辑区内容。用户粘贴或导入的原文必须保留，自动规范化只作用于预览、识别和导出链路。
2. 不引入后端或远程 AI 服务。
3. 不更改现有模板管理、文件导入、DOCX 导出的主体流程。
4. 不强制要求用户提供牛皮纸素材。护眼模式先用 CSS 颜色和轻量纸纹效果实现。

## 方案

### 输入格式规范化

新增纯函数层，建议文件为 `src/utils/inputFormatNormalizer.ts`。

公开类型：

```ts
export type InputFormatPreference = 'auto' | 'markdown' | 'ai'

export interface InputFormatNormalizationResult {
  text: string
  detectedFormat: 'plain' | 'markdown' | 'ai'
}

export function normalizeInputFormat(
  text: string,
  preference: InputFormatPreference,
): InputFormatNormalizationResult
```

处理顺序：

原始编辑区 `text` -> `normalizeInputFormat(text, preference)` -> `sanitizeText(normalized.text)` -> `parseGongwen(sanitized.text)`。

原因：

1. Markdown/AI 标记先被转换为公文结构提示，再交给现有标点净化。
2. 编辑区保留原文，避免自动改写用户输入。
3. 预览和 DOCX 导出共享同一个 AST，结果一致。

`auto` 模式检测规则：

1. 命中 Markdown 标题、列表、粗体标题、引用块、代码块等特征时，优先按 Markdown 规范化。
2. 命中常见 AI 文案包装语、结构标签、中文冒号式小标题、项目符号列表、建议/背景/措施类分段时，按 AI 文案规范化。
3. 不能可靠识别时按 `plain` 处理，只做现有净化和解析。

Markdown 规范化规则：

1. `# 标题`、`## 标题`、`### 标题`、`#### 标题` 去除井号。
2. `- 内容`、`* 内容`、`+ 内容`、`• 内容` 去除项目符号。
3. `**标题**`、`__标题__` 去除加粗标记。
4. 引用块 `> 内容` 去除引用符。
5. fenced code block 内文本按普通行保留，不让反引号进入解析。

AI 文案规范化规则：

1. 去掉常见说明性包装句，例如“以下是”“当然可以”“下面是一份”“供参考”等独立行。
2. 将 `一、`、`（一）`、`1.`、`（1）` 等已有编号保留。
3. 将 `- `、`* `、`• `、`①` 等列表符号转换为普通文本或四级标题可识别形态，避免项目符号污染正文。
4. 对 `标题：关于...`、`主题：关于...` 这类首部元信息，提取冒号后的正文作为候选公文标题。
5. 对 `主送机关：各单位` 这类元信息，转换为 `各单位：`。
6. 对 `附件：`、日期行保持现有解析器可识别格式。

### 顶部栏交互

`Toolbar` 增加 props：

```ts
themeMode: AppThemeMode
onThemeModeChange: (mode: AppThemeMode) => void
inputFormatPreference: InputFormatPreference
onInputFormatPreferenceChange: (value: InputFormatPreference) => void
```

新增类型：

```ts
export type AppThemeMode = 'light' | 'dark' | 'paper'
```

顶部栏左侧布局：

1. 主题按钮组放在最左：亮色、暗色、护眼。用户要求新增暗色和牛皮纸护眼模式按钮，因此默认亮色可作为按钮组的一项或通过点击已选模式恢复，具体 UI 以空间紧凑为准。
2. 标题和版本号仍在左侧。
3. 格式优先识别下拉放在顶部栏中部或右侧统计前，标签为“识别”。

主题状态保存到 localStorage，刷新后保持。

### 主题样式

在根元素上写入 `data-theme="light|dark|paper"`，CSS 使用变量覆盖。

暗色模式：

1. 应用背景、工具栏、编辑器、预览容器、设置弹窗改为深色。
2. A4 页面仍保持白纸底，保证公文预览接近导出效果。

牛皮纸护眼模式：

1. 应用背景使用温和纸色。
2. 编辑器和设置面板使用浅纸色。
3. A4 页面可使用接近纸张的浅色背景，但文本仍保持高对比度。
4. 不使用外部素材，先通过 CSS 颜色和轻量渐变/噪点感实现。

### 设置弹窗备注

删除：

1. `PROJECT_INFO.repoUrl`
2. `PROJECT_INFO.releasesUrl`
3. `DONATION_QR_CODES`
4. “下载离线版”按钮
5. GitHub 地址、Releases 链接、打赏二维码 UI

保留和新增：

1. 按钮文字改为“一些备注”。
2. 弹出层标题和 aria-label 改为“一些备注”。
3. 问题邮箱为 `317915518@outlook.com`。
4. 增加文案：开发此工具是为了方便大家办公，减少重复劳动，提高工作效率；节省出来的时间可以多喝杯茶，早下会儿班。
5. 增加功能概述：支持粘贴或导入文稿，自动识别结构，按公文预设实时预览并导出 Word。

### 排版配置

`AdvancedElementConfig` 增加：

```ts
lineSpacing: number
```

默认配置：

```ts
body.fontFamily = '仿宋'
advanced.h1.lineSpacing = 32
advanced.h2.lineSpacing = 32
advanced.h3.fontFamily = '仿宋'
```

兼容旧 localStorage 和旧模板：

1. `normalizeDocumentConfig` 深合并默认值，旧配置缺失 `lineSpacing` 时自动补齐默认值。
2. `normalizeLineSpacing` 需要确保 `advanced.h1.lineSpacing >= advanced.h1.fontSize`，`advanced.h2.lineSpacing >= advanced.h2.fontSize`。
3. 旧模板导入后仍可正常解析。

设置弹窗高级设置：

1. 一级标题增加“行距”数值输入，单位“磅”，默认显示 32。
2. 二级标题增加“行距”数值输入，单位“磅”，默认显示 32。
3. 三级标题保持现有字体、英数字体、字号设置，不新增独立行距。

预览和分页：

1. `Preview` 将 h1/h2 lineSpacing 传入 CSS 变量。
2. `.a4-h1` 使用 `--h1-line-height`。
3. `.a4-h2` 使用 `--h2-line-height`。
4. `usePagination` 的 config 依赖中包含 h1/h2 lineSpacing，保证修改后重新分页。

DOCX 导出：

1. `getParagraphStyle(NodeType.HEADING_1)` 使用 `advanced.h1.lineSpacing`。
2. `getParagraphStyle(NodeType.HEADING_2)` 使用 `advanced.h2.lineSpacing`。
3. 其他正文类段落继续使用 `body.lineSpacing`。

### 版本号

在 `vite.config.ts` 中默认使用固定版本号：

```ts
const appVersion = process.env.APP_VERSION?.trim() || 'v2026.7.29-LvWenbo'
```

`Toolbar` 直接显示 `__APP_VERSION__`，不再用 `split('-')[0]` 截断。

### 应用 logo

资源处理：

1. 将 `D:\Code\公文排版助手\公文排版LOGO.png` 复制到 `public/gongwen-logo.png`。
2. 生成 `public/pwa-192x192.png` 和 `public/pwa-512x512.png`，供 PWA manifest 使用。
3. 生成 `public/favicon.png` 或更新 `index.html` 的 icon 链接，使独立 HTML 工具优先使用该 logo。
4. 顶部栏标题旁展示 `gongwen-logo.png`，尺寸约 28px，保持工具栏高度不变。

不直接删除原有 `favicon.svg`，但 HTML 与 PWA manifest 应优先引用新 logo 资源。

## 测试计划

新增和修改测试：

1. `src/utils/__tests__/inputFormatNormalizer.test.ts`
   - Markdown 标题和列表能转成纯文本结构。
   - AI 包装句被移除。
   - `标题：` 和 `主送机关：` 元信息能转换。
   - `plain` 输入保持主体内容不变。
2. `src/utils/__tests__/documentConfigHelpers.test.ts`
   - 缺失 h1/h2 lineSpacing 的旧配置会补齐默认值。
   - h1/h2 lineSpacing 不小于对应字号。
3. `src/exporter/__tests__/styleFactory.test.ts`
   - 一级标题使用 h1 独立行距。
   - 二级标题使用 h2 独立行距。
   - 正文仍使用 body 行距。
4. 资源和构建验证
   - `public/gongwen-logo.png` 存在。
   - `index.html` 使用新 logo 图标。
   - `npm run build:single` 后独立 HTML 可正常生成。

验证命令：

```bash
npx vitest run
npm run build
npm run build:single
```

## 风险

1. AI 文案格式没有统一标准，自动识别只能覆盖常见模式。提供下拉优先级可降低误判影响。
2. 用户 localStorage 中旧配置可能继续覆盖新的默认正文字体。恢复默认会应用新默认值；旧配置兼容时不会强行改写用户已有自定义值。
3. 护眼模式如果使用真实牛皮纸图片会增加单文件体积。当前设计先用 CSS 实现。
