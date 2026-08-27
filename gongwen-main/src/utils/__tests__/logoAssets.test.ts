import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

function hashFile(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

describe('logo assets', () => {
  it('uses the requested source image for the primary logo asset', () => {
    const requestedSource = 'D:\\Code\\公文排版助手\\ChatGPT Image 2026年7月29日 16_45_42.png'
    const primaryLogo = fileURLToPath(new URL('../../../public/gongwen-logo.png', import.meta.url))

    expect(hashFile(primaryLogo)).toBe(hashFile(requestedSource))
  })
})
