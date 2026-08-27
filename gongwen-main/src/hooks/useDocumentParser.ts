import { useMemo } from 'react'
import { parseGongwenMarkdown } from '../parser'
import type { GongwenAST } from '../types/ast'

/** 将文本实时解析为公文 AST */
export function useDocumentParser(text: string): GongwenAST {
  return useMemo(() => parseGongwenMarkdown(text), [text])
}
