// Step 2: the sponsor store, outbox, scheduler, billing and site directory on PGlite through the host-db stand-in
// (Date and object parameters refused, timestamps returned as text, as Intel's shared client does).
// Follows TrialAgents Outsource's server suite, adapted, with Feasibility's CDA, deadlines, stages, example, logs,
// plan and directory cases.
import {test, before, after} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {PGlite} from '@electric-sql/pglite'
import {hostDb} from './host-db.mjs'
import {feasibility, linkToken, DEV_SECRET, PLAN_TEXT} from '../app/server/store.mjs'
import {respond} from '../app/server/respond.mjs'
import {deliverMail, resendSender, scheduleWeekly} from '../app/server/mail.mjs'
import {stripeBilling, PLANS} from '../app/server/billing.mjs'
import {CONTACT_NOTE, BUSY} from '../app/server/directory.mjs'
import {addDays, today as todayOf} from '../app/server/rules.mjs'

const pg = new PGlite()
const db = hostDb(pg)
// The site directory's Intel search, stubbed: fetch answers from `intel` below.
let intel = async () => ({status: 200, body: {}}), intelCalls = []
const stubFetch = async (url, init) => { intelCalls.push({url, init, body: JSON.parse(init.body)}); const r = await intel(JSON.parse(init.body)); return {ok: r.status < 300, status: r.status, json: async () => r.body} }
const directory = {fetch: stubFetch, base: 'https://mcp.example', token: 'service-token', wait: 200, poll: 20}
const run = feasibility(db, {directory}), siteRun = respond(db)
const owner = {id: 'u:owner', email: 'alex@example.com', firstName: 'Alex', lastName: 'Example'}
const editor = {id: 'u:editor', email: 'priya@example.com', firstName: 'Priya', lastName: 'Example'}
const henrike = {id: 's:henrike', email: 'h.vogel@nordstadt.example', firstName: 'Henrike', lastName: 'Vogel'}
const marta = {id: 's:marta', email: 'marta@costanorte.example', firstName: 'Marta', lastName: 'Ibanez'}
let w, project, revision = 0, nord, costa, lyon, fqId
const today = todayOf()
const req = (op, input = {}, extra = {}) => ({op, input, workspace: w, requestId: randomUUID(), ...extra})
const sreq = (op, token, input = {}) => ({op, token, input, requestId: randomUUID()})
const outbox = async (where = '') => (await pg.query('SELECT template,recipient,category,context,due_at,sent_at,site_id FROM feasibility.mail ' + where + ' ORDER BY due_at,id')).rows
const pending = async template => (await pg.query("SELECT template,recipient,context,due_at FROM feasibility.mail WHERE sent_at IS NULL AND template=$1 ORDER BY due_at,recipient", [template])).rows
const deliver = async () => { const sent = []; await deliverMail(db, async m => { sent.push(m) }); return sent }
const tokenOf = async site => { const r = (await pg.query('SELECT workspace_id,project_id,site_id,nonce FROM feasibility.recipient WHERE site_id=$1', [site])).rows[0]; return linkToken(DEV_SECRET, r.workspace_id, r.project_id, r.site_id, r.nonce) }
const pay = () => pg.query("UPDATE feasibility.workspace SET plan='premium',paid_until=now()+interval '1 month',suspended=false WHERE id=$1", [w])
const lapse = () => pg.query("UPDATE feasibility.workspace SET paid_until=now()-interval '1 day' WHERE id=$1", [w])
const read = () => run(owner, req('project.read', {project}))
const day0 = d => new Date(d).toISOString().slice(0, 10)

const scope = {
  summary: 'Phase 2b in IPF.', assumptions: 'Half of eligible patients agree.',
  design: {type: 'Interventional', collection: 'Prospective', phase: 'Phase 2b', indication: 'IPF', target: 180, sites: 24, countries: 'DE, ES, FR'},
  period: {kind: 'year'}, milestones: [{text: 'Sites selected', date: '2027-01-29'}],
  eligibility: [{id: 'i1', kind: 'Inclusion', text: 'Aged 40 or over'}, {id: 'e1', kind: 'Exclusion', text: 'Airway obstruction'}],
  facilities: [{id: 'f1', text: 'Spirometry and DLCO', level: 'Required'}, {id: 'f2', text: 'HRCT on site', level: 'Required'}],
  qualifications: [{id: 'q1', text: 'IPF trial in the last 5 years', level: 'Required'}],
  variables: [], criteria: [{id: 'c1', text: 'Population'}, {id: 'c2', text: 'Start-up'}],
}
const draft = {title: 'Full feasibility questionnaire', instructions: 'Counts only.', sections: [
  {id: 'pop', name: 'Population', questions: [
    {id: 'el', type: 'eligibility', text: 'Patients per criterion', mode: 'funnel', lead_rows: [{id: 'seen', text: 'Seen'}], final_row: 'All criteria', required: true},
    {id: 'rate', type: 'number', text: 'Patients a month', min: 0, max: 10, metric: 'enrolment_rate', required: true}]},
  {id: 'fac', name: 'Facilities', questions: [{id: 'grid', type: 'grid', text: 'Facilities', rows_from: 'facilities', columns: [{id: 'av', text: 'Availability', type: 'choice', options: ['On site', 'Partner', 'No']}], required: true}]},
  {id: 'bud', name: 'Budget', questions: [{id: 'budget', type: 'budget', text: 'Budget', lines: [{id: 'b1', text: 'Start-up', basis: 'one_off'}, {id: 'b2', text: 'Per patient', basis: 'per_patient'}], site_lines: true, required: true}]},
]}
const answers = {el: {rows: {seen: {n: 300}, i1: {n: 200}, e1: {n: 150, comment: 'COPD overlap'}, all: {n: 90}}}, rate: 1.2, grid: {rows: {f1: {av: 'On site'}, f2: {av: 'Partner', comment: '4 km away'}}},
  budget: {lines: {b1: {amount: 4500}, b2: {amount: 6800}}, added: [{text: 'Radiation protection', basis: 'one_off', amount: 900}]}}
const pdf = name => ({name, url: 'data:application/pdf;base64,JVBERi0='})

before(async () => {
  const schema = await readFile(new URL('../app/server/schema.sql', import.meta.url), 'utf8')
  await pg.exec(schema); await pg.exec(schema) // idempotent
})
after(() => pg.close())

