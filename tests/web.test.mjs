// Step 4: browser test of the production web app against the real server code (scripts/dev-server.mjs).
// A sponsor starts with the example project and deletes it, plans two projects (sites copied from the first), drafts a
// questionnaire with the three new question types and a CDA where the questions wait, meets the plan gate, upgrades
// and sends; the site opens its link, sees the locked cards, downloads and uploads the CDA; the sponsor marks it final;
// the site answers with row comments and an added budget line, adds a colleague and submits late; the sponsor answers,
// follows up, rates, sets stages with a comment, records the selection and sends a Backup notice. Then live updates,
// archive and restore, extend, close and reopen, the logs, and three widths with no errors, overflow or native dialogs.
// Screenshots go to the scratchpad, not the repository. Skipped when Playwright is not installed.
import {test, before, after} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {mkdirSync} from 'node:fs'
import {startDevServer} from '../scripts/dev-server.mjs'

let chromium = null
try { chromium = createRequire(import.meta.url)('playwright').chromium } catch {
  try { chromium = createRequire(execFileSync('npm', ['root', '-g']).toString().trim() + '/')('playwright').chromium } catch {}
}
const SHOTS = process.env.FEASIBILITY_SHOTS || ''
if (SHOTS) mkdirSync(SHOTS, {recursive: true})
let server, browser
const errors = [], dialogs = []
before(async () => {
  if (!chromium) return
  execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/build.mjs', import.meta.url))])
  server = await startDevServer(4391)
  browser = await chromium.launch()
})
after(async () => { if (errors.length) console.error('PAGE ERRORS', errors); await browser?.close(); await server?.close() })

async function as(email, width = 1440) {
  const ctx = await browser.newContext({viewport: {width, height: 1000}, acceptDownloads: true})
  await ctx.addCookies([{name: 'dev_user', value: encodeURIComponent(email), url: server.origin}])
  const page = await ctx.newPage()
  page.on('pageerror', e => errors.push(email + ': ' + e.message))
  page.on('console', m => { if (m.type() === 'error' && !/favicon|EventSource|Failed to load resource/.test(m.text())) errors.push(email + ': ' + m.text()) })
  // Native dialogs are never used: in-page dialogs only.
  page.on('dialog', d => { dialogs.push(email + ': ' + d.message()); d.dismiss() })
  return page
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({path: SHOTS + '/' + name + '.png', fullPage: false}) }
const today = () => new Date().toISOString().slice(0, 10)
const addDays = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10) }
const notice = page => page.locator('#notice')
const confirm = async (page, label) => { await page.locator('#confirm-dialog[open] button.primary').click(); if (label) await page.locator('#confirm-dialog[open]').waitFor({state: 'detached'}).catch(() => {}) }
const api = (email, op, input, extra = {}) => fetch(server.origin + '/api/feasibility', {method: 'POST', headers: {'Content-Type': 'application/json', Cookie: 'dev_user=' + encodeURIComponent(email)}, body: JSON.stringify({op, input, ...extra})}).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error); return j })
const mailTo = async to => (await (await fetch(server.origin + '/dev/mail')).json()).filter(m => m.to === to)
const until = async (fn, ms = 6000) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('Timed out waiting for ' + String(fn).slice(0, 200)); await new Promise(r => setTimeout(r, 200)) } }
const S = page => page.evaluate(() => ({...window.feasibility.S, sup: undefined}))

const SPONSOR = 'alex@example.com', SITE = 'h.vogel@nordstadt.example', COLLEAGUE = 'lars.petersen@nordstadt.example'
let sponsor, workspace, pre, full, fq, nordstadt

test('App settings open the published ChatGPT listing and keep the Claude copy dialog', {skip: !chromium}, async () => {
  const page = await as('listing@example.com')
  try {
    await page.goto(server.origin + '/#settings/App')
    await page.evaluate(() => { window.open = (...args) => { window.openedListing = args } })
    const cards = page.locator('.assistant-settings-cards')
    await cards.locator('[data-handoff="ChatGPT"]').click()
    assert.deepEqual(await page.evaluate(() => window.openedListing), ['https://chatgpt.com/plugins/plugin_asdk_app_6b1c21b915248191b47561a8bb684fc0', '_blank', 'noopener'])
    assert.equal(await page.locator('#drawer[open]').count(), 0)
    await cards.locator('[data-handoff="Claude"]').click()
    assert.match(await page.locator('#drawer[open]').innerText(), /Continue in Claude/)
  } finally { await page.context().close() }
})

