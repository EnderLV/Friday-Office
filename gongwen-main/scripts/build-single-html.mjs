import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = resolve(fileURLToPath(new URL('..', import.meta.url)))
const version = (process.env.APP_VERSION || 'v2026.8.26@LvWB').trim()
const outputName = `Friday-gongwen-${version}.html`
const distDir = join(rootDir, 'dist')
const indexPath = join(distDir, 'index.html')
const outputPath = join(distDir, outputName)

function runNodeScript(scriptPath, args, env = {}) {
  execFileSync(process.execPath, [scriptPath, ...args], {
    cwd: rootDir,
    env: { ...process.env, ...env },
    stdio: 'inherit',
  })
}

function mimeType(filePath) {
  const name = basename(filePath).toLowerCase()
  if (name.endsWith('.png')) return 'image/png'
  if (name.endsWith('.svg')) return 'image/svg+xml'
  if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'image/jpeg'
  return 'application/octet-stream'
}

function toDataUri(filePath) {
  const data = readFileSync(filePath).toString('base64')
  return `data:${mimeType(filePath)};base64,${data}`
}

function inlineLinkedAsset(html, href) {
  const normalized = href.replace(/^\.\//, '')
  const filePath = join(distDir, normalized)
  if (!existsSync(filePath)) return html
  const escapedHref = href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return html.replace(new RegExp(`href="${escapedHref}"`, 'g'), `href="${toDataUri(filePath)}"`)
}

runNodeScript(join(rootDir, 'node_modules', 'typescript', 'bin', 'tsc'), ['-b'])
runNodeScript(join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js'), ['build'], { SINGLE_FILE: '1' })

let html = readFileSync(indexPath, 'utf8')
html = inlineLinkedAsset(html, './favicon.png')
html = inlineLinkedAsset(html, './pwa-192x192.png')
writeFileSync(indexPath, html)
writeFileSync(outputPath, html)

console.log(`Single HTML written to ${outputPath}`)