test('a new owner gets a workspace and plans a project on Free; drafts save, sending needs Premium', async () => {
  const boot = await run(owner, {op: 'bootstrap'}); w = boot.workspace
  assert.equal(boot.role, 'owner'); assert.equal(boot.plan, 'free'); assert.equal(boot.preferences.weekly, false)
  assert.deepEqual(boot.settings, {currency: 'EUR', dateFormat: 'short', weeks: 3, cdaRemindDays: 7})
  project = (await run(owner, req('project.create', {name: 'EX-310 full feasibility', description: 'Phase 2b'}))).id
  revision = (await run(owner, req('project.save', {project, name: 'EX-310 full feasibility', description: 'Phase 2b', status: 'Scoping', scope}, {revision}))).revision
  await assert.rejects(run(owner, req('project.save', {project, name: 'Stale', status: 'Scoping'}, {revision: 0})), {status: 409, message: 'This project changed. Reload before saving.'})
  await assert.rejects(run(owner, req('project.save', {project, name: 'X', scope: {...scope, criteria: [{id: 'i1', text: 'clash'}]}}, {revision})), /Duplicate scope item ID i1/)
  nord = (await run(owner, req('site.save', {project, site: {name: 'Klinikum Nordstadt', department: 'Pneumology', city: 'Hamburg', country: 'DE', pi: 'Prof. Henrike Vogel',
    contacts: [{id: 'c1', firstName: 'Henrike', lastName: 'Vogel', title: 'PI', email: 'H.Vogel@nordstadt.example'}, {id: 'c2', firstName: 'Lars', lastName: 'Petersen', email: 'l.petersen@nordstadt.example'}]}}))).id
  costa = (await run(owner, req('site.save', {project, site: {name: 'Hospital Costa Norte', country: 'ES', stage: 'Shortlist', contacts: [{id: 'c3', firstName: 'Marta', lastName: 'Ibanez', email: 'marta@costanorte.example'}]}}))).id
  lyon = (await run(owner, req('site.save', {project, site: {name: 'CHU Lyon', country: 'FR', contacts: [{id: 'c4', name: 'Julien Masson', email: 'j.masson@chu.example'}]}}))).id
  await assert.rejects(run(owner, req('site.save', {project, site: {name: 'Bad', stage: 'Selected'}})), /start on the Longlist or the Shortlist/)
  await assert.rejects(run(owner, req('site.save', {project, site: {name: 'klinikum nordstadt'}})), {status: 409})
  await assert.rejects(run(owner, req('questionnaire.save', {project, questionnaire: {...draft, sections: [{id: 's', name: 'S', questions: [{id: 'k', type: 'essay', text: 'x'}]}]}})), /unknown type "essay"/)
  await assert.rejects(run(owner, req('questionnaire.save', {project, questionnaire: {...draft, sections: [{id: 's', name: 'S', questions: [{id: 'k', type: 'eligibility', text: 'x', criteria: ['i9']}]}]}})), /"i9" is not an eligibility criterion/)
  // A draft with the three new types and a CDA where the questions wait; documents and the CDA arrive as files.
  const saved = await run(owner, req('questionnaire.save', {project, questionnaire: {...draft, attachments: [{...pdf('Synopsis.pdf'), cda: true}, {...pdf('Lay summary.pdf'), cda: false}],
    cda: {preset: 'Questions wait', files: [pdf('CDA template.pdf')]}}}))
  fqId = saved.id
  assert.equal(saved.deadline, addDays(today, 21), 'default deadline: three weeks')
  // Free: the draft is saved before the plan gate shows.
  await assert.rejects(run(owner, req('questionnaire.send', {project, questionnaire: fqId, deadline: addDays(today, 20), sites: [{site: nord, contacts: ['c1']}]})), {status: 402, message: PLAN_TEXT})
  const s = await read()
  assert.equal(s.sites.length, 3); assert.equal(s.questionnaires[0].attachments.length, 2); assert.equal(s.questionnaires[0].cda.files[0].name, 'CDA template.pdf')
  assert.deepEqual(s.questionnaires[0].cda.hold, {overview: false, documents: false, questions: true})
  assert.equal(s.questionnaires[0].sent, null)
  assert.equal(s.sites.find(x => x.id === nord).contacts[0].email, 'h.vogel@nordstadt.example')
  assert.deepEqual(s.sites.map(x => x.current_stage), ['Longlist', 'Shortlist', 'Longlist'])
})

test('new workspaces start with the example project; every path that emails is refused there, and it has no mail rows', async () => {
  const newcomer = {id: 'u:new', email: 'sam@example.com', firstName: 'Sam', lastName: 'Example'}
  const boot = await run(newcomer, {op: 'bootstrap'}), ws = boot.workspace
  assert.equal(boot.projects.length, 1); assert.equal(boot.projects[0].example, true); assert.equal(boot.projects[0].name, 'PACE Phase 2 trial in IPF')
  const ex = boot.projects[0].id, call = (op, input = {}) => run(newcomer, {op, workspace: ws, requestId: randomUUID(), input: {project: ex, ...input}})
  const s = await call('project.read')
  assert.equal(s.project.example, true)
  const stage = n => s.sites.find(x => x.name === n)
  assert.equal(stage('CHU Val-de-Saône').current_stage, 'FQ received')
  assert.equal(s.ratings.filter(r => r.site_id === stage('CHU Val-de-Saône').id).length, 0, 'CHU Val-de-Saône stays unrated (review case 4)')
  assert.equal(s.recipients.find(r => r.site_id === stage('Ospedale San Lorenzo').id).cda_status, 'Returned', 'San Lorenzo stays Returned (review case N3)')
  assert.deepEqual([...new Set(s.recipients.map(r => r.cda_status))].sort(), ['Downloaded', 'Final', 'Returned', 'Sent'])
  assert.ok(s.responses.some(r => r.late) && s.responses.some(r => !r.submitted_at) && s.responses.filter(r => r.submitted_at).length === 3)
  assert.ok(s.sites.every(x => x.contacts.every(c => c.email.endsWith('.example'))))
  assert.equal((await run(newcomer, {op: 'bootstrap'})).projects.length, 1, 'never seeded twice')
  await pg.query("UPDATE feasibility.workspace SET plan='premium',paid_until=now()+interval '1 month' WHERE id=$1", [ws])
  const id = n => stage(n).id, fq = s.questionnaires[0].id, q = s.messages.find(m => m.kind === 'question' && !m.answer)
  const sites = Object.fromEntries(s.sites.map(x => [x.name, x.id]))
  const refusals = [
    ['questionnaire.send', {questionnaire: fq, deadline: addDays(today, 10), sites: [{site: sites['Hospital Clínic del Turia'], contacts: ['x']}]}],
    ['recipient.remind', {site: id('Amstel Longcentrum')}], ['recipient.deactivate', {site: id('Amstel Longcentrum')}], ['recipient.resend', {site: id('Universitätsklinikum Rheinfeld')}],
    ['question.answer', {site: id('Amstel Longcentrum'), question: q.id, text: 'Yes'}], ['followup.send', {site: id('Klinikum Nordstadt'), text: 'More?'}],
    ['selection.notice', {notices: [{site: id('Klinikum Nordstadt')}]}],
    ['site.stage', {site: id('Klinikum Nordstadt'), stage: 'Selected', notice: {message: ''}}],
    ['cda.final', {site: id('Ospedale San Lorenzo'), email: true}],
    ['questionnaire.extend', {questionnaire: fq, deadline: addDays(today, 30)}], ['questionnaire.close', {questionnaire: fq}],
    ['questionnaire.reopen', {questionnaire: fq, deadline: addDays(today, 30)}],
  ]
  for (const [op, input] of refusals) await assert.rejects(call(op, input), e => e.status === 409 && /never emails/.test(e.message), op)
  // Without email, the same changes work, and the example stays fully editable.
  await call('questionnaire.extend', {questionnaire: fq, deadline: addDays(today, 30), email: false})
  await call('site.stage', {site: id('Klinikum Nordstadt'), stage: 'Selected', note: 'Strong ILD clinic'})
  await call('project.save', {name: s.project.name, status: 'Evaluating', owner: newcomer.id}).catch(() => {})
  const views = await call('view.save', {view: {title: 'Eligible patients', summary: 'From answers', renderer: 'live', query: {dataset: 'indicators'}}})
  assert.ok(views.id, 'custom views are allowed in the example project on any plan')
  assert.equal((await pg.query('SELECT count(*)::int AS n FROM feasibility.mail WHERE workspace_id=$1', [ws])).rows[0].n, 0)
  const logged = (await run(newcomer, {op: 'logs', workspace: ws, input: {project: ex}})).total
  await call('project.remove')
  assert.equal((await run(newcomer, {op: 'bootstrap'})).projects.length, 0)
  // The activity log is kept: deleting the project leaves its entries, and no operation deletes or edits them.
  assert.equal((await run(newcomer, {op: 'logs', workspace: ws, input: {project: ex}})).total, logged)
  for (const op of ['logs.delete', 'audit.delete', 'logs.clear', 'audit.update']) await assert.rejects(run(newcomer, {op, workspace: ws, requestId: randomUUID(), input: {project: ex}}), /Unknown operation/)
})