test('the whole flow: example first, two projects, a draft with the new types and a CDA, the plan gate, sending, the site and the decision', {skip: !chromium}, async () => {
  sponsor = await as(SPONSOR)
  await sponsor.goto(server.origin + '/')
  await sponsor.getByRole('heading', {name: /PACE Phase 2 trial in IPF/}).waitFor()
  assert.equal(await sponsor.locator('.example-label').first().textContent(), 'Example data')
  workspace = await sponsor.evaluate(() => window.feasibility.D.workspace)
  await shot(sponsor, 'overview-example')
  // Delete the example project (in-page confirmation).
  await sponsor.getByRole('button', {name: 'Delete example project'}).click()
  await confirm(sponsor)
  await until(async () => (await notice(sponsor).textContent()).includes('Example project deleted'))
  await sponsor.getByRole('heading', {name: 'Projects', exact: true}).waitFor()

  // A first project (a pre-screen) with one site added by hand.
  await sponsor.getByRole('button', {name: '＋ New project'}).click()
  await sponsor.fill('#np-name', 'Pre-screen · EX-310')
  await sponsor.fill('#np-desc', 'Interest and population')
  await sponsor.getByRole('button', {name: 'Create project'}).click()
  await sponsor.getByRole('heading', {name: 'Scope', exact: true}).waitFor()
  pre = (await S(sponsor)).projectId
  await sponsor.click('[data-nav="sites"]')
  await sponsor.locator('[data-add-site]').first().click()
  await sponsor.fill('#as-name', 'Klinikum Nordstadt'); await sponsor.fill('#as-city', 'Hamburg'); await sponsor.fill('#as-country', 'DE'); await sponsor.fill('#as-pi', 'Prof. Henrike Vogel')
  await sponsor.fill('#as-contacts [data-c=firstName]', 'Henrike'); await sponsor.fill('#as-contacts [data-c=lastName]', 'Vogel'); await sponsor.fill('#as-contacts [data-c=email]', SITE); await sponsor.fill('#as-contacts [data-c=title]', 'Principal investigator')
  await sponsor.getByRole('button', {name: 'Add to longlist'}).click()
  await sponsor.locator('.site-link', {hasText: 'Klinikum Nordstadt'}).first().waitFor()

  // A second project with the sites copied from the first.
  await sponsor.click('[data-nav="projects"]')
  await sponsor.getByRole('button', {name: '＋ New project'}).click()
  await sponsor.fill('#np-name', 'Full feasibility · EX-310')
  await sponsor.locator('[name=np-sites][value=copy]').check()
  await sponsor.selectOption('#np-from', pre)
  await sponsor.getByRole('button', {name: 'Create project'}).click()
  await until(async () => (await notice(sponsor).textContent()).includes('with 1 site'))
  full = (await S(sponsor)).projectId
  // The scope, written in the drawer: a summary, two criteria, a facility and an assessment criterion.
  await sponsor.getByRole('button', {name: 'Write scope'}).click()
  await sponsor.fill('#s-summary', 'Phase 2b in idiopathic pulmonary fibrosis.')
  await sponsor.fill('#s-target', '180'); await sponsor.fill('#s-sites', '24')
  for (const [k, text, level] of [['elig', 'Aged 40 or over', 'Inclusion'], ['elig', 'Airway obstruction', 'Exclusion'], ['fac', 'Spirometry and DLCO', 'Required'], ['crit', 'Patient population']]) {
    await sponsor.click('[data-row-add="' + k + '"]')
    const r = sponsor.locator('[data-rows="' + k + '"] .row-input').last()
    await r.locator('input').first().fill(text)
    if (level) await r.locator('select').selectOption(level)
  }
  await sponsor.click('[data-save-scope]')
  await until(async () => (await notice(sponsor).textContent()) === 'Scope saved')
  nordstadt = await sponsor.evaluate(() => window.feasibility.D.projects.find(p => p.id === window.feasibility.S.projectId).sites[0].id)

  // A draft: the builder starts with patients per criterion and the facilities grid from the scope; add a budget and a CDA.
  await sponsor.click('[data-nav="questionnaires"]')
  await sponsor.locator('[data-new-questionnaire]').first().click()
  await sponsor.click('[data-start="new"]')
  await sponsor.locator('[data-qadd="1"]').click()
  const last = sponsor.locator('.section-edit').nth(1).locator('.q-edit').last()
  await last.locator('input[data-k=text]').fill('Expected site budget')
  await last.locator('select[data-k=type]').selectOption('budget')
  await sponsor.click('[data-add-cda]')
  await sponsor.click('[data-cda-preset="Questions wait"]')
  await sponsor.locator('[data-cda-file]').setInputFiles({name: 'CDA template.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 CDA')})
  await sponsor.locator('[data-cda-file]').waitFor({state: 'attached'})
  await until(async () => (await sponsor.locator('.file-chip', {hasText: 'CDA template.pdf'}).count()) > 0)
  await shot(sponsor, 'builder')
  // The Free plan gate: the draft is saved first.
  await sponsor.click('[data-send="draft"]')
  await sponsor.getByRole('heading', {name: 'Sending needs Premium', exact: true}).waitFor()
  fq = await sponsor.evaluate(() => window.feasibility.S.draft.id)
  const saved = await api(SPONSOR, 'project.read', {project: full}, {workspace})
  assert.equal(saved.questionnaires.length, 1); assert.deepEqual(saved.questionnaires[0].sections.flatMap(s => s.questions.map(q => q.type)), ['eligibility', 'grid', 'budget'])
  assert.deepEqual(saved.questionnaires[0].cda.hold, {overview: false, documents: false, questions: true})
  await sponsor.click('#drawer [data-close]')
  // Premium, then send: the deadline, the contacts and the automatic emails disclosed.
  await fetch(server.origin + '/dev/plan?plan=premium', {headers: {Cookie: 'dev_user=' + encodeURIComponent(SPONSOR)}})
  await sponsor.evaluate(() => window.feasibility.refresh())
  await sponsor.click('[data-send="draft"]')
  await sponsor.locator('[data-confirm-send]').waitFor()
  assert.match(await sponsor.locator('[data-auto-emails]').textContent(), /reminders 7 days and 1 day before each site’s deadline.*CDA reminder 7 days after sending.*receipt to a site that submits/)
  await sponsor.check('[data-send-v="' + nordstadt + '"]')
  await sponsor.fill('[data-send-deadline]', addDays(today(), 10))
  await sponsor.click('[data-confirm-send]')
  await until(async () => /Sent to 1 site/.test(await notice(sponsor).textContent()))

  // The site opens its link: the overview, the CDA steps and a locked card for the questions.
  const link = await until(async () => (await mailTo(SITE)).find(m => /invites/.test(m.subject))?.link)
  assert.match(link, /\/r\/[\w-]{32}$/)
  const site = await as(SITE)
  await site.goto(link.replace(/^https?:\/\/[^/]+/, server.origin))
  await site.getByText('Confidentiality agreement').waitFor()
  assert.equal(await site.locator('[data-sup-tab="locked"]').count(), 1)
  await site.click('[data-sup-tab="locked"]')
  await site.getByRole('heading', {name: 'Available once the CDA is final', exact: true}).waitFor()
  await shot(site, 'site-locked')
  // Download, then upload the signed CDA.
  const dl = site.waitForEvent('download')
  await site.locator('[data-sup-cda-download]').first().click()
  assert.equal((await dl).suggestedFilename(), 'CDA template.pdf')
  await site.locator('[data-sup-cda-upload]').setInputFiles({name: 'CDA signed.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 signed')})
  await until(async () => (await site.getByText('Waiting for Alex Example').count()) > 0)
  // A question while the questions wait.
  await site.click('[data-sup-tab="questions"]')
  await site.fill('#ask-text', 'Can patients diagnosed before 2022 be counted?')
  await site.click('[data-sup-ask]')
  await until(async () => (await site.getByText('Can patients diagnosed before 2022 be counted?').count()) > 0)

  // The sponsor marks the CDA final (the email is offered, ticked) from Overview.
  await sponsor.evaluate(() => window.feasibility.refresh())
  await sponsor.click('[data-nav="overview"]')
  await shot(sponsor, 'overview-cda-returned')
  await sponsor.locator('[data-cda-final="' + nordstadt + '"]').first().click()
  assert.equal(await sponsor.locator('[data-outcome-email]').isChecked(), true)
  await sponsor.click('[data-confirm-cda-final]')
  await until(async () => /CDA final for Klinikum Nordstadt; email sent/.test(await notice(sponsor).textContent()))

  // The site answers: counts per row with a comment, the grid, the budget with an added line; then adds a colleague.
  await site.reload()
  await site.locator('.banner.good', {hasText: 'CDA final'}).waitFor()
  const secs = await site.evaluate(() => window.feasibility.VX.questionnaire.sections.map(s => s.id))
  await site.click('[data-sup-tab="' + secs[0] + '"]')
  const rows = site.locator('[data-row]')
  for (let i = 0; i < await rows.count(); i++) await rows.nth(i).fill(String(200 - i * 40))
  await site.locator('[data-row-comment]').nth(1).click()
  await site.locator('tr.row-comment:not([hidden]) textarea').fill('Counted from the ILD registry')
  await site.click('[data-sup-tab="' + secs[1] + '"]')
  await site.locator('[data-cell] select').first().selectOption('On site')
  await site.locator('[data-line]').first().fill('4500')
  await site.locator('[data-line]').nth(1).fill('6800')
  await site.click('[data-budget-add]')
  const added = site.locator('[data-budget-lines] .col-edit').last()
  await added.locator('input').first().fill('Radiation protection application')
  await added.locator('input[type=number]').fill('900')
  await site.click('[data-sup-save]')
  await until(async () => (await notice(site).textContent()) === 'Draft saved')
  await site.click('[data-sup-colleague]', {timeout: 3000}).catch(async () => { const root = site.locator('#pipeline-header'); await root.locator('[data-sup-colleague]').click() })
  await site.fill('#col-first', 'Lars'); await site.fill('#col-last', 'Petersen'); await site.fill('#col-email', COLLEAGUE); await site.fill('#col-title', 'Study coordinator')
  await site.click('[data-add-colleague]')
  await until(async () => /Lars Petersen is invited/.test(await notice(site).textContent()))
  assert.ok(await until(async () => (await mailTo(COLLEAGUE)).length))
  // The deadline passes; the colleague submits, late.
  await server.pg.query('UPDATE feasibility.questionnaire SET deadline=$1 WHERE id=$2', [addDays(today(), -1), fq])
  const colleague = await as(COLLEAGUE)
  await colleague.goto(link.replace(/^https?:\/\/[^/]+/, server.origin))
  await colleague.getByText(/You can still submit until/).waitFor()
  await colleague.click('[data-sup-submit]')
  await confirm(colleague)
  await until(async () => /Answers submitted after the deadline/.test(await notice(colleague).textContent()))
  await shot(colleague, 'site-submitted')
  const r = (await api(SPONSOR, 'project.read', {project: full}, {workspace})).responses[0]
  assert.equal(r.late, true); assert.equal(r.submitted_by_name, 'Lars Petersen')
  const budget = Object.values(r.answers).find(a => a.lines)
  assert.equal(budget.added[0].text, 'Radiation protection application'); assert.equal(budget.added[0].amount, 900)
  assert.ok(Object.values(r.answers).find(a => a.rows && Object.values(a.rows).some(x => x.comment === 'Counted from the ILD registry')))

  // The sponsor answers the question, follows up, rates, sets the stage with a comment, records the selection and
  // sends a Backup notice.
  await sponsor.evaluate(() => window.feasibility.refresh())
  await sponsor.goto(server.origin + '/#' + full + '/responses/' + nordstadt)
  await sponsor.getByRole('heading', {name: /Response from Klinikum Nordstadt/}).waitFor()
  const qid = await sponsor.evaluate(() => window.feasibility.D.projects.find(p => p.id === window.feasibility.S.projectId).responses[0].siteQuestions[0].id)
  await sponsor.fill('#ans-' + qid, 'Yes, if they meet the 2022 guideline.')
  await sponsor.click('[data-answer="' + nordstadt + '|' + qid + '"]')
  await until(async () => /Answer sent/.test(await notice(sponsor).textContent()))
  await sponsor.fill('#new-followup', 'Do the counts include patients in other studies?')
  await sponsor.click('[data-followup="' + nordstadt + '"]')
  await until(async () => /Follow-up sent/.test(await notice(sponsor).textContent()))
  const crit = await sponsor.evaluate(() => window.feasibility.D.projects.find(p => p.id === window.feasibility.S.projectId).scope.criteria[0].id)
  await sponsor.selectOption('[data-rate="' + nordstadt + '|' + crit + '"]', 'Strong')
  await until(async () => (await api(SPONSOR, 'project.read', {project: full}, {workspace})).ratings.length === 1)
  await sponsor.goto(server.origin + '/#' + full + '/assessment')
  await sponsor.locator('[data-stage-comment="' + nordstadt + '"]').click()
  await sponsor.fill('#stage-note-text', 'Largest population; budget call in January')
  await sponsor.click('[data-save-stage-note]')
  await until(async () => /Comment saved/.test(await notice(sponsor).textContent()))
  await sponsor.locator('select[data-segment="' + nordstadt + '"]').selectOption('Backup')
  await sponsor.locator('[data-confirm-outcome]').waitFor()
  await sponsor.click('[data-confirm-outcome]')
  await until(async () => /marked Backup; no email sent/.test(await notice(sponsor).textContent()))
  await sponsor.click('[data-record-selection]')
  await sponsor.fill('#sel-why', 'Backup while budgets are agreed.'); await sponsor.fill('#sel-approver', 'Head of Clinical Operations')
  await sponsor.check('[data-notice-send="' + nordstadt + '"]')
  await sponsor.click('[data-confirm-selection]')
  await until(async () => /Selection recorded; 1 notice sent/.test(await notice(sponsor).textContent()))
  await shot(sponsor, 'assessment')
  const done = await api(SPONSOR, 'project.read', {project: full}, {workspace})
  assert.equal(done.selection.approver, 'Head of Clinical Operations'); assert.ok(done.sites[0].notice.Backup); assert.equal(done.sites[0].stage_note.text, 'Largest population; budget call in January')
  assert.ok(await until(async () => (await mailTo(SITE)).some(m => /backup site/.test(m.subject))))
  for (const p of [site, colleague]) await p.context().close()
})

