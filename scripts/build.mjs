// Builds the production web app into dist/ (copied from TrialAgents Outsource's build):
//   dist/feasibility.html         the page served at https://feasibility.trialagents.com/ and /r/<token>
//   dist/feasibility.js           the script it loads from /feasibility-assets/feasibility.js
//   dist/feasibility-claude.html  the same app as one self-contained MCP App view for Claude (app/web/claude.js)
//   dist/feasibility-chatgpt.html the same app as one self-contained MCP App view for ChatGPT (app/web/chatgpt.js)
//   dist/emails/                  every email as HTML and text, with index.html to review them together
// The website offers both assistants; each panel knows only its own host (its name, mark and nothing of the other),
// and its script is minified, so no comment or web-only text names another assistant (tests/naming.test.mjs).
// The page has no inline script, so the app route can serve it with script-src 'self'. Styles and the header are the
// prototype's vendored Pipeline shell and Intel workspace styles, with the Feasibility additions.
import {readFile, writeFile, mkdir} from 'node:fs/promises'
import {build, transform} from 'esbuild'
const here = p => new URL(p, import.meta.url)
const read = p => readFile(here(p), 'utf8')
const dataUri = async p => 'data:image/png;base64,' + (await readFile(here(p))).toString('base64')
const mark = svg => svg.replace('<svg role="img"', '<svg class="assistant-mark" aria-hidden="true" fill="currentColor" width="18" height="18"')
const SHARED = ['emails', 'stages', 'questionnaire', 'views', 'templates']
const [shell, intel, account, ours, extra, header, client, app, white, black, chatgpt, claude, ...shared] = await Promise.all([
  read('../prototype/vendor/pipeline-shell.css'), read('../prototype/vendor/intel-workspace.css'), read('../prototype/vendor/account-settings.css'), read('../prototype/src/feasibility.css'), read('../app/web/app.css'),
  read('../prototype/vendor/pipeline-header.html'), read('../app/web/client.js'), read('../app/web/app.js'),
  dataUri('../prototype/assets/trialagents-mark-white.png'), dataUri('../prototype/assets/trialagents-mark-black.png'), read('../prototype/assets/chatgpt.svg'), read('../prototype/assets/claude.svg'),
  ...SHARED.map(n => read('../app/shared/' + n + '.js'))])
// The header as the reviewed prototype has it: the brand with its dot and the sidebar toggle (prototype/build.mjs).
const headerHtml = header.replace('/trialagents-mark-white.png', white).replace('TrialAgents Pipeline', 'TrialAgents<span class="brand-dot" aria-hidden="true"> · </span>Feasibility')
  .replace('<div class="workspace-title">', '<div class="workspace-title">' + '<button type="button" class="rail-toggle" aria-label="Hide sidebar" title="Hide sidebar" aria-expanded="true" aria-controls="rail"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/></svg></button>')
  .replace('.intel-app{min-height:0} h1{margin:0}</style>', '.intel-app{min-height:0} h1{margin:0}' + '.workspace-title h1 .brand-dot{color:#03b585;font-weight:900}.workspace-title>button.rail-toggle{display:grid;place-items:center;width:36px;height:36px;margin:0 2px 0 -6px;border:1px solid transparent;border-radius:8px;color:#c7d6d0;background:transparent}.workspace-title>button.rail-toggle:hover{background:#1d2a24;border-color:#2e4238;color:#f2f5f3}.workspace-title>button.rail-toggle:focus-visible{outline:2px solid #6fbf95;outline-offset:2px}' + '</style>').replace('Open Pipeline in an assistant', 'Open Feasibility in an assistant')
const html = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><link rel="icon" href="' + black + '" type="image/png"><title>TrialAgents · Feasibility</title>' +
  '<style>' + shell + '</style><style>' + intel + '</style><style>' + account + '</style><style>' + ours + '</style><style>' + extra + '</style>' +
  headerHtml + '<div class="layout"><aside id="rail"></aside><main id="app"></main></div><dialog class="drawer" id="drawer"></dialog><div id="notice" role="status" aria-live="polite"></div>' +
  '<script src="/feasibility-assets/feasibility.js" defer></script></html>'