test('sending: one questionnaire per site, frozen once sent, invitations and reminders at 7 and 1 days, CDA reminder', async () => {
  await pay()
  await assert.rejects(run(owner, req('questionnaire.send', {project, questionnaire: fqId, deadline: addDays(today, 20), sites: [{site: nord, contacts: ['c9']}]})), /Choose at least one contact/)
  await assert.rejects(run(owner, req('questionnaire.send', {project, questionnaire: fqId, sites: [{site: nord, contacts: ['c1']}]})), /Confirm the deadline/)
  await assert.rejects(run(owner, req('questionnaire.send', {project, questionnaire: fqId, deadline: addDays(today, -1), sites: [{site: nord, contacts: ['c1']}]})), /cannot be in the past/)
  const deadline = addDays(today, 20)
  const sent = await run(owner, req('questionnaire.send', {project, questionnaire: fqId, deadline, message: 'Dear Henrike,\n\nPlease answer.', sites: [{site: nord, contacts: ['c1', 'c2']}, {site: costa, contacts: ['c3']}]}))
  assert.equal(sent.sent, 2); assert.equal(sent.deadline, deadline)
  await assert.rejects(run(owner, req('questionnaire.send', {project, questionnaire: fqId, deadline, sites: [{site: nord, contacts: ['c1']}]})), {status: 409})
  await assert.rejects(run(owner, req('questionnaire.save', {project, questionnaire: {id: fqId, ...draft}}, {revision: 0})), /not edited/)
  await assert.rejects(run(owner, req('questionnaire.remove', {project, questionnaire: fqId})), {status: 409})
  await assert.rejects(run(owner, req('site.remove', {project, site: nord})), /Move it to Not selected/)
  await assert.rejects(run(owner, req('site.save', {project, site: {id: nord, name: 'Klinikum Nordstadt', contacts: [{id: 'c1', firstName: 'Henrike', lastName: 'Vogel', email: 'h.vogel@nordstadt.example'}]}})), /cannot be removed/)
  const invites = (await outbox("WHERE template='siteInvite'")).map(m => m.recipient).sort()
  assert.deepEqual(invites, ['h.vogel@nordstadt.example', 'l.petersen@nordstadt.example', 'marta@costanorte.example'])
  const invite = (await outbox("WHERE template='siteInvite' AND recipient='h.vogel@nordstadt.example'"))[0]
  assert.match(invite.context.link, /^https:\/\/feasibility\.trialagents\.com\/r\/[\w-]{32}$/)
  assert.equal(invite.context.cdaWaits, 'the questions'); assert.equal(invite.context.cda, true)
  // Reminders 7 days and 1 day before the deadline at 08:00 UTC, to each contact; the CDA reminder after 7 days.
  const reminders = await pending('siteReminder')
  assert.equal(reminders.length, 6)
  assert.deepEqual([...new Set(reminders.map(r => new Date(r.due_at).toISOString()))], [addDays(deadline, -7) + 'T08:00:00.000Z', addDays(deadline, -1) + 'T08:00:00.000Z'])
  const cda = await pending('siteCdaReminder')
  assert.equal(cda.length, 3); assert.equal(day0(cda[0].due_at), addDays(today, 7))
  // The project owner's deadline notice, the day after.
  const dl = await pending('teamDeadline')
  assert.equal(dl.length, 1); assert.equal(new Date(dl[0].due_at).toISOString(), addDays(deadline, 1) + 'T08:00:00.000Z')
  const s = await read()
  assert.equal(s.project.status, 'Collecting')
  assert.deepEqual(s.sites.map(x => x.current_stage), ['CDA pending', 'CDA pending', 'Longlist'])
  // The link in the email is not stored: only its digest is.
  const stored = (await pg.query('SELECT token FROM feasibility.recipient WHERE site_id=$1', [nord])).rows[0].token
  assert.ok(!invite.context.link.includes(stored) && /^[0-9a-f]{64}$/.test(stored))
  // Delivered invitations: sender name, Reply-To the person who acted, a plain-text part.
  const out = await deliver()
  const m = out.find(x => x.to === 'h.vogel@nordstadt.example')
  assert.equal(m.from, '"Alex Example via TrialAgents" <feasibility@trialagents.com>')
  assert.equal(m.replyTo, 'Alex Example <alex@example.com>')
  assert.match(m.text, /Enter counts only/)
})

