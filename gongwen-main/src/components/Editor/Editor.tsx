import { memo, useState, useCallback, useRef, type DragEvent } from 'react'
import './Editor.css'

interface EditorProps {
  value: string
  onChange: (value: string) => void
  /** 文件导入回调 */
  onFileImport: (file: File) => void
  /** 是否正在导入中 */
  importing?: boolean
}

const EDITOR_PLACEHOLDER = [
  '关于XXX的通知',
  '',
  '一、总体要求',
  '为深入贯彻落实......',
  '(一)指导思想',
  '坚持以......',
  '1.加强组织领导',
  '(1)制定实施方案',
  '各部门要......',
  '',
  'Markdown 常用格式提示',
  '# XXX 代表一级标题',
  '## XXX 代表二级标题',
  '### XXX 代表三级标题',
  '**XXX** 代表加粗 XXX',
  '*XXX* 代表斜体 XXX',
  '~~XXX~~ 代表删除线 XXX',
  '<u>XXX</u> 代表下划线 XXX',
  '- XXX 代表无序列表',
  '1. XXX 代表有序列表',
  '- [ ] XXX 代表未完成任务',
  '- [x] XXX 代表已完成任务',
  '[文字](链接) 代表超链接',
  '`代码` 代表行内代码',
  '| 表头 | 表头 | 代表表格',
].join('\n')

export const Editor = memo(function Editor({ value, onChange, onFileImport, importing }: EditorProps) {
  const [dragging, setDragging] = useState(false)

  // 使用 ref 计数器避免子元素触发 dragLeave 导致闪烁
  const dragCounterRef = useRef(0)

  const handleDragEnter = useCallback((e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dragCounterRef.current++
    if (dragCounterRef.current === 1) setDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dragCounterRef.current--
    if (dragCounterRef.current === 0) setDragging(false)
  }, [])

  const handleDragOver = useCallback((e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  const handleDrop = useCallback((e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragging(false)
    dragCounterRef.current = 0

    const file = e.dataTransfer.files[0]
    if (file) onFileImport(file)
  }, [onFileImport])

  return (
    <div
      className="editor-container"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <div className="editor-header">
        <span className="editor-label">粘贴公文正文 或 拖入文件</span>
        <span className="editor-hint">首行自动识别为标题，后续自动识别各级标题</span>
      </div>
      <textarea
        className="editor-textarea"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={EDITOR_PLACEHOLDER}
        spellCheck={false}
      />
      {dragging && (
        <div className="editor-drop-overlay">
          <span>释放文件以导入</span>
        </div>
      )}
      {importing && (
        <div className="editor-drop-overlay editor-drop-overlay--importing">
          <span>正在提取文本…</span>
        </div>
      )}
    </div>
  )
})
