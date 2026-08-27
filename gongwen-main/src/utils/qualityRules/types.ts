export type QualityIssueCategory =
  | 'sensitive'
  | 'typo'
  | 'idiom'
  | 'collocation'
  | 'suspectedTypo'
  | 'punctuation'
  | 'uncommon'
  | 'repetition'
  | 'spacing'

export type QualityIssueSeverity = 'high' | 'medium' | 'low'

export interface TextRule {
  id: string
  term: string
  replacement: string
  suggestion: string
  category: Exclude<QualityIssueCategory, 'punctuation' | 'repetition' | 'spacing'>
  severity: QualityIssueSeverity
  safeFixable: boolean
  message: string
}

export type SensitiveRule = TextRule & { category: 'sensitive' }
export type ConfusionRule = TextRule & { category: 'suspectedTypo' }