test('CDA: Downloaded and Returned by the records, Final and Undo by a person; assistants are refused; email and extension offered', async () => {
  const token = await tokenOf(nord)
  // A site downloads the CDA: Downloaded.
  const open = await siteRun(henrike, sreq('open', token))
  assert.equal(open.cda.status, 'Sent'); assert.equal(open.questionnaire.sections, null)
  await siteRun(henrike, sreq('cda.download', token, {id: open.cda.files[0].id}))
  assert.equal((await read()).recipients.find(r => r.site_id === nord).cda_status, 'Downloaded')
  // It uploads a signed copy: Returned, the owner is told, CDA reminders stop.
  await siteRun(henrike, sreq('cda.upload', token, {file: pdf('CDA signed.pdf')}))
  assert.equal((await read()).recipients.find(r => r.site_id === nord).cda_status, 'Returned')
  assert.equal((await outbox("WHERE template='teamCdaReturned'"))[0].recipient, 'alex@example.com')
  assert.equal((await pending('siteCdaReminder')).filter(r => r.recipient.includes('nordstadt')).length, 0)
  // Returned is as far as the records go: the CDA becomes final only when someone marks it. An assistant may, when the
  // user asks, and the audit names it; so may the panel (the person clicking).
  assert.equal((await read()).recipients.find(r => r.site_id === nord).cda_status, 'Returned')
  const cdaSource = async () => (await pg.query("SELECT source FROM feasibility.audit WHERE action LIKE 'cda.%' AND source<>'site' ORDER BY id DESC LIMIT 1")).rows[0].source
  for (const src of ['Claude', 'ChatGPT']) {
    await run(owner, req('cda.final', {project, site: nord}), src)
    assert.equal((await read()).recipients.find(r => r.site_id === nord).cda_status, 'Final'); assert.equal(await cdaSource(), src)
    await run(owner, req('cda.undo', {project, site: nord}), src)
    assert.equal(await cdaSource(), src)
  }
  await run(owner, req('cda.final', {project, site: nord, note: 'Checked by legal'}), 'Claude workspace')
  assert.equal(await cdaSource(), 'Claude workspace')
  let r = (await read()).recipients.find(x => x.site_id === nord)
  assert.equal(r.cda_status, 'Final'); assert.equal(r.cda.final.note, 'Checked by legal')
  await run(owner, req('cda.undo', {project, site: nord}))
  assert.equal((await read()).recipients.find(x => x.site_id === nord).cda_status, 'Returned', 'Undo returns to what the records show')
  // Final with the email (something waited) and a later deadline for that site.
  const to = addDays(today, 30)
  await run(owner, req('cda.final', {project, site: nord, email: true, extendTo: to, message: ''}))
  r = (await read()).recipients.find(x => x.site_id === nord)
  assert.equal(r.cda_status, 'Final'); assert.equal(r.deadline, to); assert.equal(r.expiry, to)
  assert.equal((await outbox("WHERE template='siteCdaFinal'")).length, 2)
  assert.deepEqual([...new Set((await pending('siteReminder')).filter(x => x.recipient.includes('nordstadt')).map(x => day0(x.due_at)))], [addDays(to, -7), addDays(to, -1)], 'reminders moved with its deadline')
  // The sponsor uploads a copy received another way for Costa Norte: Returned.
  await run(owner, req('cda.upload', {project, site: costa, file: pdf('Countersigned.pdf')}))
  assert.equal((await read()).recipients.find(x => x.site_id === costa).cda.returned.side, 'sponsor')
  // Free cannot email with a CDA Final, but can mark it.
  await lapse()
  await assert.rejects(run(owner, req('cda.final', {project, site: costa, email: true})), {status: 402})
  await run(owner, req('cda.final', {project, site: costa}))
  await pay()
})

test('deadlines: extend for everyone or one site, a later own deadline kept, close, reopen, late submit, resend', async () => {
  const s0 = await read(), fq = s0.questionnaires[0], before = fq.deadline
  // Extend one site (Costa Norte) and then everyone to a date before Nordstadt's own: Nordstadt keeps its later date.
  const later = addDays(before, 5)
  await run(owner, req('questionnaire.extend', {project, questionnaire: fqId, deadline: later}))
  let s = await read()
  assert.equal(s.questionnaires[0].deadline, later)
  assert.equal(s.recipients.find(r => r.site_id === nord).expiry, addDays(today, 30), 'a site’s later own deadline is kept')
  assert.equal(s.recipients.find(r => r.site_id === costa).expiry, later)
  const ext = (await outbox("WHERE template='siteExtended'")).map(m => m.recipient)
  assert.deepEqual(ext, ['marta@costanorte.example'], 'sites with a later deadline of their own are left out of the email')
  assert.deepEqual([...new Set((await pending('siteReminder')).filter(x => x.recipient.includes('costanorte')).map(x => day0(x.due_at)))], [addDays(later, -7), addDays(later, -1)])
  // teamDeadline moves too: dropped for the old date, queued for the new one.
  assert.deepEqual((await pending('teamDeadline')).map(x => x.context.deadline), [later])
  await assert.rejects(run(owner, req('questionnaire.extend', {project, questionnaire: fqId, deadline: before})), /must be later/)
  // Extending a site to a date past everyone’s.
  await run(owner, req('questionnaire.extend', {project, questionnaire: fqId, site: costa, deadline: addDays(later, 3), email: false}))
  assert.equal((await read()).recipients.find(r => r.site_id === costa).deadline, addDays(later, 3))
  // Send to Lyon too, then let the deadline pass: Lyon submits late.
  await run(owner, req('questionnaire.send', {project, questionnaire: fqId, deadline: later, sites: [{site: lyon, contacts: ['c4']}]}))
  await pg.query("UPDATE feasibility.questionnaire SET deadline=$1 WHERE id=$2", [addDays(today, -2), fqId])
  await pg.query("UPDATE feasibility.recipient SET deadline=NULL WHERE site_id=$1", [lyon])
  await run(owner, req('cda.final', {project, site: lyon}))
  const lyonUser = {id: 's:julien', email: 'j.masson@chu.example', firstName: 'Julien', lastName: 'Masson'}, lt = await tokenOf(lyon)
  assert.equal((await siteRun(lyonUser, sreq('open', lt))).late, true)
  await siteRun(lyonUser, sreq('save', lt, {answers}))
  assert.deepEqual(await siteRun(lyonUser, sreq('submit', lt)), {submitted: true, late: true})
  s = await read()
  assert.equal(s.responses.find(r => r.site_id === lyon).late, true)
  // Close: Costa Norte (no answer) can no longer open it and becomes No response; its mail is dropped; it is emailed.
  await run(owner, req('questionnaire.close', {project, questionnaire: fqId, message: 'Thank you.'}))
  s = await read()
  const costaRec = s.recipients.find(r => r.site_id === costa)
  assert.equal(costaRec.state, 'closed'); assert.equal(s.sites.find(x => x.id === costa).current_stage, 'No response')
  assert.equal(s.sites.find(x => x.id === lyon).current_stage, 'FQ received')
  await assert.rejects(siteRun(marta, sreq('open', await tokenOf(costa))), {status: 410})
  assert.equal((await pending('siteReminder')).filter(x => /costanorte|nordstadt/.test(x.recipient)).length, 0, 'queued mail dropped')
  assert.ok((await outbox("WHERE template='siteClosed'")).some(m => m.recipient === 'marta@costanorte.example'))
  assert.equal((await pending('teamDeadline')).length, 0)
  await assert.rejects(run(owner, req('questionnaire.extend', {project, questionnaire: fqId, deadline: addDays(today, 9)})), /Reopen it/)
  // Reopen with a new deadline: the sites open again, with reminders.
  const re = addDays(today, 14)
  await run(owner, req('questionnaire.reopen', {project, questionnaire: fqId, deadline: re}))
  s = await read()
  assert.equal(s.recipients.find(r => r.site_id === costa).state, 'open'); assert.equal(s.questionnaires[0].closed, null)
  const costaDeadline = (await read()).recipients.find(r => r.site_id === costa).expiry
  assert.ok(costaDeadline >= re, 'Costa Norte keeps its own later deadline')
  assert.equal((await siteRun(marta, sreq('open', await tokenOf(costa)))).deadline, costaDeadline)
  assert.ok((await pending('siteReminder')).some(x => x.recipient === 'marta@costanorte.example'))
  // Resend: a decline, then a resend keeps the deadline (two weeks left).
  await siteRun(marta, sreq('decline', await tokenOf(costa), {reason: 'Two IPF studies running.'}))
  assert.equal((await read()).sites.find(x => x.id === costa).current_stage, 'Declined')
  const oldToken = await tokenOf(costa)
  assert.deepEqual(await run(owner, req('recipient.resend', {project, site: costa})), {deadline: costaDeadline})
  await assert.rejects(siteRun(marta, sreq('open', oldToken)), {status: 404})
  // …or gives two weeks when less than one is left.
  await siteRun(marta, sreq('decline', await tokenOf(costa), {reason: 'Still no.'}))
  await pg.query("UPDATE feasibility.questionnaire SET deadline=$1 WHERE id=$2", [addDays(today, 3), fqId])
  await pg.query("UPDATE feasibility.recipient SET deadline=NULL WHERE site_id=$1", [costa])
  assert.deepEqual(await run(owner, req('recipient.resend', {project, site: costa})), {deadline: addDays(today, 14)})
  const extensions = (await read()).questionnaires[0].extensions
  assert.ok(extensions.length >= 3 && extensions.some(x => x.reopened) && extensions.some(x => x.sites))
})

