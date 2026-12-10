// Step 3: the site page server (app/server/respond.mjs): access by link and sign-in, what waits for the CDA removed
// on the server, CDA download and upload, drafts with row comments and added budget lines, colleagues, late and
// closed questionnaires, and links stored as digests.
import {test, before, after} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {PGlite} from '@electric-sql/pglite'
import {hostDb} from './host-db.mjs'
import {feasibility, linkToken, DEV_SECRET} from '../app/server/store.mjs'
import {respond} from '../app/server/respond.mjs'
import {addDays, today as todayOf} from '../app/server/rules.mjs'

const pg = new PGlite(), db = hostDb(pg)
const run = feasibility(db), site = respond(db)
const owner = {id: 'u:owner', email: 'alex@example.com', firstName: 'Alex', lastName: 'Example'}
const henrike = {id: 's:h', email: 'h.vogel@nordstadt.example', firstName: 'Henrike', lastName: 'Vogel'}
const anna = {id: 's:a', email: 'anna.krause@nordstadt.example', firstName: 'Anna', lastName: 'Krause'}
const stranger = {id: 's:x', email: 'someone@else.example', firstName: 'Some', lastName: 'One'}
const today = todayOf()
let w, project, nord, fq, token
const req = (op, input = {}, extra = {}) => ({op, input, workspace: w, requestId: randomUUID(), ...extra})
const sreq = (op, input = {}, t = token) => ({op, token: t, input, requestId: randomUUID()})
const tokenOf = async s => { const r = (await pg.query('SELECT workspace_id,project_id,site_id,nonce FROM feasibility.recipient WHERE site_id=$1', [s])).rows[0]; return linkToken(DEV_SECRET, r.workspace_id, r.project_id, r.site_id, r.nonce) }
const mail = async t => (await pg.query('SELECT recipient,context FROM feasibility.mail WHERE template=$1', [t])).rows
const scope = {summary: 'Phase 2b in IPF.', assumptions: 'INTERNAL ASSUMPTION', criteria: [{id: 'c1', text: 'INTERNAL CRITERION'}],
  eligibility: [{id: 'i1', kind: 'Inclusion', text: 'Aged 40 or over'}, {id: 'e1', kind: 'Exclusion', text: 'Obstruction'}], facilities: [{id: 'f1', text: 'Spirometry', level: 'Required'}]}
const questionnaire = {title: 'Full feasibility', instructions: 'Counts only.', sections: [
  {id: 'pop', name: 'Population', questions: [{id: 'el', type: 'eligibility', text: 'Patients per criterion', mode: 'funnel', final_row: 'All', required: true}]},
  {id: 'bud', name: 'Budget', questions: [{id: 'budget', type: 'budget', text: 'Budget', lines: [{id: 'b1', text: 'Start-up', basis: 'one_off'}], site_lines: true, required: true}]}],
  attachments: [{name: 'Protocol synopsis.pdf', url: 'data:application/pdf;base64,JVBERi0=', cda: true}, {name: 'Lay summary.pdf', url: 'data:application/pdf;base64,JVBERi0=', cda: false}],
  cda: {preset: 'Everything waits', files: [{name: 'CDA.docx', url: 'data:application/octet-stream;base64,UEs='}]}}

before(async () => {
  await pg.exec(await readFile(new URL('../app/server/schema.sql', import.meta.url), 'utf8'))
  w = (await run(owner, {op: 'bootstrap'})).workspace
  await pg.query("UPDATE feasibility.workspace SET plan='premium',paid_until=now()+interval '1 month' WHERE id=$1", [w])
  project = (await run(owner, req('project.create', {name: 'EX-310', description: 'Phase 2b', scope}))).id
  await run(owner, req('project.note', {project, text: 'INTERNAL NOTE'}))
  nord = (await run(owner, req('site.save', {project, site: {name: 'Klinikum Nordstadt', contacts: [{id: 'c1', firstName: 'Henrike', lastName: 'Vogel', email: henrike.email}]}}))).id
  fq = (await run(owner, req('questionnaire.save', {project, questionnaire}))).id
  await run(owner, req('questionnaire.send', {project, questionnaire: fq, deadline: addDays(today, 21), sites: [{site: nord, contacts: ['c1']}]}))
  token = await tokenOf(nord)
})
after(() => pg.close())