test('a change made through the API appears in an open tab within 4 s', {skip: !chromium}, async () => {
  await sponsor.goto(server.origin + '/#' + full + '/scope')
  await sponsor.getByRole('heading', {name: 'Scope', exact: true}).waitFor()
  await sponsor.locator('body').click({position: {x: 5, y: 5}})
  await new Promise(r => setTimeout(r, 2800))
  await api(SPONSOR, 'project.note', {project: full, text: 'Added from another tab'}, {workspace, requestId: crypto.randomUUID()})
  const seen = await until(async () => (await sponsor.getByText('Added from another tab').count()) > 0, 4000)
  assert.ok(seen, 'the note shows without a reload')
})

test('archive with open questionnaires, the read-only state, restore', {skip: !chromium}, async () => {
  // A second questionnaire open for a new site in the pre-screen.
  const site2 = (await api(SPONSOR, 'site.save', {project: pre, site: {name: 'Amstel Longcentrum', contacts: [{id: 'a', firstName: 'Sanne', lastName: 'de Wit', email: 's.dewit@amstel.example'}]}}, {workspace, requestId: crypto.randomUUID()})).id
  const q2 = (await api(SPONSOR, 'questionnaire.save', {project: pre, questionnaire: {title: 'Pre-screen', sections: [{id: 's', name: 'S', questions: [{id: 'k', type: 'yes_no', text: 'Interested?'}]}]}}, {workspace, requestId: crypto.randomUUID()})).id
  await api(SPONSOR, 'questionnaire.send', {project: pre, questionnaire: q2, deadline: addDays(today(), 14), sites: [{site: site2, contacts: ['a']}]}, {workspace, requestId: crypto.randomUUID()})
  await sponsor.evaluate(() => window.feasibility.refresh())
  await sponsor.goto(server.origin + '/#' + pre + '/overview')
  await sponsor.getByRole('button', {name: 'Archive'}).click()
  assert.match(await sponsor.locator('#confirm-dialog p').textContent(), /It has 1 open questionnaire\. Archiving closes it: sites can no longer open or answer it/)
  await confirm(sponsor)
  await until(async () => /Project archived; 1 open questionnaire closed/.test(await notice(sponsor).textContent()))
  await sponsor.click('[data-show-archived="1"]')
  await sponsor.click('[data-open-project="' + pre + '"]')
  await sponsor.locator('.archived-label').first().waitFor()
  assert.equal(await sponsor.locator('[data-new-questionnaire]').count(), 0)
  await sponsor.getByRole('button', {name: 'Restore project'}).click()
  await until(async () => /Project restored/.test(await notice(sponsor).textContent()))
  assert.equal(await sponsor.locator('.archived-label').count(), 0)
})