test('teamDeadline is sent the day after with the sites that have not answered, and dropped once closed', async () => {
  await pg.query("DELETE FROM feasibility.mail WHERE sent_at IS NULL")
  const p2 = (await run(owner, req('project.create', {name: 'Deadline check', scope}))).id
  const s1 = (await run(owner, req('site.save', {project: p2, site: {name: 'Site A', contacts: [{id: 'a', firstName: 'Ann', lastName: 'A', email: 'ann@a.example'}]}}))).id
  const f = (await run(owner, req('questionnaire.save', {project: p2, questionnaire: {title: 'Pre-screen', sections: [{id: 's', name: 'S', questions: [{id: 'k', type: 'yes_no', text: 'Interested?'}]}]}}))).id
  await run(owner, req('questionnaire.send', {project: p2, questionnaire: f, deadline: addDays(today, 2), sites: [{site: s1, contacts: ['a']}]}))
  await pg.query("UPDATE feasibility.mail SET due_at=now()-interval '1 minute' WHERE template='teamDeadline'")
  await pg.query("UPDATE feasibility.questionnaire SET deadline=$1 WHERE id=$2", [addDays(today, 2), f])
  const sent = await deliver()
  const notice = sent.find(m => /Deadline passed/.test(m.subject))
  assert.ok(notice, 'sent'); assert.match(notice.subject, /\(0 of 1 sites answered\)/); assert.match(notice.text, /Site A/)
  // Queued again for a new deadline, then the questionnaire closes before it is due: dropped.
  await run(owner, req('questionnaire.extend', {project: p2, questionnaire: f, deadline: addDays(today, 5), email: false}))
  await run(owner, req('questionnaire.close', {project: p2, questionnaire: f, email: false}))
  assert.equal((await pending('teamDeadline')).length, 0)
  await run(owner, req('project.remove', {project: p2}))
})

test('stages: a decision stored and cleared, a note to the log, a notice opt-in; selection and notices', async () => {
  await assert.rejects(run(owner, req('site.stage', {project, site: lyon, stage: 'Shortlist'})), /stage follows it/)
  await run(owner, req('site.stage', {project, site: lyon, stage: 'Selected', note: 'Largest population'}))
  let s = await read(), v = s.sites.find(x => x.id === lyon)
  assert.equal(v.stage, 'Selected'); assert.equal(v.current_stage, 'Selected'); assert.equal(v.stage_note.text, 'Largest population')
  assert.match(v.log.at(-1).text, /Stage Selected: Largest population/)
  await run(owner, req('site.stage', {project, site: lyon, stage: null}))
  s = await read(); v = s.sites.find(x => x.id === lyon)
  assert.equal(v.stage, null); assert.equal(v.current_stage, 'FQ received', 'the automatic stage is never stored')
  // Notices are opt-in, per stage, once.
  await assert.rejects(run(owner, req('site.stage', {project, site: lyon, stage: 'On hold', notice: {message: ''}})), /Only Selected, Backup and Not selected/)
  await run(owner, req('site.stage', {project, site: lyon, stage: 'Backup', notice: {message: 'We keep you as backup.'}}))
  assert.equal((await outbox("WHERE template='siteBackup'")).length, 1)
  await assert.rejects(run(owner, req('selection.notice', {project, notices: [{site: lyon}]})), /already sent/)
  await run(owner, req('site.stage', {project, site: nord, stage: 'Selected'}))
  await run(owner, req('selection.save', {project, rationale: 'Two sites cover the target.', approver: 'Head of Clinical Operations'}))
  await run(owner, req('selection.notice', {project, notices: [{site: nord, message: ''}]}))
  assert.equal((await outbox("WHERE template='siteSelected'")).length, 2)
  s = await read()
  assert.equal(s.selection.approver, 'Head of Clinical Operations'); assert.equal(s.project.status, 'Sites selected')
  assert.ok(s.sites.find(x => x.id === nord).notice.Selected)
  // Ratings: only submitted responses; an assistant's stays a draft until a person saves it.
  await assert.rejects(run(owner, req('rating.save', {project, site: costa, criterion: 'c1', rating: 'Strong'})), /after it is submitted/)
  await run(owner, req('rating.save', {project, site: lyon, criterion: 'c1', rating: 'Strong', comment: '90 eligible'}), 'Claude')
  assert.equal((await read()).ratings[0].draft_by, 'Claude')
  await run(owner, req('rating.save', {project, site: lyon, criterion: 'c1', rating: 'Viable'}))
  assert.equal((await read()).ratings[0].draft_by, null)
})