test('a stranger gets 403, a wrong link 404; links are stored only as digests', async () => {
  await assert.rejects(site(stranger, sreq('open')), {status: 403})
  await assert.rejects(site(henrike, sreq('open', {}, 'x'.repeat(32))), {status: 404})
  const stored = (await pg.query('SELECT token FROM feasibility.recipient')).rows[0].token
  assert.notEqual(stored, token); assert.match(stored, /^[0-9a-f]{64}$/)
  await assert.rejects(site(henrike, sreq('open', {}, stored.slice(0, 43))), {status: 404})
  await assert.rejects(site(null, sreq('open')), {status: 401})
})

test('open strips everything that waits for the CDA on the server, and returns it once Final', async () => {
  const locked = await site(henrike, sreq('open'))
  const text = JSON.stringify(locked)
  assert.equal(locked.overview, null); assert.equal(locked.questionnaire.sections, null)
  assert.deepEqual(locked.questionnaire.documents.map(d => d.name), ['Lay summary.pdf'], 'a document with its own lock open stays visible')
  assert.equal(locked.questionnaire.heldDocuments, 1)
  assert.deepEqual(locked.waiting, {overview: true, documents: true, questions: true})
  for (const secret of ['Phase 2b in IPF', 'Aged 40 or over', 'Protocol synopsis', 'Patients per criterion', 'INTERNAL']) assert.ok(!text.includes(secret), secret + ' must not reach the site')
  assert.equal(locked.cda.status, 'Sent'); assert.equal(locked.cda.files[0].name, 'CDA.docx'); assert.equal(locked.cda.waits, 'everything')
  const doc = (await pg.query("SELECT id FROM feasibility.file WHERE name='Protocol synopsis.pdf'")).rows[0].id
  await assert.rejects(site(henrike, sreq('file.get', {id: doc})), {status: 404}, 'a held document cannot be downloaded')
  // Save and submit wait too.
  await assert.rejects(site(henrike, sreq('save', {answers: {el: {rows: {i1: {n: 3}}}}})), e => e.status === 409 && /open once/.test(e.message))
  await assert.rejects(site(henrike, sreq('submit')), {status: 409})
  // A question is allowed while the questions wait.
  await site(henrike, sreq('ask', {text: 'Is the protocol final?'}))
  // Download, then upload: Downloaded, then Returned, and the owner is told.
  const f = await site(henrike, sreq('cda.download', {id: locked.cda.files[0].id}))
  assert.equal(f.name, 'CDA.docx')
  assert.equal((await site(henrike, sreq('open'))).cda.status, 'Downloaded')
  await site(henrike, sreq('cda.upload', {file: {name: 'Signed CDA.pdf', url: 'data:application/pdf;base64,JVBERi0='}}))
  assert.equal((await site(henrike, sreq('open'))).cda.status, 'Returned')
  const notice = await mail('teamCdaReturned')
  assert.equal(notice.length, 1); assert.equal(notice[0].context.returnedBy, 'Henrike Vogel')
  await run(owner, req('cda.final', {project, site: nord}))
  const open = await site(henrike, sreq('open'))
  assert.equal(open.cda.status, 'Final'); assert.equal(open.overview.summary, 'Phase 2b in IPF.')
  assert.equal(open.questionnaire.documents.length, 2); assert.equal(open.questionnaire.sections.length, 2)
  assert.equal(open.overview.assumptions, undefined); assert.ok(!JSON.stringify(open).includes('INTERNAL'), 'never assumptions, criteria or notes')
  await site(henrike, sreq('file.get', {id: doc}))
})

