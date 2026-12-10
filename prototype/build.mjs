// Builds dist/index.html: one self-contained file with the vendored Pipeline shell,
// Intel workspace styles, the Feasibility additions, assets and the prototype script (src/app/*.js, joined in order).
import {readFile, writeFile, mkdir, readdir} from 'node:fs/promises'
const here = p => new URL(p, import.meta.url)
const read = p => readFile(here(p), 'utf8')
const dataUri = async p => 'data:image/png;base64,' + (await readFile(here(p))).toString('base64')
const parts = (await readdir(here('src/app/'))).filter(f => f.endsWith('.js')).sort()
const readApp = async () => '(() => {\n' + (await Promise.all(parts.map(f => read('src/app/' + f)))).join('\n') + '\n})();'
const mark = svg => svg.replace('<svg role="img"', '<svg class="assistant-mark" aria-hidden="true" fill="currentColor" width="18" height="18"')
const [shell, intel, account, ours, header, data, emails, stages, app, white, black, chatgpt, claude, personal, support] = await Promise.all([
  read('vendor/pipeline-shell.css'), read('vendor/intel-workspace.css'), read('vendor/account-settings.css'), read('src/feasibility.css'), read('vendor/pipeline-header.html'),
  read('src/data.js'), read('../app/shared/emails.js'), read('../app/shared/stages.js'), readApp(), dataUri('assets/trialagents-mark-white.png'), dataUri('assets/trialagents-mark-black.png'),
  read('assets/chatgpt.svg'), read('assets/claude.svg'), read('vendor/account-personal.html'), read('vendor/account-support.html')])
const headerHtml = header.replace('/trialagents-mark-white.png', white).replace('TrialAgents Pipeline', 'TrialAgents<span class="brand-dot" aria-hidden="true"> · </span>Feasibility')
  .replace('<div class="workspace-title">', '<div class="workspace-title">' + '<button type="button" class="rail-toggle" aria-label="Hide sidebar" title="Hide sidebar" aria-expanded="true" aria-controls="rail"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/></svg></button>')
  .replace('.intel-app{min-height:0} h1{margin:0}</style>', '.intel-app{min-height:0} h1{margin:0}' + '.workspace-title h1 .brand-dot{color:#03b585;font-weight:900}.workspace-title>button.rail-toggle{display:grid;place-items:center;width:36px;height:36px;margin:0 2px 0 -6px;border:1px solid transparent;border-radius:8px;color:#c7d6d0;background:transparent}.workspace-title>button.rail-toggle:hover{background:#1d2a24;border-color:#2e4238;color:#f2f5f3}.workspace-title>button.rail-toggle:focus-visible{outline:2px solid #6fbf95;outline-offset:2px}' + '</style>').replace('Open Pipeline in an assistant', 'Open Feasibility in an assistant')
const marks = 'window.FEASIBILITY_MARKS=' + JSON.stringify({ChatGPT: mark(chatgpt), Claude: mark(claude)}) + ';window.FEASIBILITY_ACCOUNT=' + JSON.stringify({Personal: personal, Support: support}) + ';'
const script = s => '<script>' + s.replace(/<\/script/gi, '<\\/script') + '</script>'
const html = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="' + black + '" type="image/png"><title>TrialAgents · Feasibility</title>' +
  '<style>' + shell + '</style><style>' + intel + '</style><style>' + account + '</style><style>' + ours + '</style>' +
  headerHtml + '<div class="layout"><aside id="rail"></aside><main id="app"></main></div><dialog class="drawer" id="drawer"></dialog><div id="notice" role="status" aria-live="polite"></div>' +
  script(marks) + script(data) + script(emails) + script(stages) + script(app) + '</html>'
await mkdir(here('dist/'), {recursive: true})
await writeFile(here('dist/index.html'), html)

// dist/web/: the same page for feasibility.trialagents.com, served by the Intel web app under a strict CSP
// (script-src 'self'): the scripts move to one file, loaded from /feasibility-assets/. Styles stay inline (allowed).
const js = [marks, data, emails, stages, app].join('\n;\n')
const webHtml = html.replace(script(marks) + script(data) + script(emails) + script(stages) + script(app), '<script src="/feasibility-assets/feasibility.js"></script>')
if (webHtml === html) throw new Error('web build: scripts not found')
await mkdir(here('dist/web/'), {recursive: true})
await writeFile(here('dist/web/feasibility.html'), webHtml)
await writeFile(here('dist/web/feasibility.js'), js)
console.log('dist/web/', Math.round(webHtml.length / 1024) + ' KB page,', Math.round(js.length / 1024) + ' KB script')
console.log('dist/index.html', Math.round(html.length / 1024) + ' KB')

