import {
  analyzeDocumentQuality,
  applyQualityIssue,
  summarizeQualityIssues,
  undoQualityIssueFix,
  type QualityAppliedFix,
  type QualityCheckResult,
  type QualityIssue,
} from './qualityCheck'

export interface QualityTextSource {
  id: string
  label: string
  locationLabel?: string
  text: string
}

export interface QualitySourceApplyResult {
  sources: QualityTextSource[]
  fix: QualityAppliedFix
}

export interface QualitySourceUndoResult {
  sources: QualityTextSource[]
  count: number
}

export function analyzeQualitySources(sources: readonly QualityTextSource[]): QualityCheckResult {
  const issues = sources.flatMap((source) => analyzeDocumentQuality(source.text, {
    id: source.id,
    label: source.label,
    locationLabel: source.locationLabel,
  }).issues)
  return { issues, summary: summarizeQualityIssues(issues) }
}

export function applyIssueToSource(
  sources: readonly QualityTextSource[],
  issue: QualityIssue,
): QualitySourceApplyResult | null {
  const targetIndex = sources.findIndex((source) => source.id === issue.sourceId)
  if (targetIndex === -1) return null
  const result = applyQualityIssue(sources[targetIndex].text, issue)
  if (!result) return null

  return {
    sources: sources.map((source, index) => (
      index === targetIndex ? { ...source, text: result.text } : source
    )),
    fix: { ...result.appliedFix, sourceId: issue.sourceId },
  }
}

export function undoIssueInSource(
  sources: readonly QualityTextSource[],
  fix: QualityAppliedFix,
): QualitySourceUndoResult {
  const targetIndex = sources.findIndex((source) => source.id === fix.sourceId)
  if (targetIndex === -1) return { sources: [...sources], count: 0 }
  const result = undoQualityIssueFix(sources[targetIndex].text, fix)
  return {
    sources: sources.map((source, index) => (
      index === targetIndex ? { ...source, text: result.text } : source
    )),
    count: result.count,
  }
}