test('save merges answers with row comments and added budget lines; a colleague gets in', async () => {
  await site(henrike, sreq('save', {answers: {el: {rows: {i1: {n: 120}, e1: {n: 100, comment: 'COPD overlap'}, all: {n: 80}}}}}))
  await assert.rejects(site(henrike, sreq('save', {answers: {el: {rows: {zz: {n: 1}}}}})), /Question 1 needs/)
  await site(henrike, sreq('save', {answers: {budget: {lines: {b1: {amount: 4500, comment: 'Includes ethics fee'}}, added: [{text: 'Radiation protection', basis: 'one_off', amount: 900}]}}, comments: {el: 'From our registry'}}))
  const s = await run(owner, req('project.read', {project})), r = s.responses[0]
  assert.equal(r.answers.el.rows.e1.comment, 'COPD overlap'); assert.equal(r.answers.budget.added[0].amount, 900); assert.equal(r.comments.el, 'From our registry')
  // A colleague: first and last name, email, title; emailed; seen by the sponsor; can open with their own sign-in.
  await assert.rejects(site(anna, sreq('open')), {status: 403})
  await site(henrike, sreq('colleague.add', {firstName: 'Anna', lastName: 'Krause', email: 'Anna.Krause@nordstadt.example', title: 'Study nurse'}))
  await assert.rejects(site(henrike, sreq('colleague.add', {firstName: 'Anna', lastName: 'Krause', email: anna.email})), {status: 409})
  const opened = await site(anna, sreq('open'))
  assert.equal(opened.contact.email, anna.email); assert.equal(opened.response.answers.el.rows.all.n, 80)
  const [m] = await mail('siteColleague')
  assert.equal(m.recipient, anna.email); assert.equal(m.context.addedBy, 'Henrike Vogel'); assert.equal(m.context.link, 'https://feasibility.trialagents.com/r/' + token)
  const v = (await run(owner, req('project.read', {project}))).sites[0]
  assert.ok(v.contacts.some(c => c.email === anna.email && c.firstName === 'Anna' && c.lastName === 'Krause'))
  assert.match(v.log.at(-1).text, /Henrike Vogel added Anna Krause as a colleague/)
})

test('a late submit is flagged; follow-ups are answered once; a closed questionnaire gives 410 to sites without an answer', async () => {
  await pg.query('UPDATE feasibility.questionnaire SET deadline=$1 WHERE id=$2', [addDays(today, -1), fq])
  const open = await site(anna, sreq('open'))
  assert.equal(open.late, true)
  assert.deepEqual(await site(anna, sreq('submit')), {submitted: true, late: true})
  const s = await run(owner, req('project.read', {project}))
  assert.equal(s.responses[0].late, true); assert.equal(s.responses[0].submitted_by_name, 'Anna Krause')
  assert.equal((await mail('siteReceipt'))[0].recipient, anna.email)
  assert.match((await mail('teamResponse'))[0].context.date, /\(late\)/)
  await assert.rejects(site(henrike, sreq('save', {answers: {}})), /already submitted/)
  const fu = await run(owner, req('followup.send', {project, site: nord, text: 'Do the 80 include the Phase 3 patients?'}))
  await site(henrike, sreq('reply', {followup: fu.id, text: 'No.'}))
  await assert.rejects(site(henrike, sreq('reply', {followup: fu.id, text: 'Again'})), /already answered/)
  // A second site, closed without an answer.
  const other = (await run(owner, req('site.save', {project, site: {name: 'Amstel Longcentrum', contacts: [{id: 'd', firstName: 'Sanne', lastName: 'de Wit', email: 's.dewit@amstel.example'}]}}))).id
  await run(owner, req('questionnaire.send', {project, questionnaire: fq, deadline: addDays(today, 5), sites: [{site: other, contacts: ['d']}]}))
  const sanne = {id: 's:s', email: 's.dewit@amstel.example', firstName: 'Sanne', lastName: 'de Wit'}, t2 = await tokenOf(other)
  await site(sanne, sreq('open', {}, t2))
  await run(owner, req('questionnaire.close', {project, questionnaire: fq, email: false}))
  await assert.rejects(site(sanne, sreq('open', {}, t2)), {status: 410})
  // The site that submitted can still read its answers.
  assert.ok((await site(henrike, sreq('open'))).response.submitted)
  await run(owner, req('questionnaire.reopen', {project, questionnaire: fq, deadline: addDays(today, 10), email: false}))
  // A resend gives a new link; the old one stops working.
  await site(sanne, sreq('decline', {reason: 'No capacity'}, t2))
  await run(owner, req('recipient.resend', {project, site: other}))
  await assert.rejects(site(sanne, sreq('open', {}, t2)), {status: 404})
  assert.equal((await site(sanne, sreq('open', {}, await tokenOf(other)))).state, 'open')
  // Deactivated: 410.
  await run(owner, req('recipient.deactivate', {project, site: other}))
  await assert.rejects(site(sanne, sreq('open', {}, await tokenOf(other))), {status: 410})
  // Archived: 410 for every site.
  await run(owner, req('project.archive', {project}))
  await assert.rejects(site(henrike, sreq('open')), {status: 410})
})