test('extend, close and reopen from the questionnaire page', {skip: !chromium}, async () => {
  const q2 = (await api(SPONSOR, 'project.read', {project: pre}, {workspace})).questionnaires.find(q => q.title === 'Pre-screen').id
  await sponsor.goto(server.origin + '/#' + pre + '/questionnaires/' + q2)
  await sponsor.locator('[data-extend="' + q2 + '"]').first().click()
  await sponsor.fill('[data-new-deadline]', addDays(today(), 30))
  await sponsor.click('[data-confirm-extend]')
  await until(async () => /Reopened until|Deadline extended to/.test(await notice(sponsor).textContent()))
  let x = (await api(SPONSOR, 'project.read', {project: pre}, {workspace})).questionnaires.find(q => q.id === q2)
  assert.equal(x.deadline, addDays(today(), 30))
  await sponsor.locator('[data-close-fq="' + q2 + '"]').first().click()
  await sponsor.click('[data-confirm-close-fq]')
  await until(async () => /Pre-screen closed/.test(await notice(sponsor).textContent()))
  await sponsor.getByText(/Closed .* by Alex Example/).first().waitFor()
  await sponsor.locator('[data-extend="' + q2 + '"]').first().click()
  await sponsor.fill('[data-new-deadline]', addDays(today(), 21))
  await sponsor.locator('[data-outcome-email]').uncheck()
  await sponsor.click('[data-confirm-extend]')
  await until(async () => /Reopened until/.test(await notice(sponsor).textContent()))
  x = (await api(SPONSOR, 'project.read', {project: pre}, {workspace})).questionnaires.find(q => q.id === q2)
  assert.equal(x.closed, null); assert.equal(x.deadline, addDays(today(), 21))
})

