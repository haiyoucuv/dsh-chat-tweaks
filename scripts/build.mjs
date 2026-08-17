
import { build } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = join(__dirname, '..')
const PLUGIN_ID = 'dsh-chat-tweaks'

/** Client-bundle externals: resolved by the module loader's require at runtime. */
const externals = [
  '@deepseek-ai/cordis',
  '@deepseek-ai/dsh-client-runtime/client',
  '@deepseek-ai/dsh-client-locale',
  '@deepseek-ai/dsh-client-ui-primitives',
  '@deepseek-ai/dsh-client-ui-slots',
  '@deepseek-ai/dsh-client-ui-conversation',
  'react',
  'react/jsx-runtime',
]

/** Read a css module, keep its authored _dct_ class names, and return the
 * style-tag injection snippet (data-plugin-css dedupe, like the stock plugins). */
function styleSnippet(relCssPath, tagId) {
  const css = readFileSync(join(rootDir, 'src', 'client', relCssPath), 'utf8')
  return (
    'var css=' + JSON.stringify(css) + ';' +
    "if(typeof document!=='undefined'&&document.querySelector('style[data-plugin-css='+JSON.stringify(" + JSON.stringify(tagId) + ")+']')===null){" +
    "var tag=document.createElement('style');tag.dataset.plugin=" + JSON.stringify(PLUGIN_ID) + ';tag.dataset.pluginCss=' +
    'JSON.stringify(' + JSON.stringify(tagId) + ');tag.textContent=css;document.head.appendChild(tag);}'
  )
}

async function main() {
  mkdirSync(join(rootDir, 'lib'), { recursive: true })

  // --- node half: plain ESM, external imports stay bare (Host resolves them) ---
  const nodeResult = await build({
    entryPoints: [join(rootDir, 'src', 'index.ts')],
    bundle: false,
    format: 'esm',
    platform: 'node',
    target: 'es2022',
    write: false,
    logLevel: 'silent',
  })
  writeFileSync(join(rootDir, 'lib', 'index.js'), nodeResult.outputFiles[0].text, 'utf8')

  // --- client half: IIFE bundle wrapped in __ModuleLoader__.load ---
  const result = await build({
    entryPoints: [join(rootDir, 'src', 'client', 'index.tsx')],
    bundle: true,
    format: 'iife',
    globalName: '__DCT__',
    platform: 'browser',
    target: 'es2020',
    jsx: 'automatic',
    external: externals,
    loader: { '.tsx': 'tsx', '.ts': 'ts', '.css': 'text' },
    write: false,
    minify: true,
    sourcemap: false,
    logLevel: 'silent',
  })

  let raw = result.outputFiles[0].text.trim()
  const marker = 'var __DCT__='
  const mIdx = raw.indexOf(marker)
  if (mIdx === -1) throw new Error('unexpected esbuild iife shape: ' + raw.slice(0, 80))
  const body = raw.slice(mIdx + marker.length)
  const iife = body.trim().replace(/;$/, '')

  const styleSnippets = [
    styleSnippet('ModelSelect.module.css', PLUGIN_ID + '/ModelSelect.module.css'),
    styleSnippet('SettingsSection.module.css', PLUGIN_ID + '/SettingsSection.module.css'),
  ].join(String.fromCharCode(10) + '    ')

  const NL = String.fromCharCode(10)
  const wrapped =
    'window.__ModuleLoader__.load({' + NL +
    "  id: '" + PLUGIN_ID + "'," + NL +
    '  factory: (require) => {' + NL +
    '    var module = { exports: {} };' + NL +
    '    var exports = module.exports;' + NL +
    "    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });" + NL +
    '    ' + styleSnippets + NL +
    '    const __exp = ' + iife + ';' + NL +
    '    module.exports = __exp;' + NL +
    '    return module.exports;' + NL +
    '  }' + NL +
    '});' + NL

  writeFileSync(join(rootDir, 'lib', 'client.js'), wrapped, 'utf8')

  console.log('built lib/index.js (' + nodeResult.outputFiles[0].text.length + ' bytes)')
  console.log('built lib/client.js (' + wrapped.length + ' bytes)')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
