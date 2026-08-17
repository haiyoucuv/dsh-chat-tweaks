// Idempotently expose the dsh-chat-tweaks settings namespace to the browser
// settings client. This DSH version gates browser-visible namespaces behind a
// hardcoded allowlist (WEB_SETTINGS_NAMESPACES) in
// @deepseek-ai/dsh-host-apiproxy — the design defers plugin-side exposure, so
// the deployment owner must add the namespace there. Run this after a profile
// reinstall or a dsh upgrade that restored the package:
//
//   node scripts/patch-apiproxy.mjs
//
// It patches BOTH the profile node_modules copy (used by the running loader)
// and, when present, the npx checkout copy, then prints the resulting list.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const NS = 'dsh-chat-tweaks'

const __dirname = dirname(fileURLToPath(import.meta.url))
const pluginRoot = join(__dirname, '..')

// Candidate locations of the deployed dsh-host-apiproxy lib (highest priority
// first): the profile store the loader resolves from, then the npx checkout.
const candidates = [
  process.env.DSH_HOME
    ? join(process.env.DSH_HOME, 'profiles', 'node_modules', '@deepseek-ai', 'dsh-host-apiproxy', 'lib', 'index.js')
    : join(process.env.USERPROFILE, '.dsh', 'profiles', 'node_modules', '@deepseek-ai', 'dsh-host-apiproxy', 'lib', 'index.js'),
  // npx cache checkout (global CLI install): patch if present so both copies agree.
  join(pluginRoot, 'node_modules', '@deepseek-ai', 'dsh-host-apiproxy', 'lib', 'index.js'),
]

const MARKER = '// dsh-chat-tweaks exposure (patch-apiproxy.mjs)'
const START = 'const WEB_SETTINGS_NAMESPACES = ['
const END = '];'

function patchFile(path) {
  if (!existsSync(path)) return { path, patched: false, reason: 'missing' }
  let text = readFileSync(path, 'utf8')
  const start = text.indexOf(START)
  if (start === -1) return { path, patched: false, reason: 'WEB_SETTINGS_NAMESPACES not found' }
  const end = text.indexOf(END, start)
  if (end === -1) return { path, patched: false, reason: 'list terminator not found' }
  const listText = text.slice(start, end + END.length)
  if (listText.includes(`"${NS}"`)) return { path, patched: false, reason: 'already exposed' }
  const insert = `\n\t"${NS}",\n\t${MARKER}`
  text = text.slice(0, end) + insert + text.slice(end)
  writeFileSync(path, text)
  return { path, patched: true, reason: 'patched' }
}

const results = []
for (const candidate of candidates) {
  if (candidate.includes('node_modules') && candidate.includes('dsh-chat-tweaks') && !existsSync(candidate)) continue
  results.push(patchFile(candidate))
}

for (const r of results) {
  console.log(`${r.patched ? 'PATCHED' : 'SKIPPED'} ${r.reason}: ${r.path}`)
}

if (!results.some((r) => r.patched)) {
  console.log('Nothing to patch. If your deployment keeps dsh-host-apiproxy elsewhere, add this line to')
  console.log('its WEB_SETTINGS_NAMESPACES list (in lib/index.js):')
  console.log(`  "${NS}",`)
  process.exit(1)
}
console.log(`\nDone. Restart the web server (dsh web) for the namespace "${NS}" to become browser-visible.`)