if (/<script(?![^>]*\ssrc=)/i.test(html)) throw new Error('The page must not contain inline scripts')
const MARKS = {ChatGPT: mark(chatgpt), Claude: mark(claude)}
// Each assistant's published listing, once it is live (app/web/listings.json): the website's Open in / Draft with buttons open it.
const LISTING_HOSTS = {ChatGPT: ['chatgpt.com'], Claude: ['claude.ai', 'claude.com']}
const listings = Object.fromEntries(Object.entries(JSON.parse(await read('../app/web/listings.json'))).filter(([n, url]) => {
  if (!url) return false
  const u = new URL(url)
  if (u.protocol !== 'https:' || !LISTING_HOSTS[n]?.includes(u.hostname)) throw new Error('app/web/listings.json: ' + n + ' must be an https ' + (LISTING_HOSTS[n] || []).join(' or ') + ' address')
  return true
}))
const settings = (assistants, extra = {}) => 'window.FEASIBILITY_ASSISTANTS=' + JSON.stringify(assistants) + ';window.FEASIBILITY_MARKS=' + JSON.stringify(Object.fromEntries(assistants.map(n => [n, MARKS[n]]))) + ';' +
  Object.entries(extra).map(([k, v]) => 'window.' + k + '=' + JSON.stringify(v) + ';').join('') + '\n'
const code = [...shared, client, app].join('\n;\n') + '\n'
const js = '// TrialAgents Feasibility web app. Built by scripts/build.mjs from app/shared/*.js, app/web/client.js and app/web/app.js.\n' +
  settings(['ChatGPT', 'Claude'], {FEASIBILITY_LISTINGS: listings}) + code
// A panel: the page with its scripts inline (an MCP App view is one HTML document and loads nothing), the host bridge first.
const inline = code => '<script>' + code.replace(/<\/script/gi, '<\\/script') + '</script>'
const minify = async code => (await transform(code, {minify: true, target: 'es2022', legalComments: 'none'})).code
async function panel(assistant, entry) {
  const bridge = (await build({entryPoints: [here(entry).pathname], bundle: true, write: false, format: 'iife', target: 'es2022', minify: true, legalComments: 'none'})).outputFiles[0].text
  const script = await minify(settings([assistant]) + code)
  return html.replace('<script src="/feasibility-assets/feasibility.js" defer></script>', () => inline(bridge) + inline(script))
}
const claudeHtml = await panel('Claude', '../app/web/claude.js'), chatgptHtml = await panel('ChatGPT', '../app/web/chatgpt.js')
await mkdir(here('../dist/'), {recursive: true})
await writeFile(here('../dist/feasibility-claude.html'), claudeHtml)
await writeFile(here('../dist/feasibility-chatgpt.html'), chatgptHtml)
await writeFile(here('../dist/feasibility.html'), html)
await writeFile(here('../dist/feasibility.js'), js)
console.log('dist/feasibility.html', Math.round(html.length / 1024) + ' KB · dist/feasibility.js', Math.round(js.length / 1024) + ' KB · dist/feasibility-claude.html', Math.round(claudeHtml.length / 1024) + ' KB · dist/feasibility-chatgpt.html', Math.round(chatgptHtml.length / 1024) + ' KB')

// dist/emails/: every email as it is sent (example data), as the prototype writes them.
new Function(shared[0])()
const M = globalThis.FEASIBILITY_EMAILS, LOGO = 'https://intel.trialagents.com/trialagents-mark-black.png'
const base = {org: 'Example Bio', user: 'Alex Example', userEmail: 'alex@example.com', site: 'Klinikum Nordstadt', contact: 'Henrike', project: 'Full feasibility · EX-310 Phase 2b in IPF', questionnaire: 'Full feasibility questionnaire',
  openUntil: '30 Dec 2026', previous: '18 Dec 2026', outstanding: ['Ospedale San Lorenzo'], answered: '3 of 7 sites', link: 'https://feasibility.trialagents.com/r/example', message: '', started: true, cda: true, cdaWaits: 'the questions',
  question: 'Can patients diagnosed by surgical lung biopsy before 2022 be counted under I2?', answer: 'Yes, if they would meet the 2022 guideline.', asked: 'Henrike Vogel', reason: 'We already run two IPF studies.', date: '4 Dec 2026', by: 'Henrike Vogel',
  answers: '15 of 15', files: '3 files', progress: '3 of 7 sites', role: 'Editor', expires: '23 Dec 2026', returnedBy: 'Giulia Ferri', colleague: 'Anna', addedBy: 'Tomasz Lewandowski', items: [['Full feasibility · EX-310 Phase 2b in IPF', [['Responses to assess', '2']]]]}
await mkdir(here('../dist/emails/'), {recursive: true})
for (const key of Object.keys(M.T)) {
  const m = M.render(key, base, LOGO)
  await writeFile(here('../dist/emails/' + key + '.html'), m.html); await writeFile(here('../dist/emails/' + key + '.txt'), 'From: ' + m.from + '\n' + (m.replyTo ? 'Reply-To: ' + m.replyTo + '\n' : '') + 'Subject: ' + m.subject + '\n\n' + m.text + '\n')
}
console.log('dist/emails/', Object.keys(M.T).length, 'emails')