test('logs: filters and pages', {skip: !chromium}, async () => {
  await sponsor.goto(server.origin + '/#settings/Logs')
  await sponsor.locator('.audit-panel').waitFor()
  const total = Number(await sponsor.locator('.audit-panel h2 .count').textContent())
  assert.ok(total > 10)
  assert.equal(await sponsor.locator('.audit-table tbody tr').count(), 10)
  await sponsor.locator('[data-log-page="2"]').first().click()
  await until(async () => (await sponsor.locator('[data-log-page="2"].on').count()) === 1)
  await sponsor.selectOption('[data-logf="source"]', 'site')
  await until(async () => Number(await sponsor.locator('.audit-panel h2 .count').textContent()) < total)
  const sources = await sponsor.locator('.audit-table tbody td:nth-child(3)').allTextContents()
  assert.ok(sources.length && sources.every(s => s === 'Site'))
  await sponsor.click('[data-log-reset]')
  await until(async () => Number(await sponsor.locator('.audit-panel h2 .count').textContent()) >= total)
})

test('at 1440, 1100 and 390 px: no console errors, no page overflow, no native dialogs', {skip: !chromium}, async () => {
  const screens = ['projects', full + '/overview', full + '/scope', full + '/sites', full + '/questionnaires', full + '/questionnaires/' + fq, full + '/responses/' + nordstadt, full + '/assessment', full + '/assessment/views/proj', 'settings/App', 'settings/Logs', 'settings/Billing', 'settings/Notifications']
  for (const width of [1440, 1100, 390]) {
    const page = await as(SPONSOR, width)
    await page.goto(server.origin + '/')
    await page.locator('#rail nav').waitFor()
    for (const h of screens) {
      await page.evaluate(h => { location.hash = h }, h)
      await page.waitForTimeout(250)
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      assert.ok(over <= 1, 'no page overflow at ' + width + ' on ' + h + ' (' + over + 'px)')
      if (width !== 1100 && ['projects', full + '/overview', full + '/sites', full + '/assessment'].includes(h)) await shot(page, h.replace(/\W+/g, '-') + '-' + width)
    }
    await page.evaluate(h => { location.hash = h }, full + '/sites/' + nordstadt)
    await page.locator('#drawer[open]').waitFor()
    if (width === 390) await shot(page, 'site-panel-390')
    await page.context().close()
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(dialogs, [])
})