test('checklist, site files, qualification checks, comments and the log; copying sites carries final CDAs', async () => {
  await run(owner, req('site.checklist', {project, site: nord, items: [{text: 'Budget agreed', done: true, date: today}, {text: 'Contract signed', done: false}]}))
  const f = await run(owner, req('site.file', {project, site: nord, add: pdf('SQV report.pdf')}))
  await run(owner, req('site.qualify', {project, site: nord, fit: {f1: ['Meets', 'Answer'], f2: ['Meets', ''], q1: ['Partly meets', 'Intel']}}))
  await assert.rejects(run(owner, req('site.qualify', {project, site: nord, fit: {zz: ['Meets', '']}})), /Unknown facility or qualification/)
  await run(owner, req('site.comment', {project, site: nord, text: 'Strong ILD clinic'}))
  let v = (await read()).sites.find(x => x.id === nord)
  assert.deepEqual(v.checklist.map(x => [x.text, x.done]), [['Budget agreed', true], ['Contract signed', false]])
  assert.equal(v.files[0].name, 'SQV report.pdf'); assert.ok(v.qualified)
  await run(owner, req('site.file', {project, site: nord, remove: f.id}))
  v = (await read()).sites.find(x => x.id === nord)
  assert.equal(v.files.length, 0)
  // A new project with the sites copied: contacts kept, no responses, ratings or notes; Nordstadt's final CDA carried.
  const copy = await run(owner, req('project.create', {name: 'EX-310 extension', copySitesFrom: project, scope}))
  assert.equal(copy.sites, 3); assert.equal(copy.carried, 3)
  const s = await run(owner, req('project.read', {project: copy.id}))
  assert.equal(s.sites.find(x => x.name === 'Klinikum Nordstadt').carried.project, 'EX-310 full feasibility')
  assert.ok(s.sites.every(x => x.stage === 'Longlist' && !Object.keys(x.fit).length && x.contacts.length))
  assert.equal(s.responses.length + s.ratings.length + s.project.notes.length, 0)
  // Sending with a CDA: the carried sites start as Final.
  const nord2 = s.sites.find(x => x.name === 'Klinikum Nordstadt').id, costa2 = s.sites.find(x => x.name === 'Hospital Costa Norte').id
  const f2 = (await run(owner, req('questionnaire.save', {project: copy.id, questionnaire: {...draft, cda: {preset: 'Everything waits'}}}))).id
  const sent = await run(owner, req('questionnaire.send', {project: copy.id, questionnaire: f2, deadline: addDays(today, 21), sites: [{site: nord2, contacts: ['c1']}, {site: costa2, contacts: ['c3']}]}))
  assert.equal(sent.carriedFinal, 2)
  const r = (await run(owner, req('project.read', {project: copy.id}))).recipients
  assert.ok(r.every(x => x.cda_status === 'Final' && x.cda.carried.project === 'EX-310 full feasibility'))
  assert.equal((await pending('siteCdaReminder')).filter(x => x.context.project === 'EX-310 extension').length, 0)
  await run(owner, req('project.remove', {project: copy.id}))
})

test('settings: CDA reminder days reschedule queued CDA reminders; 0 turns them off', async () => {
  const p3 = (await run(owner, req('project.create', {name: 'Reschedule', scope}))).id
  const s1 = (await run(owner, req('site.save', {project: p3, site: {name: 'Site R', contacts: [{id: 'r', firstName: 'Rae', lastName: 'R', email: 'rae@r.example'}]}}))).id
  const f = (await run(owner, req('questionnaire.save', {project: p3, questionnaire: {...draft, cda: {preset: 'In parallel'}}}))).id
  await run(owner, req('questionnaire.send', {project: p3, questionnaire: f, deadline: addDays(today, 25), sites: [{site: s1, contacts: ['r']}]}))
  const due = async () => (await pending('siteCdaReminder')).filter(x => x.recipient === 'rae@r.example').map(x => day0(x.due_at))
  assert.deepEqual(await due(), [addDays(today, 7)])
  await run(owner, req('settings.save', {settings: {cdaRemindDays: 10}}))
  assert.deepEqual(await due(), [addDays(today, 10)])
  await run(owner, req('settings.save', {settings: {cdaRemindDays: 0}}))
  assert.deepEqual(await due(), [])
  await assert.rejects(run(owner, req('settings.save', {settings: {cdaRemindDays: 31}})), /0 to 30 days/)
  await run(owner, req('settings.save', {settings: {cdaRemindDays: 7}}))
  await run(owner, req('project.remove', {project: p3}))
})

test('archive: open questionnaires need a second, explicit call; read-only; restore', async () => {
  const p4 = (await run(owner, req('project.create', {name: 'Archive me', scope}))).id
  const s1 = (await run(owner, req('site.save', {project: p4, site: {name: 'Site Z', contacts: [{id: 'z', firstName: 'Zoe', lastName: 'Z', email: 'zoe@z.example'}]}}))).id
  const f = (await run(owner, req('questionnaire.save', {project: p4, questionnaire: draft}))).id
  await run(owner, req('questionnaire.send', {project: p4, questionnaire: f, deadline: addDays(today, 25), sites: [{site: s1, contacts: ['z']}]}))
  await assert.rejects(run(owner, req('project.archive', {project: p4})), e => e.status === 409 && /Archiving closes 1 open questionnaire: 1 site can no longer open or answer it\. Nobody is emailed/.test(e.message))
  const before = (await outbox()).length
  await run(owner, req('project.archive', {project: p4, closeOpen: true}))
  assert.equal((await outbox("WHERE sent_at IS NULL AND project_id='" + p4 + "'")).length, 0)
  assert.equal((await outbox()).length <= before, true, 'nobody is emailed')
  await assert.rejects(run(owner, req('site.comment', {project: p4, site: s1, text: 'x'})), /archived/)
  await assert.rejects(run(editor, req('project.restore', {project: p4})), {status: 403})
  await run(owner, req('project.restore', {project: p4}))
  const s = await run(owner, req('project.read', {project: p4}))
  assert.equal(s.project.archived, null); assert.equal(s.recipients[0].state, 'closed')
  await run(owner, req('project.remove', {project: p4}))
})

test('logs: filters, pages of 10 and total', async () => {
  const all = await run(owner, req('logs'))
  assert.ok(all.total > 30); assert.equal(all.entries.length, 10); assert.equal(all.page, 1); assert.equal(all.pages, Math.ceil(all.total / 10))
  const p2 = await run(owner, req('logs', {page: 2}))
  assert.notEqual(p2.entries[0].id, all.entries[0].id)
  assert.ok(Number(p2.entries[0].id) < Number(all.entries[9].id))
  const claude = await run(owner, req('logs', {source: 'Claude'}))
  assert.ok(claude.total >= 1 && claude.entries.every(e => e.source === 'Claude'))
  const site = await run(owner, req('logs', {source: 'site'}))
  assert.ok(site.entries.some(e => e.action === 'response.submitted'))
  const cda = await run(owner, req('logs', {action: 'cda'}))
  assert.ok(cda.total >= 3 && cda.entries.every(e => e.action.startsWith('cda.')))
  const proj = await run(owner, req('logs', {project, search: 'Largest population'}))
  assert.ok(proj.total >= 1)
  const member = await run(owner, req('logs', {member: 'Alex Example', from: today, to: today}))
  assert.ok(member.total >= 10 && member.entries.every(e => e.actor_name === 'Alex Example'))
  assert.equal((await run(owner, req('logs', {from: addDays(today, 1)}))).total, 0)
  assert.ok(all.facets.sources.includes('Claude') && all.facets.actions.includes('questionnaire.send'))
})

