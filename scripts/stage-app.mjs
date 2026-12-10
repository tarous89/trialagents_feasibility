// Installs this revision of Feasibility into a checkout of the Intel web app (tarous89/intel_agent_app), as Pipeline, CTIS
// and Outsource are: the server code under app/lib/feasibility, the routes, the worker, the built pages under
// public/feasibility-assets and the MCP server for Claude and ChatGPT under app/lib/feasibility/mcp.
// Edits to Intel's own files are not a patch: Outsource's and CTIS's patches stopped applying once Intel moved on. Each
// edit in integration/intel-app/edits.mjs is an exact search-and-replace that is checked (its text must be found once)
// and idempotent (an edit already made is recognised and skipped), so the script can run again on the same checkout.
//   npm run build && node scripts/stage-app.mjs /path/to/intel_agent_app
import {cp, mkdir, readFile, rm, writeFile, access} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import path from 'node:path'
import {EDITS} from '../integration/intel-app/edits.mjs'
const target = process.argv[2]
if (!target) throw Error('Usage: node scripts/stage-app.mjs /path/to/intel_agent_app')
const host = path.resolve(target), src = path.resolve('integration/intel-app')
const exists = f => access(f).then(() => true, () => false)
const count = (s, part) => s.split(part).length - 1

// 1. Edits to Intel's files: all checked before any is written, so a checkout that has moved on is left unchanged.
const plan = []
for (const e of EDITS) {
  const file = path.join(host, e.file)
  const text = (await exists(file)) ? await readFile(file, 'utf8') : (e.create ? '' : null)
  if (text === null) throw Error(e.file + ' is missing: ' + e.why)
  plan.push({e, file, text})
}
const out = new Map()
for (const {e, file, text} of plan) {
  const s = out.get(file) ?? text
  // Already made: its replacement is there (each replacement is written to be distinctive).
  if (s.includes(e.replace)) { out.set(file, s); continue }
  if (e.create && !s) { out.set(file, e.replace); continue }
  const n = count(s, e.find)
  if (n !== 1) throw Error(e.file + ': expected the text once, found ' + n + ' times (' + e.why + '). Nothing was changed.')
  out.set(file, s.replace(e.find, () => e.replace))
}
for (const [file, s] of out) { await mkdir(path.dirname(file), {recursive: true}); await writeFile(file, s) }

// 2. The server code, the shared code, the types, the adapter and the MCP server.
const lib = host + '/app/lib/feasibility'
await rm(lib, {recursive: true, force: true})
await cp('app/server', lib + '/server', {recursive: true})
await cp('app/shared', lib + '/shared', {recursive: true})
for (const f of ['types.d.mts', 'store.d.mts', 'respond.d.mts', 'billing.d.mts', 'directory.d.mts', 'live.d.mts', 'params.d.mts', 'mail.d.mts']) await cp(src + '/types/' + f, lib + '/server/' + f)
await cp(src + '/adapter.ts', lib + '/adapter.ts')
// The MCP server sits beside server/ and shared/ there, so its import of the shared code moves up one level less.
await mkdir(lib + '/mcp', {recursive: true})
for (const f of ['tools.mjs', 'http.mjs', 'chatgpt-operations.mjs']) if (await exists('mcp/' + f)) await writeFile(lib + '/mcp/' + f, (await readFile('mcp/' + f, 'utf8')).replaceAll("'../app/shared/", "'../shared/").replaceAll("'../app/server/", "'../server/"))
await cp(src + '/types/mcp-http.d.mts', lib + '/mcp/http.d.mts')
const sha = execFileSync('git', ['rev-parse', 'HEAD']).toString().trim()
if (!/^[0-9a-f]{40}$/.test(sha)) throw Error('Could not read this repository\'s commit')
await writeFile(lib + '/SOURCE.md', 'Vendored from https://github.com/tarous89/trialagents_feasibility at ' + sha + ' by scripts/stage-app.mjs. Edit it there, not here.\n')

// 3. Routes, the worker and the built pages. The prototype's old assets are replaced, not merged.
await cp(src + '/app', host + '/app', {recursive: true})
await cp(src + '/tests', host + '/tests', {recursive: true})
await cp(src + '/worker.mjs', host + '/scripts/feasibility-worker.mjs')
await rm(host + '/public/feasibility-assets', {recursive: true, force: true})
await mkdir(host + '/public/feasibility-assets', {recursive: true})
for (const f of ['feasibility.html', 'feasibility.js', 'feasibility-claude.html', 'feasibility-chatgpt.html']) await cp('dist/' + f, host + '/public/feasibility-assets/' + f)
console.log('Staged into', host, '(' + EDITS.length + ' edits checked)')
