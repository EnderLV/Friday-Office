import { describe, expect, it } from 'vitest'
import { AI_SHORTCUTS } from './aiShortcuts'

describe('AI shortcuts', () => {
  it('uses local svg assets for the configured AI websites', () => {
    expect(AI_SHORTCUTS.map((shortcut) => ({
      id: shortcut.id,
      label: shortcut.label,
      href: shortcut.href,
      iconFileName: shortcut.iconFileName,
    }))).toEqual([
      {
        id: 'doubao',
        label: '豆包',
        href: 'https://www.doubao.com/chat/',
        iconFileName: 'doubao.svg',
      },
      {
        id: 'deepseek',
        label: 'DeepSeek',
        href: 'https://chat.deepseek.com/',
        iconFileName: 'deepseek.svg',
      },
      {
        id: 'qwen',
        label: '通义千问',
        href: 'https://chat.qwen.ai/',
        iconFileName: 'qwen.svg',
      },
      {
        id: 'chatgpt',
        label: 'ChatGPT',
        href: 'https://chatgpt.com/',
        iconFileName: 'chatgpt.svg',
      },
    ])

    expect(new Set(AI_SHORTCUTS.map((shortcut) => shortcut.iconUrl)).size).toBe(4)
    expect(AI_SHORTCUTS.every((shortcut) => shortcut.iconUrl.length > 0)).toBe(true)
    expect(AI_SHORTCUTS.every((shortcut) => shortcut.iconUrl.endsWith('.svg') || shortcut.iconUrl.startsWith('data:image/svg+xml'))).toBe(true)
  })
})