test('plans: Free gets 402 on each send and on team invites; Premium allows them; a lapsed plan removes members', async () => {
  await lapse()
  const sends = [['recipient.remind', {site: nord}], ['followup.send', {site: lyon, text: 'More?'}], ['recipient.deactivate', {site: nord}],
    ['questionnaire.extend', {questionnaire: fqId, deadline: addDays(today, 40)}], ['questionnaire.close', {questionnaire: fqId}]]
  for (const [op, input] of sends) await assert.rejects(run(owner, req(op, {project, ...input})), e => e.status === 402 && e.message === PLAN_TEXT, op)
  await assert.rejects(run(owner, req('team.invite', {email: 'priya@example.com', role: 'editor'})), {status: 402})
  await assert.rejects(run(owner, req('view.save', {project, view: {title: 'T', summary: '', renderer: 'live', query: {dataset: 'sites'}}})), {status: 402})
  await pay()
  const inv = await run(owner, req('team.invite', {email: 'priya@example.com', role: 'editor'}))
  const link = (await outbox("WHERE template='teamInvite'"))[0].context.link, token = link.split('invite=')[1]
  assert.deepEqual(await run(editor, {op: 'team.accept', input: {token}, requestId: randomUUID()}), {workspace: w})
  assert.ok(inv.id)
  await run(editor, req('site.comment', {project, site: nord, text: 'Editor here'}))
  await run(owner, req('recipient.remind', {project, site: costa, message: 'A reminder.'}))
  assert.equal((await outbox("WHERE template='siteReminder' AND (context->>'automatic') IS NULL")).length, 1)
  await lapse()
  await assert.rejects(run(editor, req('project.read', {project})), {status: 403})
  await pay()
})

test('weekly summary: queued for Monday for members who turned it on, dropped when there is nothing to report', async () => {
  await run(owner, req('preferences.save', {weekly: true}))
  assert.equal(await scheduleWeekly(db), 1)
  assert.equal(await scheduleWeekly(db), 0, 'idempotent')
  const [row] = await pending('teamWeekly')
  assert.equal(new Date(row.due_at).getUTCDay(), 1); assert.equal(new Date(row.due_at).getUTCHours(), 8)
  await pg.query("UPDATE feasibility.mail SET due_at=now() WHERE template='teamWeekly'")
  const sent = await deliver()
  const weekly = sent.find(m => /Your week/.test(m.subject))
  assert.ok(weekly && /EX-310 full feasibility/.test(weekly.text) && /Responses to assess|Signed CDAs/.test(weekly.text))
})

test('the outbox: retries with backoff, Resend idempotency key and the deployment sender', async () => {
  await run(owner, req('recipient.remind', {project, site: costa}))
  let fail = true
  await deliverMail(db, async () => { if (fail) throw new Error('down') })
  const [row] = (await pg.query("SELECT attempts,due_at FROM feasibility.mail WHERE sent_at IS NULL AND template='siteReminder' AND (context->>'automatic') IS NULL")).rows
  assert.equal(row.attempts, 1); assert.ok(new Date(row.due_at) > new Date())
  const calls = []
  const send = resendSender({apiKey: 're_test', from: 'TrialAgents <hello@trialagents.com>', fetch: async (url, init) => { calls.push({url, init}); return {ok: true} }})
  await send({id: 'abc', to: 'x@example.com', from: '"Example Bio via TrialAgents" <feasibility@trialagents.com>', subject: 'S', html: '<p>H</p>', text: 'H'})
  assert.equal(calls[0].init.headers['Idempotency-Key'], 'feasibility/abc')
  assert.equal(JSON.parse(calls[0].init.body).from, '"Example Bio via TrialAgents" <hello@trialagents.com>')
  fail = false
})

test('billing: one paid plan, checkout with feasibility_workspace metadata, webhook reconciliation', async () => {
  assert.deepEqual(Object.keys(PLANS), ['premium'])
  assert.equal(PLANS.premium.lookupKey, 'trialagents_feasibility_premium_eur_249_monthly_v1'); assert.equal(PLANS.premium.amount, 24900)
  let checkedOut = false
  const forms = [], price = {id: 'price_1', active: true, currency: 'eur', unit_amount: 24900, recurring: {interval: 'month', interval_count: 1}}
  const stripe = async (path, init) => {
    const form = init.body ? Object.fromEntries(init.body) : null; forms.push({path, form})
    if (path.startsWith('/prices?lookup_keys')) return {ok: true, json: async () => ({data: [price]})}
    if (path.startsWith('/prices/')) return {ok: true, json: async () => price}
    if (path === '/customers') return {ok: true, json: async () => ({id: 'cus_1'})}
    if (path.startsWith('/subscriptions')) return {ok: true, json: async () => ({data: !checkedOut ? [] : [{id: 'sub_1', status: 'active', customer: 'cus_1', metadata: {feasibility_workspace: w}, items: {data: [{price: {id: 'price_1'}, quantity: 1, current_period_end: Math.floor(Date.now() / 1000) + 86400 * 30}]}}]})}
    if (path === '/checkout/sessions') return {ok: true, json: async () => ({id: 'cs_1', url: 'https://checkout.stripe.example/cs_1'})}
    return {ok: false, json: async () => ({})}
  }
  const billing = stripeBilling({stripeRequest: stripe, stripeMode: () => 'test'})
  await pg.query("UPDATE feasibility.workspace SET plan=NULL,paid_until=NULL,subscription=NULL,customer=NULL,stripe_mode=NULL WHERE id=$1", [w])
  const withBilling = feasibility(db, {billing: billing.checkout})
  const {url} = await withBilling(owner, {op: 'billing.checkout', workspace: w, input: {plan: 'premium'}})
  checkedOut = true
  assert.equal(url, 'https://checkout.stripe.example/cs_1')
  const session = forms.find(f => f.path === '/checkout/sessions').form
  assert.equal(session['metadata[feasibility_workspace]'], w); assert.equal(session['metadata[feasibility_plan]'], 'premium')
  assert.equal(await billing.webhook(db, {id: 'evt_1', type: 'customer.subscription.updated', livemode: false, data: {object: {customer: 'cus_1', metadata: {feasibility_workspace: w}}}}), true)
  const boot = await run(owner, {op: 'bootstrap', workspace: w})
  assert.equal(boot.plan, 'premium')
  assert.equal(await billing.webhook(db, {id: 'evt_2', type: 'customer.subscription.updated', livemode: false, data: {object: {metadata: {outsource_workspace: w}}}}), false, 'another product’s event is not ours')
})

