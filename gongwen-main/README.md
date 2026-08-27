# Friday Office

Friday Office 是一个面向日常办公的本地化工具集合，目前核心功能为“公文排版”和“内容比对”。项目支持粘贴或导入文稿，自动识别 Markdown 与常见 AI 文案结构，按公文格式实时预览并导出 Word；同时支持 Word / Excel 文件比对，辅助快速核对差异。基于 GB/T 9704 国标的党政机关公文在线排版工具，支持实时预览、智能分页和 DOCX 导出。

## 当前功能

- 公文排版：支持正文粘贴、文件导入、Markdown 识别、公文结构识别、右侧 A4 实时预览。
- Word 导出：按用户设置导出符合排版要求的 `.docx` 文档。
- 格式设置：支持标题、正文、各级标题、页边距、行距、首行缩进、版头版记等参数配置。
- 规范检查：离线提示常见错别字、标点符号、空白格式、重复字词、敏感词和疑似错别字。
- 内容比对：支持导入两个 Word 或 Excel 文件，左右展示差异并高亮标出。
- AI 快捷入口：内置豆包、DeepSeek、通义千问、ChatGPT 等常用入口。
- 离线单文件：可打包为独立 HTML，双击即可使用。

## 项目定位

本项目优先服务高频办公场景，后续将在现有基础上扩展更多独立 HTML 工具，例如文本清洗、格式转换、二维码生成、文件校验、表格辅助处理等。

## 本地开发

```bash
cd gongwen-main
npm install
npm run dev
```

## 构建

```bash
npm run build
npm run build:single
```

## 技术栈

- React 19
- TypeScript
- Vite
- docx
- mammoth
- exceljs
- diff

## 版本

当前稳定快照：v2026.8.26@LvWB

## 说明

本工具以本地处理为主，正文内容、文档比对和规范检查默认不上传服务器。后续如加入局域网互传、离线验证、更多办公工具，将在独立功能分支中逐步实现。


## 功能特性

- **实时预览** — 左侧编辑、右侧即时 A4 分页预览
- **智能解析** — 自动识别公文标题、一至四级标题、主送机关、附件说明、成文日期等结构
- **DOCX 导出** — 一键生成符合国标格式的 Word 文档
- **文件导入** — 拖拽或点击导入 .docx / .txt 文件，自动提取纯文本进行格式化洗稿
- **自动净化** — 半角标点自动转全角、多余空白自动清理，无需手动操作
- **版头排版** — 发文机关标志（红色大字）、发文字号与签发人（无边框表格同行对齐）、红色分隔线
- **版记排版** — 抄送机关、印发机关与印发日期（左右对齐），首末粗线 + 中间细线
- **格式可配置** — 页边距、字体、字号、行距、首行缩进等参数均可自定义
- **国标默认值** — 方正小标宋标题、仿宋正文、三号字、29磅行距等开箱即用
- **本地持久化** — 编辑内容与配置自动保存到 localStorage，刷新不丢失
- **PWA 支持** — 可安装为桌面应用，支持离线使用
- **单文件版本** — 构建为单个 HTML 文件，无需服务器即可双击运行

## 技术栈

- React 19 + TypeScript
- Vite 7
- [docx](https://github.com/dolanmedia/docx) — DOCX 文件生成
- [mammoth](https://github.com/mwilliamson/mammoth.js) — .docx 文件纯文本提取
- [file-saver](https://github.com/nickeahman/FileSaver.js) — 浏览器端文件下载
- GitHub Actions — 自动构建部署到 GitHub Pages & 发布离线版到 Releases

## 本地开发

```bash
npm install
npm run dev
```

## 构建

```bash
npm run build          # 标准构建（含 PWA），产物输出到 dist/
npm run build:single   # 单文件离线构建，生成 dist/index.html（约 1MB）
npm run preview        # 本地预览构建产物
```


## License
Apache 2.0 协议
