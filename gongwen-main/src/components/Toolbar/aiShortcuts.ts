import doubaoIconUrl from '../../assets/ai-shortcuts/doubao.svg'
import deepseekIconUrl from '../../assets/ai-shortcuts/deepseek.svg'
import qwenIconUrl from '../../assets/ai-shortcuts/qwen.svg'
import chatgptIconUrl from '../../assets/ai-shortcuts/chatgpt.svg'

export type AiShortcutId = 'doubao' | 'deepseek' | 'qwen' | 'chatgpt'

export interface AiShortcut {
  id: AiShortcutId
  label: string
  href: string
  iconUrl: string
  iconFileName: string
}

export const AI_SHORTCUTS: AiShortcut[] = [
  {
    id: 'doubao',
    label: '豆包',
    href: 'https://www.doubao.com/chat/',
    iconUrl: doubaoIconUrl,
    iconFileName: 'doubao.svg',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    href: 'https://chat.deepseek.com/',
    iconUrl: deepseekIconUrl,
    iconFileName: 'deepseek.svg',
  },
  {
    id: 'qwen',
    label: '通义千问',
    href: 'https://chat.qwen.ai/',
    iconUrl: qwenIconUrl,
    iconFileName: 'qwen.svg',
  },
  {
    id: 'chatgpt',
    label: 'ChatGPT',
    href: 'https://chatgpt.com/',
    iconUrl: chatgptIconUrl,
    iconFileName: 'chatgpt.svg',
  },
]