test('billing setup by code: price by lookup key or created with its product, one portal configuration, used by Manage billing', async () => {
  const calls = [], configs = [], prices = []
  const stripe = async (path, init = {}) => {
    const form = init.body ? Object.fromEntries(init.body) : null; calls.push({path, form, key: init.headers?.['Idempotency-Key']})
    const ok = body => ({ok: true, json: async () => body})
    if (path.startsWith('/prices?lookup_keys')) return ok({data: prices.slice(0, 1)})
    if (path === '/prices') { const p = {id: 'price_new', active: true, currency: 'eur', unit_amount: Number(form.unit_amount), recurring: {interval: 'month', interval_count: 1}}; prices.push(p); return ok(p) }
    if (path.startsWith('/prices/')) return ok(prices[0])
    if (path.startsWith('/billing_portal/configurations?')) return ok({data: configs})
    if (path === '/billing_portal/configurations') { const c = {id: 'bpc_1', metadata: {feasibility_portal: form['metadata[feasibility_portal]']}}; configs.push(c); return ok(c) }
    if (path === '/billing_portal/sessions') return ok({url: 'https://billing.stripe.example/s'})
    return {ok: false, json: async () => ({})}
  }
  const first = stripeBilling({stripeRequest: stripe, stripeMode: () => 'test'})
  assert.deepEqual(await first.setup(), {mode: 'test', ready: true, price: 'price_new', portal: 'bpc_1'})
  const created = calls.find(c => c.path === '/prices').form
  assert.equal(created.lookup_key, 'trialagents_feasibility_premium_eur_249_monthly_v1'); assert.equal(created.unit_amount, '24900'); assert.equal(created.currency, 'eur')
  assert.equal(created['recurring[interval]'], 'month'); assert.equal(created['product_data[name]'], 'TrialAgents Feasibility Premium'); assert.equal(created['product_data[metadata][feasibility_plan]'], 'premium')
  const portal = calls.find(c => c.path === '/billing_portal/configurations').form
  assert.equal(portal['features[subscription_cancel][mode]'], 'at_period_end'); assert.equal(portal['features[invoice_history][enabled]'], 'true')
  assert.equal(portal['business_profile[privacy_policy_url]'], 'https://feasibility.trialagents.com/privacy')
  // Run again, and from a new process: nothing is created twice.
  await first.setup(); await stripeBilling({stripeRequest: stripe, stripeMode: () => 'test'}).setup()
  assert.equal(calls.filter(c => c.path === '/prices').length, 1); assert.equal(calls.filter(c => c.path === '/billing_portal/configurations').length, 1)
  // Not configured: nothing is called.
  const before = calls.length
  assert.deepEqual(await stripeBilling({stripeRequest: stripe, stripeMode: () => 'not_configured'}).setup(), {mode: 'not_configured', ready: false}); assert.equal(calls.length, before)
  // Manage billing opens Feasibility's own portal configuration.
  await pg.query("UPDATE feasibility.workspace SET customer='cus_9',stripe_mode='test' WHERE id=$1", [w])
  const withBilling = feasibility(db, {billing: first.checkout})
  assert.equal((await withBilling(owner, {op: 'billing.portal', workspace: w})).url, 'https://billing.stripe.example/s')
  assert.equal(calls.find(c => c.path === '/billing_portal/sessions').form.configuration, 'bpc_1')
})

test('directory: ranked and paged from the Intel search, recorded emails labelled; contacts added keep their CTIS source; running; busy', async () => {
  const site = (i, email) => ({id: 's' + i, name: 'Site ' + i, country: 'DE', rank: i, contact: email ? {name: 'Dr ' + i, email} : null,
    matchedPIs: [{id: 'p' + i, name: 'PI ' + i, department: 'Pneumology', email: 'pi' + i + '@site.example', taTrials: 4, indicationTrials: 2}],
    metrics: {therapeuticAreaTrials: 10 - i, diseaseMatchedTrials: 5, latestTrialYear: 2026, sponsors: [{name: 'Sponsor A', trials: 2}], evidence: [{id: '2024-500001-11-00', title: 'IPF trial'}, {id: 'b'}, {id: 'c'}, {id: 'd'}]}})
  intel = async body => ({status: 200, body: {sites: [site(1, 'contact@site1.example'), site(2)], pis: [], counts: {sites: 37, pis: 12}, page: {kind: 'sites', page: body.page.page, size: body.page.size, pages: 4, total: 37}, coverage: {scope: 'All approved profiles.'}}})
  const ask = (input, as = owner) => run(as, {op: 'directory.search', workspace: w, input})
  const criteria = {therapeutic_areas: ['respiratory'], disease_terms: ['idiopathic pulmonary fibrosis'], countries: ['de', 'ES'], phases: ['Phase 2']}
  const res = await ask({...criteria, page: 2, size: 25})
  assert.equal(res.status, 'done'); assert.equal(res.rows[0].name, 'Site 1'); assert.equal(res.total, 37)
  assert.equal(res.rows[0].recorded_contact.note, CONTACT_NOTE)
  assert.equal(res.rows[0].investigators[0].email_note, CONTACT_NOTE)
  assert.deepEqual(res.rows[0].evidence.map(e => e.trial), ['2024-500001-11-00', 'b', 'c'])
  assert.match(res.coverage, /EU\/EEA clinical-trial applications in CTIS/)
  const sent = intelCalls.at(-1)
  assert.equal(sent.url, 'https://mcp.example/internal/site-agent/search'); assert.equal(sent.init.headers.Authorization, 'Bearer service-token')
  assert.deepEqual(sent.body, {criteria: {sufficient_context: true, therapeutic_areas: ['Respiratory'], disease_terms: ['idiopathic pulmonary fibrosis'], countries: ['DE', 'ES'], phases: [2], modalities: [], paediatric_relevant: false}, page: {kind: 'sites', page: 2, size: 25}})
  // The same criteria again come from the job table, not Intel.
  const n = intelCalls.length
  await ask({...criteria, page: 2, size: 25}); assert.equal(intelCalls.length, n)
  // Free: the first 10 only, and the answer says more exist without naming a plan.
  await lapse()
  const free = await ask({...criteria, page: 3, size: 50})
  assert.deepEqual(intelCalls.at(-1).body.page, {kind: 'sites', page: 1, size: 10})
  assert.match(free.more, /More results exist \(37 in all\)/); assert.doesNotMatch(free.more, /Premium|plan|upgrade/i)
  await pay()
  await assert.rejects(ask({...criteria, therapeutic_areas: ['Lungs']}), /Unknown therapeutic area "Lungs"; use Solid Tumor Oncology/)
  await assert.rejects(ask({...criteria, countries: ['US']}), /EU\/EEA/)
  // A contact added from it keeps its CTIS source and trial.
  await run(owner, req('site.save', {project, site: {name: 'Site 1', country: 'DE', sources: ['TrialAgents Intel: 9 respiratory trials in CTIS'], contacts: [{id: 'x1', name: 'Dr 1', email: 'contact@site1.example', source: 'CTIS record', trial: '2024-500001-11-00'}]}}), 'Claude')
  const added = (await read()).sites.find(x => x.name === 'Site 1')
  assert.equal(added.contacts[0].source, 'CTIS record'); assert.equal(added.contacts[0].trial, '2024-500001-11-00')
  assert.equal(added.suggested.by, 'Claude'); assert.deepEqual(added.suggested.sources, ['TrialAgents Intel: 9 respiratory trials in CTIS'])
  // A slow search: running, then the same criteria later return the result.
  let release
  intel = () => new Promise(ok => { release = () => ok({status: 200, body: {sites: [site(3)], pis: [], counts: {sites: 1, pis: 0}}}) })
  const slow = {...criteria, disease_terms: ['progressive pulmonary fibrosis']}
  assert.equal((await ask(slow)).status, 'running')
  release(); await new Promise(ok => setTimeout(ok, 20))
  assert.equal((await ask(slow)).rows[0].name, 'Site 3')
  // Busy: 429 becomes a readable answer and is not kept.
  intel = async () => ({status: 429, body: {error: 'The search service is busy. Please retry.'}})
  await assert.rejects(ask({...criteria, disease_terms: ['ILD']}), e => e.status === 429 && e.message === BUSY)
  assert.equal((await pg.query("SELECT count(*)::int AS n FROM feasibility.directory_job WHERE status<>'done'")).rows[0].n, 0)
})