// dist/emails/: every email as a standalone HTML file, plus index.html to review them side by side.
// These use the hosted logo, as sent emails do. Example data only.
new Function(emails)()
const M = globalThis.FEASIBILITY_EMAILS, LOGO = 'https://intel.trialagents.com/trialagents-mark-black.png'
const base = {org: 'Example Bio', user: 'Alex Example', userEmail: 'alex@example.com', site: 'Klinikum Nordstadt', contact: 'Henrike', project: 'Full feasibility · EX-310 Phase 2b in IPF',
  questionnaire: 'Full feasibility questionnaire', openUntil: '30 Dec 2026', previous: '18 Dec 2026', outstanding: ['Ospedale San Lorenzo', 'Szpital Wojewódzki Pomorze'], answered: '3 of 7 sites', cdaPending: false, link: 'https://feasibility.trialagents.com/r/r1', message: '', started: true,
  cda: true, cdaWaits: 'the documents and questions', question: 'Can patients diagnosed by surgical lung biopsy before 2022 be counted under I2?',
  answer: 'Yes, if they would meet the 2022 guideline.', asked: 'Henrike Vogel', reason: 'We already run two IPF studies.', date: '4 Dec 2026', by: 'Henrike Vogel', answers: '15 of 15',
  files: '3 files', progress: '3 of 7 sites', role: 'Editor', expires: '23 Dec 2026', returnedBy: 'Giulia Ferri', colleague: 'Anna', addedBy: 'Tomasz Lewandowski',
  items: [['Full feasibility · EX-310 Phase 2b in IPF', [['Responses to assess', '2'], ['Signed CDAs to confirm', '1'], ['Open site questions', '1']]]]}
const per = {teamFollowUpReply: {question: 'Do the 96 patients include those in the Phase 3 study?', answer: 'No, the 14 patients in the Phase 3 study are excluded.'}, siteFollowUp: {question: 'Do the 96 patients include those in the Phase 3 study?'},
  teamDeadline: {openUntil: '8 Dec 2026'}, siteReminder: {automatic: true, cdaPending: true, started: false}, siteClosed: {site: 'Szpital Wojewódzki Pomorze', contact: 'Tomasz'}, teamDeclined: {site: 'Ospedale San Bruno', asked: 'Marco Rinaldi'}, teamCdaReturned: {site: 'Centro Polmonare Adriatico'},
  siteColleague: {site: 'Szpital Wojewódzki Pomorze'}, siteSelected: {site: 'Klinikum Nordstadt'}, siteCdaReminder: {site: 'Szpital Wojewódzki Pomorze', contact: 'Tomasz'}}
await mkdir(here('dist/emails/'), {recursive: true})
const all = []
for (const key of Object.keys(M.T)) {
  const m = M.render(key, {...base, ...(per[key] || {})}, LOGO); all.push(m)
  await writeFile(here('dist/emails/' + key + '.html'), m.html); await writeFile(here('dist/emails/' + key + '.txt'), 'From: ' + m.from + '\n' + (m.replyTo ? 'Reply-To: ' + m.replyTo + '\n' : '') + 'Subject: ' + m.subject + '\n\n' + m.text + '\n')
}
const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
await writeFile(here('dist/emails/index.html'), '<!doctype html><meta charset="utf-8"><title>TrialAgents Feasibility emails</title><body style="margin:0;padding:24px;background:#eef2ef;font:14px/1.5 Inter,Arial,sans-serif;color:#102018"><h1 style="font-size:22px">TrialAgents Feasibility emails</h1><p>All from ' + esc(M.fromHeader('Example Bio', 'Alex Example')) + '. Example data.</p>' +
  all.map(m => '<section style="margin:28px 0"><h2 style="font-size:15px;margin:0 0 4px">' + esc(m.key) + ' · ' + m.audience + '</h2><p style="margin:0 0 8px;color:#46564e">' + esc(M.T[m.key].when) + '<br>Subject: <strong>' + esc(m.subject) + '</strong>' + (m.replyTo ? '<br>Reply-To: ' + esc(m.replyTo) : '') + '</p><iframe style="width:100%;max-width:700px;height:760px;border:1px solid #cfdad3;border-radius:10px;background:#fff" srcdoc="' + esc(m.html) + '"></iframe></section>').join('') + '</body>')
console.log('dist/emails/', all.length, 'emails')
