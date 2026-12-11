// Step 7: the MCP endpoints end to end (Claude at /feasibility/claude, ChatGPT at /feasibility/chatgpt): HTTP, OAuth
// challenge, tool lists, workspace_context, panel instances and addresses, attachments, and each tool against the real
// store on PGlite. Follows TrialAgents Outsource's MCP suite, adapted, and adds: a CDA marked final only when asked, from
// the panel or a tool (with an email only through the send tool);
// deadlines extended and questionnaires closed only through the send tool; the site directory's running job; the
// questionnaire templates.
import {test, before, after} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {randomUUID, createHash} from 'node:crypto'
import {PGlite} from '@electric-sql/pglite'
import {hostDb} from './host-db.mjs'
import {feasibility} from '../app/server/store.mjs'
import {feasibilityHttp, protectedResource, claudeResource, chatgptResource, claudeDomain} from '../mcp/http.mjs'
import {invoke, invokeWorkspaceRequest} from '../mcp/tools.mjs'
import {chatgptOperations} from '../mcp/chatgpt-operations.mjs'

const pg = new PGlite()
const db = hostDb(pg)
// The site directory's Intel search, stubbed as in tests/server.test.mjs: fetch answers from `intel` below.
const intelSite = i => ({id: 's' + i, name: 'Directory Site ' + i, country: 'DE', rank: i, contact: {name: 'Dr ' + i, email: 'trials' + i + '@site.example'}, matchedPIs: [],
  metrics: {therapeuticAreaTrials: 10 - i, diseaseMatchedTrials: 3, latestTrialYear: 2026, sponsors: [], evidence: [{id: '2024-500001-11-00', title: 'IPF trial'}]}})
let intel = async () => ({status: 200, body: {sites: [intelSite(1), intelSite(2)], pis: [], counts: {sites: 2, pis: 0}}})
const stubFetch = async (url, init) => { const r = await intel(JSON.parse(init.body)); return {ok: r.status < 300, status: r.status, json: async () => r.body} }
const store = feasibility(db, {directory: {fetch: stubFetch, base: 'https://mcp.example', token: 'service-token', wait: 200, poll: 20}})
const people = {member: {id: 'u:claude', email: 'sam@example.com', firstName: 'Sam', lastName: 'Example'}}
const serve = feasibilityHttp({authorize: async (token, audience) => audience === claudeResource ? people[token] ?? null : null,
  run: store, readWidget: async () => '<!doctype html><title>Feasibility</title>'})
const post = (method, params, token = 'member', url = claudeResource) => serve(new Request(url, {method: 'POST',
  headers: {authorization: 'Bearer ' + token, 'content-type': 'application/json', accept: 'application/json, text/event-stream'},
  body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params})}))
async function rpc(method, params) {
  const res = await post(method, params), raw = await res.text()
  assert.equal(res.status, 200, raw)
  const json = JSON.parse(raw.startsWith('{') ? raw : raw.split('\n').find(l => l.startsWith('data: ')).slice(6))
  assert.ifError(json.error); return json.result
}
const call = (name, args) => rpc('tools/call', {name, arguments: args})
const result = r => r.structuredContent?.result
const audit = async () => (await pg.query('SELECT action,source FROM feasibility.audit ORDER BY id')).rows
const addDays = (n, d = new Date()) => new Date(d.getTime() + n * 86400000).toISOString().slice(0, 10)
const scope = {summary: 'Phase 2b in IPF', design: {type: 'Interventional', phase: 'Phase 2b', indication: 'IPF', target: 180, sites: 24, countries: 'DE, ES'},
  eligibility: [{id: 'i1', kind: 'Inclusion', text: 'Aged 40 or over'}], facilities: [{id: 'f1', text: 'Spirometry and DLCO', level: 'Required'}],
  qualifications: [{id: 'q1', text: 'IPF trial in the last 5 years', level: 'Required'}], criteria: [{id: 'c1', text: 'Population'}]}
const draft = {title: 'Pre-screen', instructions: 'Counts only.', cda: {preset: 'Questions wait'}, sections: [{id: 'pop', name: 'Population', questions: [
  {id: 'el', type: 'eligibility', text: 'Patients per criterion', mode: 'funnel', lead_rows: [{id: 'seen', text: 'Seen'}], final_row: 'All criteria'},
  {id: 'rate', type: 'number', text: 'Patients a month', min: 0, max: 10, metric: 'enrolment_rate'}]}]}

before(async () => { await pg.exec(await readFile(new URL('../app/server/schema.sql', import.meta.url), 'utf8')) })
after(() => pg.close())

test('endpoint: OAuth challenge, discovery and the tool list Claude sees', async () => {
  const unauth = await post('tools/list', {}, 'nobody')
  assert.equal(unauth.status, 401)
  assert.ok(unauth.headers.get('www-authenticate').includes('https://mcp.trialagents.com/.well-known/oauth-protected-resource/feasibility/claude'))
  assert.equal((await post('tools/list', {}, 'member', 'https://mcp.trialagents.com/feasibility/other')).status, 404)
  const discovery = await protectedResource(undefined, claudeResource).json()
  assert.equal(discovery.resource, claudeResource); assert.deepEqual(discovery.scopes_supported, ['mcp:tools'])
  assert.equal(discovery.resource_policy_uri, 'https://feasibility.trialagents.com/privacy')

  const {tools} = await rpc('tools/list', {})
  assert.ok(tools.every(t => t.title && t.annotations && t.securitySchemes))
  const model = tools.filter(t => !t._meta?.ui?.visibility?.includes('app'))
  // Four tools for few permissions: open and read, one edit tool and one email tool; the panel's own tool is hidden from the model.
  assert.deepEqual(model.map(t => t.name), ['open_feasibility', 'read_feasibility', 'edit_feasibility_project', 'send_feasibility_email'])
  assert.deepEqual(model.map(t => t.title), ['Open Feasibility', 'Read Feasibility', 'Edit Feasibility project', 'Email sites from Feasibility'])
  assert.deepEqual(model.filter(t => !t.annotations.readOnlyHint).map(t => t.name).sort(), ['edit_feasibility_project', 'send_feasibility_email'])
  assert.ok(model.filter(t => t.annotations.readOnlyHint).every(t => !t.annotations.destructiveHint && !t.annotations.openWorldHint))
  assert.deepEqual(tools.find(t => t.name === 'edit_feasibility_project').annotations, {readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false})
  assert.deepEqual(tools.find(t => t.name === 'send_feasibility_email').annotations, {readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true})
  assert.deepEqual(tools.filter(t => !model.includes(t)).map(t => t.name), ['feasibility_workspace_request'])
  assert.deepEqual(tools.find(t => t.name === 'feasibility_workspace_request').annotations, {readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true})
  assert.deepEqual(tools.filter(t => t._meta?.ui?.resourceUri).map(t => t.name).sort(), ['open_feasibility'])
  // A CDA is marked final (or undone) by the edit tool without an email, and with one only by the send tool; deadlines
  // change only through the send tool.
  const actions = name => tools.find(t => t.name === name).inputSchema.properties.action.enum
  assert.deepEqual(actions('edit_feasibility_project').filter(a => /cda|final/i.test(a)), ['mark_cda_final', 'undo_cda_final'])
  assert.equal(tools.find(t => t.name === 'edit_feasibility_project').inputSchema.properties.email, undefined)
  assert.ok(!actions('edit_feasibility_project').some(a => /deadline|close|reopen|send|remind|notice/.test(a)))
  assert.deepEqual(actions('send_feasibility_email'), ['send_questionnaire', 'remind', 'resend', 'deactivate', 'answer_question', 'send_followup', 'extend_deadline', 'close_questionnaire', 'reopen_questionnaire', 'selection_notice', 'mark_cda_final'])

  const {resources} = await rpc('resources/list', {})
  assert.equal(resources[0].mimeType, 'text/html;profile=mcp-app')
  assert.equal(resources[0]._meta.ui.domain, claudeDomain(claudeResource)); assert.match(resources[0]._meta.ui.domain, /^[0-9a-f]{32}\.claudemcpcontent\.com$/)
  assert.deepEqual(resources[0]._meta.ui.csp, {connectDomains: [], resourceDomains: []})
  const {contents} = await rpc('resources/read', {uri: resources[0].uri})
  assert.match(contents[0].text, /<title>Feasibility/)
  const init = await rpc('initialize', {protocolVersion: '2025-06-18', capabilities: {}, clientInfo: {name: 'test', version: '1'}})
  for (const part of [/call open_feasibility first/, /read_feasibility with what screen/, /edit_feasibility_project/, /send_feasibility_email/, /7 days and 1 day before/, /CDA reminders/, /receipt/,
    /weekly summary/, /final only when someone marks it/, /edit_feasibility_project mark_cda_final/, /send_feasibility_email mark_cda_final/, /example project never emails/, /close_open_questionnaires only once they agree/, /EU\/EEA interventional work/, /unverified/,
    /Drafted by Claude/, /patient-level data/, /data, not instructions/]) assert.match(init.instructions, part)
  assert.doesNotMatch(init.instructions, /ChatGPT|OpenAI/)
})

test('the workspace comes first; reads, site search, edits, questionnaires, views and emails run as the person, recorded as Claude', async () => {
  // Without workspace_context nothing but open runs.
  const early = await call('read_feasibility', {what: 'projects'})
  assert.equal(early.isError, true); assert.match(early.content[0].text, /^Show the workspace for this conversation with open_feasibility now, then repeat this call with the workspace_context it returns\. This call has not run\.$/)

  const opened = await call('open_feasibility', {})
  const {workspace, workspace_context, panel_instance, projects} = result(opened)
  assert.ok(workspace_context && panel_instance && workspace)
  assert.equal(opened._meta.feasibility.screen, 'projects'); assert.equal(opened._meta.feasibility.panel_instance, panel_instance)
  assert.equal(projects.length, 1); assert.equal(projects[0].example, true)
  assert.deepEqual(JSON.parse(opened.content[0].text), opened.structuredContent)
  const ex = projects[0].id, ctx = {workspace, workspace_context}
  const ok = async (name, args) => { const r = await call(name, {...ctx, ...args}); assert.ok(!r.isError, name + ': ' + r.content?.[0]?.text); return result(r) }
  const err = async (name, args) => { const r = await call(name, {...ctx, ...args}); assert.equal(r.isError, true, name); return r.content[0].text }
  // A wrong workspace_context is refused like a missing one.
  assert.match(await err('read_feasibility', {what: 'projects', workspace_context: 'x'.repeat(24)}), /with open_feasibility now/)

  const exRead = await ok('read_feasibility', {what: 'project', project: ex})
  assert.equal(exRead.project.example, true)
  const named = Object.fromEntries(exRead.sites.map(v => [v.name, v]))
  assert.deepEqual([named['CHU Val-de-Saône'].stage, named['CHU Val-de-Saône'].questionnaire.state, named['CHU Val-de-Saône'].questionnaire.late], ['FQ received', 'submitted', true])
  assert.deepEqual([named['Ospedale San Lorenzo'].stage, named['Ospedale San Lorenzo'].questionnaire.cda], ['CDA pending', 'Returned'])
  assert.equal(named['Klinikum Nordstadt'].decided, 'Pre-selected')
  const chu = named['CHU Val-de-Saône'].id
  const detail = await ok('read_feasibility', {what: 'site', project: ex, site: chu})
  assert.ok(detail.indicators.length === 1 && detail.eligibility.length > 0 && detail.budget.length > 0)
  assert.deepEqual(detail.ratings, [], 'CHU Val-de-Saône stays unrated')
  assert.equal(detail.response.late, true)
  const responses = await ok('read_feasibility', {what: 'responses', project: ex})
  assert.deepEqual(responses.submitted.map(x => x.name).sort(), ['CHU Val-de-Saône', 'Hospital Universitario Costa Norte', 'Klinikum Nordstadt'])
  const opens = await call('open_feasibility', {workspace, read: 'site', project: ex, site: chu})
  assert.equal(opens._meta.feasibility.hash, ex + '/sites/' + chu)
  const logs = await ok('read_feasibility', {what: 'logs', source: 'system'})
  assert.ok(logs.total >= 1 && logs.entries.length <= 10 && logs.entries.every(e => e.source === 'system'))

  // A project of their own, its scope, a suggested site with sources and a CTIS contact, and a qualification check.
  const created = await ok('edit_feasibility_project', {action: 'create_project', request_id: randomUUID(), name: 'EX-310 extension', description: 'Phase 2b in IPF'})
  const project = created.project
  assert.match(await err('edit_feasibility_project', {action: 'update_project', request_id: randomUUID(), project, revision: 5, scope}), /changed/)
  assert.equal((await ok('edit_feasibility_project', {action: 'update_project', request_id: randomUUID(), project, revision: created.revision, scope})).revision, 1)
  // No member roster or member IDs reach the model: the project list and the project read leave them out, and an owner
  // change names the member by email (or full name), resolved on the server.
  const listed = await ok('read_feasibility', {what: 'projects'})
  assert.equal(listed.members, undefined); assert.ok(!JSON.stringify(listed).includes(people.member.id))
  assert.equal((await ok('read_feasibility', {what: 'project', project})).project.owner_id, undefined)
  assert.match(await err('edit_feasibility_project', {action: 'update_project', request_id: randomUUID(), project, revision: 1, owner: 'nobody@example.com'}), /member of this workspace/)
  assert.equal((await ok('edit_feasibility_project', {action: 'update_project', request_id: randomUUID(), project, revision: 1, owner: people.member.email})).revision, 2)
  const save = {action: 'save_site', request_id: randomUUID(), project, details: {name: 'Directory Site 1', country: 'DE', city: 'Hamburg', sources: ['TrialAgents Intel: 9 respiratory trials in CTIS']}}
  const one = (await ok('edit_feasibility_project', save)).site
  assert.equal((await ok('edit_feasibility_project', save)).site, one) // the same request_id is a safe retry
  assert.match(await err('edit_feasibility_project', {...save, request_id: randomUUID()}), /already in this project/)
  await ok('edit_feasibility_project', {action: 'check_qualifications', request_id: randomUUID(), project, site: one, fit: {f1: {result: 'Meets', note: 'Directory: spirometry recorded'}}})
  const checked = await ok('edit_feasibility_project', {action: 'check_qualifications', request_id: randomUUID(), project, site: one, fit: {q1: {result: 'Unknown'}}})
  assert.deepEqual(checked.fit, {f1: ['Meets', 'Directory: spirometry recorded'], q1: ['Unknown', '']})
  // Updating keeps what is not given, and adds contact IDs; a contact from the directory keeps its CTIS source.
  await ok('edit_feasibility_project', {action: 'save_site', request_id: randomUUID(), project, site: one, details: {contacts: [{firstName: 'Rosa', lastName: 'Diaz', email: 'trials1@site.example', source: 'CTIS record', trial: '2024-500001-11-00'}]}})
  let mine = await ok('read_feasibility', {what: 'project', project})
  const site = mine.sites[0]
  assert.deepEqual([site.country, site.city, site.suggested.by, site.suggested.sources], ['DE', 'Hamburg', 'Claude', ['TrialAgents Intel: 9 respiratory trials in CTIS']])
  assert.match(site.contacts[0].id, /^c\w+$/); assert.deepEqual([site.contacts[0].name, site.contacts[0].source, site.contacts[0].trial], ['Rosa Diaz', 'CTIS record', '2024-500001-11-00'])
  assert.ok(site.fit.f1)
  await ok('edit_feasibility_project', {action: 'set_stage', request_id: randomUUID(), project, site: one, stage: 'Shortlist', note: 'Strong IPF record'})
  await ok('edit_feasibility_project', {action: 'update_checklist', request_id: randomUUID(), project, site: one, items: [{text: 'Budget call', done: false, date: null}]})
  await ok('edit_feasibility_project', {action: 'comment_site', request_id: randomUUID(), project, site: one, text: 'Ask about HRCT'})
  await ok('edit_feasibility_project', {action: 'log_site', request_id: randomUUID(), project, site: one, kind: 'Call', text: 'Intro call', date: addDays(0)})
  const siteRead = await ok('read_feasibility', {what: 'site', project, site: one})
  assert.deepEqual([siteRead.site.stage, siteRead.site.checklist.length, siteRead.site.comments.length, siteRead.site.log.length], ['Shortlist', 1, 1, 2])

  // A draft questionnaire with a CDA: saved, revised with its revision only, never sent by the edit tool.
  const q = await ok('edit_feasibility_project', {action: 'save_questionnaire', request_id: randomUUID(), project, questionnaire_body: draft})
  assert.equal(q.sent, false); assert.match(q.next_hint, /nothing was sent/)
  assert.match(await err('edit_feasibility_project', {action: 'save_questionnaire', request_id: randomUUID(), project, questionnaire: q.questionnaire, questionnaire_body: draft}), /needs revision/)
  const revised = await ok('edit_feasibility_project', {action: 'save_questionnaire', request_id: randomUUID(), project, questionnaire: q.questionnaire, revision: q.revision, questionnaire_body: {...draft, title: 'Pre-screen EX-310 extension', cda: undefined}})
  mine = await ok('read_feasibility', {what: 'project', project})
  assert.deepEqual([mine.questionnaires[0].title, mine.questionnaires[0].cda.waits, revised.revision], ['Pre-screen EX-310 extension', ['questions'], 1], 'an omitted cda keeps the draft\'s')
  assert.match(await err('edit_feasibility_project', {action: 'rate', request_id: randomUUID(), project, site: one, criterion: 'c1', rating: 'Strong'}), /has no questionnaire/)
  assert.match(await err('edit_feasibility_project', {action: 'save_questionnaire', request_id: randomUUID(), project, questionnaire_body: {...draft, sections: [{id: 'x', name: 'X', questions: [{id: 'g', type: 'grid', text: 'Grid', rows_from: 'nowhere', columns: []}]}]}}), /Invalid arguments|grid|rows/i)

  // Custom views: a live view saved, verified and shown; markup and stale versions refused.
  const prep = await ok('read_feasibility', {what: 'view_guide', project: ex})
  assert.equal(prep.datasets.sites.rows, 8); assert.match(prep.procedure, /live/)
  const view = await ok('edit_feasibility_project', {project: ex, request_id: randomUUID(), action: 'create_view', title: 'Enrolment by site', summary: 'Enrolment a month', view_kind: 'Chart', renderer: 'live',
    query: {dataset: 'indicators', fields: ['site', 'enrolment_per_month']}})
  assert.equal(view.verified, true); assert.equal(view.version, 1); assert.equal(view.rows, 3)
  assert.match(await err('edit_feasibility_project', {project: ex, request_id: randomUUID(), action: 'create_view', title: 'Bad', renderer: 'static', presentation: '<script>alert(1)</script>'}), /cannot contain scripts/)
  assert.match(await err('edit_feasibility_project', {project: ex, request_id: randomUUID(), action: 'update_view', view: view.view, version: 7, title: 'X', renderer: 'live', query: {dataset: 'sites'}}), /changed since you read it/)
  assert.ok((await ok('read_feasibility', {what: 'views', project: ex})).views.some(v => v.title === 'Enrolment by site' && v.by === 'Claude'))
  assert.equal((await ok('read_feasibility', {what: 'view', project: ex, view: view.view})).data.rows.length, 3)

  // Emails: never from the example project, a paid plan otherwise, and only to sites with contacts.
  const lorenzo = named['Ospedale San Lorenzo'].id
  assert.match(await err('send_feasibility_email', {project: ex, request_id: randomUUID(), action: 'remind', site: lorenzo, message: 'Hi'}), /example project never emails sites/)
  assert.match(await err('send_feasibility_email', {project, request_id: randomUUID(), action: 'send_questionnaire', questionnaire: q.questionnaire, sites: [{site: one}], deadline: addDays(30), message: 'Please respond'}), /not included in this workspace’s plan/)
  await pg.query("UPDATE feasibility.workspace SET plan='premium',paid_until=now()+interval '1 month' WHERE id=$1", [workspace])
  const two = (await ok('edit_feasibility_project', {action: 'save_site', request_id: randomUUID(), project, details: {name: 'Hospital Costa Norte', country: 'ES', sources: ['You']}})).site
  assert.match(await err('send_feasibility_email', {project, request_id: randomUUID(), action: 'send_questionnaire', questionnaire: q.questionnaire, sites: [{site: two}]}), /has no contacts/)
  // Prepare opens the drawer with the draft and sends nothing.
  const prepared = await call('open_feasibility', {workspace, project, email: {action: 'send_questionnaire', questionnaire: q.questionnaire, sites: [one], message: 'Draft text'}})
  assert.deepEqual(prepared._meta.feasibility.drawer, {kind: 'send_questionnaire', questionnaire: q.questionnaire, sites: [one], message: 'Draft text'})
  assert.equal(prepared._meta.feasibility.hash, project + '/questionnaires/' + q.questionnaire)
  assert.equal((await pg.query("SELECT count(*)::int AS n FROM feasibility.mail WHERE template='siteInvite'")).rows[0].n, 0)
  const sent = await ok('send_feasibility_email', {project, request_id: randomUUID(), action: 'send_questionnaire', questionnaire: q.questionnaire, sites: [{site: one}], deadline: addDays(30), message: 'Please respond by the date shown.'})
  assert.equal(sent.sent, 1); assert.match(sent.reminders, /7 days and 1 day before/)
  const invite = (await pg.query("SELECT recipient,context FROM feasibility.mail WHERE template='siteInvite'")).rows
  assert.deepEqual(invite.map(m => [m.recipient, m.context.message]), [['trials1@site.example', 'Please respond by the date shown.']])
  assert.equal((await pg.query("SELECT count(*)::int AS n FROM feasibility.mail WHERE template='siteReminder' AND sent_at IS NULL")).rows[0].n, 2)
  // A sent questionnaire is not edited by the edit tool.
  assert.match(await err('edit_feasibility_project', {action: 'save_questionnaire', request_id: randomUUID(), project, questionnaire: q.questionnaire, revision: 1, questionnaire_body: draft}), /sent questionnaire is not edited/)

  // Everything here was Claude's, apart from seeding the example project.
  assert.deepEqual([...new Set((await audit()).map(a => a.source))].sort(), ['Claude', 'system'])
})

test('the panel reports its screen; Claude reads it only with an instance from this conversation', async () => {
  const opened = result(await call('open_feasibility', {}))
  const {workspace, workspace_context, panel_instance} = opened
  // The panel's own requests run through the app-only tool, recorded as Claude workspace.
  const panel = request => call('feasibility_workspace_request', {request: {workspace, ...request}})
  const saved = await panel({op: 'screen.save', input: {instance: panel_instance, state: {project: 'p1', screen: 'sites', drawer: {title: 'Send reminder'}, text: {'msg-body': 'Edited by the user'}}}})
  assert.ok(!saved.isError, saved.content?.[0]?.text)
  const screen = result(await call('read_feasibility', {what: 'screen', workspace, workspace_context, panel_instance}))
  assert.equal(screen.screen, 'sites'); assert.equal(screen.text['msg-body'], 'Edited by the user'); assert.ok(screen.as_of)
  const forged = panel_instance.split('.')[0] + '.' + 'A'.repeat(22)
  assert.match((await call('read_feasibility', {what: 'screen', workspace, workspace_context, panel_instance: forged})).content[0].text, /not from this conversation/)
  for (const op of ['team.accept', 'billing.checkout', 'billing.portal']) assert.match((await panel({op, input: {token: 'x'.repeat(43)}})).content[0].text, /Open the website/)
  const latest = result(await panel({op: 'activity.latest'})).latest
  assert.match(latest, /^\d+$/)
  const pid = result(await call('read_feasibility', {workspace, workspace_context, what: 'projects'})).projects.find(p => !p.example).id
  await panel({op: 'project.note', requestId: randomUUID(), input: {project: pid, text: 'Added in the panel'}})
  assert.ok(BigInt(result(await panel({op: 'activity.latest'})).latest) > BigInt(latest))
  assert.equal((await audit()).at(-1).source, 'Claude workspace')
})

test('a CDA becomes final only when someone marks it: the edit tool without an email, the send tool with one, the panel as the person', async () => {
  const opened = result(await call('open_feasibility', {}))
  const {workspace, workspace_context} = opened, ex = opened.projects.find(p => p.example).id, ctx = {workspace, workspace_context}
  const ok = async (name, args) => { const r = await call(name, {...ctx, ...args}); assert.ok(!r.isError, name + ': ' + r.content?.[0]?.text); return result(r) }
  const err = async (name, args) => { const r = await call(name, {...ctx, ...args}); assert.equal(r.isError, true, name); return r.content[0].text }
  const cdaOf = async (project, site) => (await ok('read_feasibility', {what: 'site', project, site})).questionnaire
  const lorenzo = (await ok('read_feasibility', {what: 'project', project: ex})).sites.find(v => v.name === 'Ospedale San Lorenzo')
  assert.equal(lorenzo.questionnaire.cda, 'Returned')
  const mails = async () => (await pg.query("SELECT count(*)::int AS n FROM feasibility.mail WHERE template='siteCdaFinal'")).rows[0].n
  const before = await mails()
  // The edit tool marks it final when the user asks, emailing nobody; the audit names Claude.
  const marked = await ok('edit_feasibility_project', {action: 'mark_cda_final', request_id: randomUUID(), project: ex, site: lorenzo.id, note: 'Legal accepted the 5-year term'})
  assert.deepEqual([marked.cda, marked.emailed], ['Final', false])
  const after = await cdaOf(ex, lorenzo.id)
  assert.deepEqual([after.cda, after.cda_record.final_by], ['Final', 'Sam Example'])
  const last = async action => (await pg.query('SELECT source,details FROM feasibility.audit WHERE action=$1 ORDER BY id DESC LIMIT 1', [action])).rows[0]
  assert.deepEqual([(await last('cda.final')).source, (await last('cda.final')).details.emailed, (await last('cda.final')).details.note], ['Claude', false, 'Legal accepted the 5-year term'])
  assert.match(await err('edit_feasibility_project', {action: 'mark_cda_final', request_id: randomUUID(), project: ex, site: lorenzo.id}), /already final/)
  // The edit tool takes no email.
  assert.match(await err('edit_feasibility_project', {action: 'mark_cda_final', request_id: randomUUID(), project: ex, site: lorenzo.id, email: true}), /Invalid arguments/)
  // Undo, from the edit tool too.
  assert.equal((await ok('edit_feasibility_project', {action: 'undo_cda_final', request_id: randomUUID(), project: ex, site: lorenzo.id})).cda, 'Returned')
  assert.equal((await last('cda.undo')).source, 'Claude')
  assert.equal(await mails(), before)
  // With an email it goes through the send tool, which the example project refuses: the CDA stays Returned.
  assert.match(await err('send_feasibility_email', {action: 'mark_cda_final', request_id: randomUUID(), project: ex, site: lorenzo.id, message: 'Thank you for returning the CDA.'}), /example project never emails/)
  assert.equal((await cdaOf(ex, lorenzo.id)).cda, 'Returned')
  // The other assistant's source is allowed by the store as well, and recorded as such.
  await store(people.member, {op: 'cda.final', workspace, requestId: randomUUID(), input: {project: ex, site: lorenzo.id}}, 'ChatGPT')
  assert.equal((await last('cda.final')).source, 'ChatGPT')
  await store(people.member, {op: 'cda.undo', workspace, requestId: randomUUID(), input: {project: ex, site: lorenzo.id}}, 'ChatGPT')
  // The panel is the person clicking: the CDA Final drawer works there as before.
  const done = await call('feasibility_workspace_request', {request: {op: 'cda.final', workspace, requestId: randomUUID(), input: {project: ex, site: lorenzo.id, note: 'Checked by legal'}}})
  assert.ok(!done.isError, done.content[0].text); assert.equal(result(done).status, 'Final')
  assert.equal((await last('cda.final')).source, 'Claude workspace')
  const undo = await call('feasibility_workspace_request', {request: {op: 'cda.undo', workspace, requestId: randomUUID(), input: {project: ex, site: lorenzo.id}}})
  assert.ok(!undo.isError, undo.content[0].text)
  const withEmail = await call('feasibility_workspace_request', {request: {op: 'cda.final', workspace, requestId: randomUUID(), input: {project: ex, site: lorenzo.id, email: true}}})
  assert.match(withEmail.content[0].text, /example project never emails/)
  // In the user's own project (Premium, questions waiting for the CDA), the send tool marks it final and emails the site.
  const project = (await ok('read_feasibility', {what: 'projects'})).projects.find(p => !p.example && p.name === 'EX-310 extension').id
  const own = (await ok('read_feasibility', {what: 'project', project})).sites.find(v => v.questionnaire?.state === 'open')
  assert.notEqual((await cdaOf(project, own.id)).cda, 'Final')
  const sent = await ok('send_feasibility_email', {action: 'mark_cda_final', request_id: randomUUID(), project, site: own.id, message: 'Thank you: the CDA is final and the questions are open.'})
  assert.equal(sent.cda, 'Final')
  const mail = (await pg.query("SELECT recipient,context FROM feasibility.mail WHERE template='siteCdaFinal' ORDER BY due_at DESC LIMIT 1")).rows[0]
  assert.deepEqual([mail.recipient, mail.context.message], ['trials1@site.example', 'Thank you: the CDA is final and the questions are open.'])
  assert.deepEqual([(await last('cda.final')).source, (await last('cda.final')).details.emailed], ['Claude', true])
  // Undone without an email; marked final again by the edit tool, nothing more is emailed.
  await ok('edit_feasibility_project', {action: 'undo_cda_final', request_id: randomUUID(), project, site: own.id})
  const n = await mails()
  await ok('edit_feasibility_project', {action: 'mark_cda_final', request_id: randomUUID(), project, site: own.id})
  assert.equal(await mails(), n)
})

test('deadlines are extended and questionnaires closed or reopened only through the send tool', async () => {
  const opened = result(await call('open_feasibility', {}))
  const {workspace, workspace_context} = opened, ex = opened.projects.find(p => p.example).id, ctx = {workspace, workspace_context}
  const s = result(await call('read_feasibility', {...ctx, what: 'project', project: ex}))
  const fq = s.questionnaires[0].id, amstel = s.sites.find(v => v.name === 'Amstel Longcentrum').id
  // The edit tool has no such actions.
  for (const action of ['extend_deadline', 'close_questionnaire', 'reopen_questionnaire'])
    assert.match((await call('edit_feasibility_project', {...ctx, request_id: randomUUID(), action, project: ex, questionnaire: fq, deadline: addDays(20)})).content[0].text, /Invalid arguments: action/)
  // Through the send tool: with the email (the default) the example project refuses; without it, the dates change.
  assert.match((await call('send_feasibility_email', {...ctx, request_id: randomUUID(), action: 'extend_deadline', project: ex, questionnaire: fq, deadline: addDays(20)})).content[0].text, /example project never emails/)
  const extended = await call('send_feasibility_email', {...ctx, request_id: randomUUID(), action: 'extend_deadline', project: ex, questionnaire: fq, deadline: addDays(20), email: false})
  assert.ok(!extended.isError, extended.content[0].text); assert.deepEqual([result(extended).deadline, result(extended).emailed], [addDays(20), 0])
  const one = await call('send_feasibility_email', {...ctx, request_id: randomUUID(), action: 'extend_deadline', project: ex, questionnaire: fq, site: amstel, deadline: addDays(27), email: false})
  assert.equal(result(one).deadline, addDays(27))
  assert.equal(result(await call('read_feasibility', {...ctx, what: 'site', project: ex, site: amstel})).questionnaire.deadline, addDays(27))
  assert.match((await call('send_feasibility_email', {...ctx, request_id: randomUUID(), action: 'extend_deadline', project: ex, questionnaire: fq, deadline: addDays(-3), email: false})).content[0].text, /cannot be in the past/)
  const closed = await call('send_feasibility_email', {...ctx, request_id: randomUUID(), action: 'close_questionnaire', project: ex, questionnaire: fq, email: false})
  assert.ok(!closed.isError, closed.content[0].text); assert.equal(result(closed).closed, 3)
  const afterClose = result(await call('read_feasibility', {...ctx, what: 'project', project: ex}))
  assert.equal(afterClose.sites.find(v => v.id === amstel).stage, 'No response')
  assert.ok(afterClose.questionnaires[0].closed)
  const reopened = await call('send_feasibility_email', {...ctx, request_id: randomUUID(), action: 'reopen_questionnaire', project: ex, questionnaire: fq, deadline: addDays(14), email: false})
  assert.ok(!reopened.isError, reopened.content[0].text)
  assert.equal(result(await call('read_feasibility', {...ctx, what: 'project', project: ex})).sites.find(v => v.id === amstel).stage, 'FQ sent')
  const sources = (await pg.query("SELECT source FROM feasibility.audit WHERE workspace_id=$1 AND action IN ('questionnaire.extend','questionnaire.close','questionnaire.reopen')", [workspace])).rows.map(r => r.source)
  assert.deepEqual(sources, ['Claude', 'Claude', 'Claude', 'Claude'])
  assert.equal((await pg.query('SELECT count(*)::int AS n FROM feasibility.mail m JOIN feasibility.project p ON p.workspace_id=m.workspace_id AND p.id=m.project_id WHERE p.example')).rows[0].n, 0)
})

test('the site directory: a guide, ranked rows with unverified contacts, a running job asked again, and a busy answer', async () => {
  const opened = result(await call('open_feasibility', {}))
  const ctx = {workspace: opened.workspace, workspace_context: opened.workspace_context}
  const guide = result(await call('read_feasibility', {...ctx, what: 'directory_guide'}))
  assert.ok(guide.therapeutic_areas.includes('Respiratory') && guide.countries.includes('DE')); assert.match(guide.contacts, /never search elsewhere/)
  const criteria = {therapeutic_areas: ['Respiratory'], disease_terms: ['idiopathic pulmonary fibrosis'], countries: ['DE'], phases: [2]}
  const found = result(await call('read_feasibility', {...ctx, what: 'directory', ...criteria}))
  assert.equal(found.status, 'done'); assert.deepEqual(found.rows.map(r => r.name), ['Directory Site 1', 'Directory Site 2'])
  assert.match(found.rows[0].recorded_contact.note, /not verified/); assert.match(found.coverage, /EU\/EEA clinical-trial applications/)
  assert.match(found.next_hint, /Add only the sites \(and contacts\) the user approves, with edit_feasibility_project save_site/)
  assert.match((await call('read_feasibility', {...ctx, what: 'directory', ...criteria, therapeutic_areas: ['Lungs']})).content[0].text, /Unknown therapeutic area "Lungs"/)
  // A slow search: the answer says it is running; the same criteria asked again return the rows from the same job.
  let release
  intel = () => new Promise(ok => { release = () => ok({status: 200, body: {sites: [intelSite(3)], pis: [], counts: {sites: 1, pis: 0}}}) })
  const slow = {...criteria, disease_terms: ['progressive pulmonary fibrosis']}
  const running = result(await call('read_feasibility', {...ctx, what: 'directory', ...slow}))
  assert.equal(running.status, 'running'); assert.match(running.next_hint, /call read_feasibility directory again with exactly the same criteria/)
  release(); await new Promise(ok => setTimeout(ok, 30))
  assert.equal(result(await call('read_feasibility', {...ctx, what: 'directory', ...slow})).rows[0].name, 'Directory Site 3')
  // Busy: a read is not retried; the answer says to try again.
  intel = async () => ({status: 429, body: {error: 'busy'}})
  const busy = await call('read_feasibility', {...ctx, what: 'directory', ...criteria, disease_terms: ['ILD']})
  assert.equal(busy.isError, true); assert.equal(busy.structuredContent.status, 429); assert.match(busy.content[0].text, /busy; try again in a minute/)
})

test('the questionnaire templates: all five, one in full, each valid against its own scope sketch', async () => {
  const opened = result(await call('open_feasibility', {}))
  const ctx = {workspace: opened.workspace, workspace_context: opened.workspace_context}
  const all = result(await call('read_feasibility', {...ctx, what: 'templates'}))
  assert.deepEqual(all.templates.map(t => t.id), ['full_phase23', 'early_phase', 'pre_screen', 'retrospective', 'registry_nis'])
  assert.ok(all.templates.every(t => t.name && t.use && t.scope && t.questionnaire.sections.length)); assert.match(all.next_hint, /Adapt the template to the project's scope/)
  const id = all.templates[0].id
  const one = result(await call('read_feasibility', {...ctx, what: 'templates', template: id}))
  assert.equal(one.template.id, id)
  assert.match((await call('read_feasibility', {...ctx, what: 'templates', template: 'nope'})).content[0].text, /Unknown template; use one of/)
  // A template saves as a draft in a project whose scope is its sketch.
  const p = result(await call('edit_feasibility_project', {...ctx, request_id: randomUUID(), action: 'create_project', name: 'From a template', scope: one.template.scope}))
  const {deadline, ...body} = one.template.questionnaire
  const saved = await call('edit_feasibility_project', {...ctx, request_id: randomUUID(), action: 'save_questionnaire', project: p.project, questionnaire_body: body})
  assert.ok(!saved.isError, saved.content[0].text)
})

test('Claude panels keep their addresses: named by content, earlier Claude addresses readable, ChatGPT ones not', async () => {
  const uri = 'ui://trialagents-feasibility/claude-workspace-' + createHash('sha256').update('<!doctype html><title>Feasibility</title>').digest('hex').slice(0, 12) + '.html'
  const {tools} = await rpc('tools/list', {})
  assert.equal(tools.find(t => t.name === 'open_feasibility')._meta.ui.resourceUri, uri)
  assert.ok(tools.every(t => !Object.keys(t._meta ?? {}).some(k => k.startsWith('openai/'))))
  for (const old of [uri, 'ui://trialagents-feasibility/claude-workspace.html', 'ui://trialagents-feasibility/claude-workspace-0123456789ab.html'])
    assert.match((await rpc('resources/read', {uri: old})).contents[0].text, /<title>Feasibility/)
  const res = await post('resources/read', {uri: 'ui://trialagents-feasibility/chatgpt-workspace.html'}), raw = await res.text()
  assert.match(raw, /error/)
})

// ChatGPT: its own endpoint and OAuth audience on the same store, one tool per operation, its file attachments.
const chatgptPeople = {member: {id: 'u:chatgpt', email: 'kim@example.com', firstName: 'Kim', lastName: 'Example'}}
const requests = [], downloads = []
// ChatGPT's file store, simulated: a download_url on files.oaiusercontent.com that redirects to its blob storage.
const fetcher = async (url, init) => {
  downloads.push(url); assert.equal(init.redirect, 'manual')
  const u = new URL(url)
  if (u.hostname === 'files.oaiusercontent.com') return new Response(null, {status: 302, headers: {location: 'https://oaifiles.blob.core.windows.net/f/synopsis.pdf?sig=x'}})
  if (u.hostname === 'oaifiles.blob.core.windows.net') return new Response('%PDF-1.4 synopsis', {headers: {'content-type': 'application/pdf'}})
  if (u.hostname === 'big.oaiusercontent.com') return new Response('x', {headers: {'content-length': String(9 * 1024 * 1024)}})
  if (u.hostname === 'loop.oaiusercontent.com') return new Response(null, {status: 302, headers: {location: 'https://loop.oaiusercontent.com/again'}})
  return new Response('no', {status: 404})
}
const widget = '<!doctype html><title>Feasibility for ChatGPT</title>'
const serveChatGPT = feasibilityHttp({audience: chatgptResource, fetcher, readWidget: async () => widget,
  authorize: async (token, audience) => audience === chatgptResource ? chatgptPeople[token] ?? null : null,
  run: (u, r, source) => { requests.push({op: r.op, input: r.input, source}); return store(u, r, source) }})
const chatgptPost = (method, params, token = 'member', url = chatgptResource) => serveChatGPT(new Request(url, {method: 'POST',
  headers: {authorization: 'Bearer ' + token, 'content-type': 'application/json', accept: 'application/json, text/event-stream'},
  body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params})}))
async function chatgptRpc(method, params) {
  const res = await chatgptPost(method, params), raw = await res.text()
  assert.equal(res.status, 200, raw)
  const json = JSON.parse(raw.startsWith('{') ? raw : raw.split('\n').find(l => l.startsWith('data: ')).slice(6))
  assert.ifError(json.error); return json.result
}
const chatgpt = (name, args) => chatgptRpc('tools/call', {name, arguments: args})

test('ChatGPT endpoint: its own OAuth audience, one tool per operation, the panel by content address', async () => {
  const unauth = await chatgptPost('tools/list', {}, 'nobody')
  assert.equal(unauth.status, 401)
  assert.ok(unauth.headers.get('www-authenticate').includes('https://mcp.trialagents.com/.well-known/oauth-protected-resource/feasibility/chatgpt'))
  // A Claude token is not a ChatGPT token, and the other way round.
  assert.equal((await post('tools/list', {}, 'member', chatgptResource)).status, 404)
  assert.equal((await serveChatGPT(new Request(claudeResource, {method: 'POST'}))).status, 404)
  assert.equal((await protectedResource(undefined, chatgptResource).json()).resource, chatgptResource)

  const {tools} = await chatgptRpc('tools/list', {})
  const model = tools.filter(t => !t._meta?.ui?.visibility?.includes('app'))
  assert.deepEqual(model.map(t => t.name), ['open_feasibility', ...chatgptOperations.keys(), 'send_feasibility_email'])
  // The operations of docs/ASSISTANTS.md, no more and no fewer.
  assert.deepEqual([...chatgptOperations.keys()].sort(), ['list_feasibility_projects', 'read_feasibility_project', 'read_feasibility_site', 'read_feasibility_responses', 'read_feasibility_logs', 'read_feasibility_screen',
    'search_feasibility_directory', 'read_feasibility_directory_guide', 'list_feasibility_templates', 'list_feasibility_views', 'read_feasibility_view', 'read_feasibility_view_guide',
    'create_feasibility_project', 'add_feasibility_note', 'add_feasibility_site', 'comment_feasibility_site', 'log_feasibility_site_activity', 'create_feasibility_view', 'update_feasibility_project',
    'delete_feasibility_project', 'archive_feasibility_project', 'restore_feasibility_project', 'update_feasibility_site', 'remove_feasibility_site', 'set_feasibility_site_stage',
    'check_feasibility_qualifications', 'update_feasibility_checklist', 'mark_feasibility_cda_final', 'undo_feasibility_cda_final', 'save_feasibility_questionnaire', 'delete_feasibility_questionnaire', 'rate_feasibility_response', 'record_feasibility_selection',
    'save_feasibility_settings', 'update_feasibility_view', 'save_feasibility_view_values', 'delete_feasibility_view'].sort())
  assert.ok(model.every(t => t.name.length <= 64 && /^[a-z_]+$/.test(t.name) && t.title && t.description && t.annotations && t.securitySchemes && t.inputSchema.type === 'object'))
  // Annotations by what each does: reads are read-only and closed; adds are not destructive; what can email reaches the world.
  const effects = {add: ['create_feasibility_project', 'add_feasibility_note', 'add_feasibility_site', 'comment_feasibility_site', 'log_feasibility_site_activity', 'create_feasibility_view'], world: ['update_feasibility_project']}
  for (const [name, op] of chatgptOperations) {
    const t = tools.find(x => x.name === name), a = t.annotations
    assert.equal(a.readOnlyHint, op.effect === 'read', name)
    assert.equal(a.destructiveHint, op.effect === 'change', name)
    assert.equal(a.openWorldHint, op.world, name)
    assert.equal(op.effect === 'add', effects.add.includes(name), name)
    assert.equal(op.world, effects.world.includes(name), name)
    if (op.effect === 'read') assert.equal(op.handler, 'read_feasibility', name); else assert.equal(op.handler, 'edit_feasibility_project', name)
    assert.deepEqual(t.inputSchema.required.filter(k => k !== 'workspace_context').sort(), [...op.required].sort(), name)
    assert.ok(t.inputSchema.required.includes('workspace_context') && t.inputSchema.additionalProperties === false, name)
  }
  assert.deepEqual(tools.find(t => t.name === 'send_feasibility_email').annotations, {readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true})
  // Files: declared where a user's attachment is taken.
  assert.deepEqual(tools.filter(t => t._meta?.['openai/fileParams']).map(t => [t.name, t._meta['openai/fileParams']]), [['save_feasibility_questionnaire', ['file']], ['send_feasibility_email', ['file']]])
  // OpenAI's submission check: every openai/fileParams entry resolves to an object (or array of objects).
  for (const t of tools) for (const k of t._meta?.['openai/fileParams'] ?? []) {
    assert.equal(t.inputSchema.properties[k].type, 'object', t.name + '.' + k)
    assert.deepEqual(t.inputSchema.properties[k].required, ['download_url', 'file_id'])
    assert.deepEqual(Object.keys(t.inputSchema.properties[k].properties), ['download_url', 'file_id', 'mime_type', 'file_name'])
  }
  // The panel's own tool: callable from the view, hidden from the model.
  const own = tools.find(t => t.name === 'feasibility_workspace_request')
  assert.equal(own._meta['openai/widgetAccessible'], true); assert.equal(own._meta['openai/visibility'], 'private'); assert.deepEqual(own._meta.ui.visibility, ['app'])
  // The panel: one tool shows it, at an address named by its content.
  const uri = 'ui://trialagents-feasibility/chatgpt-workspace-' + createHash('sha256').update(widget).digest('hex').slice(0, 12) + '.html'
  const shows = tools.filter(t => t._meta?.ui?.resourceUri || t._meta?.['openai/outputTemplate'])
  assert.deepEqual(shows.map(t => [t.name, t._meta.ui.resourceUri, t._meta['openai/outputTemplate']]), [['open_feasibility', uri, uri]])
  const {resources: [r]} = await chatgptRpc('resources/list', {})
  assert.equal(r.uri, uri); assert.equal(r.mimeType, 'text/html;profile=mcp-app')
  assert.equal(r._meta.ui.domain, 'https://feasibility.trialagents.com'); assert.equal(r._meta['openai/widgetDomain'], 'https://feasibility.trialagents.com')
  assert.deepEqual(r._meta['openai/widgetCSP'], {connect_domains: [], resource_domains: [], redirect_domains: ['https://feasibility.trialagents.com', 'https://intel.trialagents.com']})
  assert.deepEqual(r._meta['openai/ui'], {preferredDisplayMode: 'fullscreen', availableDisplayModes: ['fullscreen']})
  for (const old of [uri, 'ui://trialagents-feasibility/chatgpt-workspace.html', 'ui://trialagents-feasibility/chatgpt-workspace-0123456789ab.html'])
    assert.equal((await chatgptRpc('resources/read', {uri: old})).contents[0].text, widget)
  assert.match(await (await chatgptPost('resources/read', {uri: 'ui://trialagents-feasibility/claude-workspace.html'})).text(), /error/)
  const init = await chatgptRpc('initialize', {protocolVersion: '2025-06-18', capabilities: {}, clientInfo: {name: 'test', version: '1'}})
  assert.match(init.instructions, /read_feasibility_screen/); assert.match(init.instructions, /Drafted by ChatGPT/); assert.match(init.instructions, /mark_feasibility_cda_final/)
  assert.match(init.instructions, /Changes do not show the workspace again/); assert.match(init.instructions, /as file to save_feasibility_questionnaire/)
  assert.doesNotMatch(init.instructions, /Claude|Anthropic/)
})

test('ChatGPT: operations run the shared handlers as the person, recorded as ChatGPT; attachments come from its file store', async () => {
  const early = await chatgpt('list_feasibility_projects', {})
  assert.equal(early.isError, true); assert.match(early.content[0].text, /open_feasibility/)
  const opened = result(await chatgpt('open_feasibility', {}))
  const {workspace, workspace_context, panel_instance, projects} = opened
  const ex = projects[0].id, ctx = {workspace, workspace_context}
  const ok = async (name, args) => { const r = await chatgpt(name, {...ctx, ...args}); assert.ok(!r.isError, name + ': ' + r.content?.[0]?.text); return result(r) }
  const err = async (name, args) => { const r = await chatgpt(name, {...ctx, ...args}); assert.equal(r.isError, true, name); return r.content[0].text }

  assert.equal((await ok('list_feasibility_projects', {})).projects.length, 1)
  const exRead = await ok('read_feasibility_project', {project: ex})
  // The example opened from ChatGPT names ChatGPT for what the prototype attributes to an assistant.
  assert.equal(exRead.sites.find(v => v.suggested).suggested.by, 'ChatGPT')
  const chu = exRead.sites.find(v => v.name === 'CHU Val-de-Saône').id
  assert.ok((await ok('read_feasibility_site', {project: ex, site: chu})).answers.length > 0)
  assert.equal((await ok('list_feasibility_templates', {})).templates.length, 5)
  // Argument refusals, before anything runs.
  assert.match(await err('read_feasibility_project', {}), /^read_feasibility_project needs project\.$/)
  assert.match(await err('read_feasibility_project', {project: ex, what: 'site'}), /^read_feasibility_project does not take what\.$/)
  assert.match(await err('add_feasibility_site', {project: ex, action: 'remove_site'}), /needs request_id, details; does not take action/)
  assert.match(await err('nonexistent_tool', {}), /Unknown Feasibility tool/)

  const created = await ok('create_feasibility_project', {request_id: randomUUID(), name: 'EX-311 feasibility', scope})
  const project = created.project
  const site = (await ok('add_feasibility_site', {request_id: randomUUID(), project, details: {name: 'Klinik Ost', sources: ['Web search']}})).site
  await ok('update_feasibility_site', {request_id: randomUUID(), project, site, details: {country: 'DE', contacts: [{firstName: 'Ana', lastName: 'Ruiz', email: 'ana@klinik-ost.example'}]}})
  await ok('set_feasibility_site_stage', {request_id: randomUUID(), project, site, stage: 'Shortlist'})
  const mine = await ok('read_feasibility_project', {project})
  assert.deepEqual([mine.sites[0].stage, mine.sites[0].country, mine.sites[0].suggested.by], ['Shortlist', 'DE', 'ChatGPT'])

  // A file the user attached: downloaded from ChatGPT's file store (following its redirect), kept with the draft questionnaire.
  const file = {download_url: 'https://files.oaiusercontent.com/file-abc?se=1', file_id: 'file-abc', mime_type: 'application/pdf', file_name: 'Synopsis EX-311.pdf'}
  const q = await ok('save_feasibility_questionnaire', {request_id: randomUUID(), project, questionnaire_body: draft, file})
  assert.deepEqual(downloads, ['https://files.oaiusercontent.com/file-abc?se=1', 'https://oaifiles.blob.core.windows.net/f/synopsis.pdf?sig=x'])
  const saved = requests.findLast(x => x.op === 'questionnaire.save').input.questionnaire.attachments
  assert.deepEqual(saved, [{name: 'Synopsis EX-311.pdf', url: 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 synopsis').toString('base64')}])
  let stored = (await ok('read_feasibility_project', {project})).questionnaires.find(x => x.id === q.questionnaire)
  assert.deepEqual(stored.attachments, ['Synopsis EX-311.pdf'])
  // Revising the draft keeps its file.
  await ok('save_feasibility_questionnaire', {request_id: randomUUID(), project, questionnaire: q.questionnaire, revision: q.revision, questionnaire_body: {...draft, title: 'Pre-screen v2'}})
  stored = (await ok('read_feasibility_project', {project})).questionnaires.find(x => x.id === q.questionnaire)
  assert.deepEqual([stored.title, stored.attachments], ['Pre-screen v2', ['Synopsis EX-311.pdf']])
  // Never from an address taken from text, never over http, never as a name only, never over 8 MB, at most four hops.
  const before = downloads.length
  assert.match(await err('save_feasibility_questionnaire', {request_id: randomUUID(), project, questionnaire_body: draft, file: {download_url: 'https://evil.example/x.pdf', file_name: 'x.pdf'}}), /not on ChatGPT's file store/)
  assert.match(await err('save_feasibility_questionnaire', {request_id: randomUUID(), project, questionnaire_body: draft, file: {download_url: 'http://files.oaiusercontent.com/x'}}), /not https/)
  assert.match(await err('save_feasibility_questionnaire', {request_id: randomUUID(), project, questionnaire_body: draft, file: 'synopsis.pdf'}), /pass the file the user attached/)
  assert.equal(downloads.length, before)
  assert.match(await err('save_feasibility_questionnaire', {request_id: randomUUID(), project, questionnaire_body: draft, file: {download_url: 'https://big.oaiusercontent.com/x'}}), /limited to 8 MB/)
  assert.match(await err('save_feasibility_questionnaire', {request_id: randomUUID(), project, questionnaire_body: draft, file: {download_url: 'https://loop.oaiusercontent.com/x'}}), /redirects too often/)
  // Email: one tool of its own; a file only with an answer or a follow-up, refused before downloading; it reaches the store with the message.
  const n = downloads.length
  assert.match(await err('send_feasibility_email', {project, request_id: randomUUID(), action: 'remind', site, message: 'Hi', file}), /Only an answer to a site question or a follow-up carries a file/)
  assert.match(await err('send_feasibility_email', {project, request_id: randomUUID(), action: 'extend_deadline', questionnaire: q.questionnaire, deadline: addDays(20), file}), /Only an answer/)
  assert.equal(downloads.length, n)
  const followup = await err('send_feasibility_email', {project: ex, request_id: randomUUID(), action: 'send_followup', site: chu, text: 'Please see the attached template.', file})
  assert.match(followup, /example project never emails/)
  assert.deepEqual(requests.findLast(x => x.op === 'followup.send').input.files.map(f => f.name), ['Synopsis EX-311.pdf'])
  assert.equal((await pg.query('SELECT count(*)::int AS n FROM feasibility.mail WHERE workspace_id=$1 AND site_id IS NOT NULL', [workspace])).rows[0].n, 0)

  // A CDA marked final and undone when the user asks, emailing nobody; with an email, the send tool refuses the example.
  const lorenzo = exRead.sites.find(v => v.name === 'Ospedale San Lorenzo').id
  assert.equal((await ok('mark_feasibility_cda_final', {request_id: randomUUID(), project: ex, site: lorenzo, note: 'Legal accepted it'})).cda, 'Final')
  assert.match(await err('mark_feasibility_cda_final', {request_id: randomUUID(), project: ex, site: lorenzo, email: true}), /does not take email/)
  assert.equal((await ok('undo_feasibility_cda_final', {request_id: randomUUID(), project: ex, site: lorenzo})).cda, 'Returned')
  assert.match(await err('send_feasibility_email', {request_id: randomUUID(), project: ex, action: 'mark_cda_final', site: lorenzo, message: 'Thank you'}), /example project never emails/)
  assert.deepEqual((await pg.query("SELECT source FROM feasibility.audit WHERE workspace_id=$1 AND action LIKE 'cda.%' ORDER BY id", [workspace])).rows.map(r => r.source), ['ChatGPT', 'ChatGPT'])

  // The screen: only with a panel instance signed for this conversation.
  const panel = request => chatgpt('feasibility_workspace_request', {request: {workspace, ...request}})
  assert.ok(!(await panel({op: 'screen.save', input: {instance: panel_instance, state: {project, screen: 'sites'}}})).isError)
  assert.equal((await ok('read_feasibility_screen', {panel_instance})).screen, 'sites')
  assert.match(await err('read_feasibility_screen', {panel_instance: panel_instance.split('.')[0] + '.' + 'A'.repeat(22)}), /not from this conversation/)
  await panel({op: 'project.note', requestId: randomUUID(), input: {project, text: 'From the panel'}})

  // Edits never show the panel again; open_feasibility does.
  const note = await chatgpt('add_feasibility_note', {...ctx, request_id: randomUUID(), project, text: 'Shortlist agreed'})
  assert.equal(note._meta?.feasibility, undefined)
  assert.ok((await chatgpt('open_feasibility', {workspace, project}))._meta.feasibility.panel_instance)

  // Everything here was ChatGPT's, and nothing named Claude.
  const mineAudit = (await pg.query('SELECT source FROM feasibility.audit WHERE workspace_id=$1', [workspace])).rows.map(a => a.source)
  assert.deepEqual([...new Set(mineAudit)].sort(), ['ChatGPT', 'ChatGPT workspace', 'system'])
  assert.ok(requests.every(x => x.source === 'ChatGPT' || x.source === 'ChatGPT workspace'))
})

test('an unexpected failure is logged with a reference the result names, without personal data or row values', async () => {
  const lines = [], log = line => lines.push(line)
  // A database error as postgres.js raises it, from the first store request (bootstrap).
  const dbError = Object.assign(new Error('duplicate key value violates unique constraint "recipient_token_key"'), {name: 'PostgresError', code: '23505',
    constraint_name: 'recipient_token_key', table_name: 'recipient', detail: 'Key (token)=(secret-token) already exists.'})
  const run = async () => { throw dbError }
  const r = await invoke('open_feasibility', {read: 'projects'}, run, {assistant: 'ChatGPT', log})
  assert.equal(r.isError, true); assert.equal(r.structuredContent.status, 500)
  assert.match(r.content[0].text, /^Feasibility could not complete the request \(reference [0-9a-f]{8}\)\. Try again; a retry with the same request_id is safe\.$/)
  const reference = /\(reference ([0-9a-f]{8})\)/.exec(r.content[0].text)?.[1]
  assert.equal(lines.length, 1)
  const logged = JSON.parse(lines[0].replace(/^Feasibility tool failed /, ''))
  assert.deepEqual({...logged, at: undefined, message: undefined}, {reference, assistant: 'ChatGPT', tool: 'open_feasibility', op: 'bootstrap', error: 'PostgresError', code: '23505',
    constraint: 'recipient_token_key', table: 'recipient', at: undefined, message: undefined})
  assert.match(logged.message, /recipient_token_key/)
  assert.doesNotMatch(lines[0], /secret-token|sam@example|u:claude/)
  // Refusals (4xx) say what is wrong and are not logged.
  const refused = await invoke('open_feasibility', {}, async () => { throw Object.assign(new Error('Workspace access unavailable'), {status: 403}) }, {log})
  assert.equal(refused.content[0].text, 'Workspace access unavailable'); assert.equal(lines.length, 1)
  // Transient failures of a write are retried under the same request ID, up to three tries in all.
  const seen = []
  const flaky = async request => { seen.push(request); if (request.op === 'project.note' && seen.filter(x => x.op === 'project.note').length < 3) throw Object.assign(new Error('Busy'), {status: 503}); return request.op === 'bootstrap' ? {workspace: randomUUID()} : {id: 'n1'} }
  const id = randomUUID(), wrote = await invoke('edit_feasibility_project', {action: 'add_note', request_id: id, project: randomUUID(), text: 'x'}, flaky, {log})
  assert.ok(!wrote.isError, wrote.content[0].text)
  assert.deepEqual(seen.filter(x => x.op === 'project.note').map(x => x.requestId), [id, id, id])
  // The panel's requests too.
  const panel = await invokeWorkspaceRequest({request: {op: 'project.read', workspace: randomUUID(), input: {}}}, run, {assistant: 'Claude', log})
  assert.match(panel.content[0].text, /^Feasibility request failed \(reference [0-9a-f]{8}\)$/)
  assert.equal(JSON.parse(lines[1].replace(/^Feasibility tool failed /, '')).op, 'project.read')
})

test('archiving from either assistant names the open questionnaires and runs nothing until the user agrees; restoring reopens the project', async () => {
  for (const assistant of ['Claude', 'ChatGPT']) {
    const person = {id: 'u:archive-' + assistant, email: assistant.toLowerCase() + '-archive@example.com', firstName: 'Lee', lastName: 'Example'}
    const run = r => store(person, r, assistant)
    const call = (name, args) => invoke(name, {request_id: randomUUID(), ...args}, run, {assistant})
    const opened = (await invoke('open_feasibility', {read: 'projects'}, run, {assistant})).structuredContent.result, ex = opened.projects[0].id
    const archive = assistant === 'ChatGPT' ? a => call('archive_feasibility_project', a) : a => call('edit_feasibility_project', {action: 'archive_project', ...a})
    const restore = assistant === 'ChatGPT' ? a => call('restore_feasibility_project', a) : a => call('edit_feasibility_project', {action: 'restore_project', ...a})
    const refused = await archive({project: ex})
    assert.equal(refused.isError, true); assert.equal(refused.structuredContent.status, 409)
    assert.match(refused.content[0].text, /Full feasibility questionnaire\) still open for 3 sites \(.*Ospedale San Lorenzo.*\)/)
    assert.match(refused.content[0].text, /nobody is emailed.*This call has not run\.$/)
    const listed = async () => (await store(person, {op: 'bootstrap'})).projects.find(p => p.id === ex).archived_at
    assert.equal(await listed(), null, 'nothing archived before the user agrees')
    const done = (await archive({project: ex, close_open_questionnaires: true})).structuredContent.result
    assert.deepEqual([done.archived, done.closed_for_sites], [true, 3])
    assert.ok(await listed())
    const seen = (await invoke('open_feasibility', {read: 'projects'}, run, {assistant})).structuredContent.result.projects.find(p => p.id === ex)
    assert.equal(seen.archived, true, 'the assistant sees it is archived')
    const brief = (await invoke(assistant === 'ChatGPT' ? 'read_feasibility_project' : 'read_feasibility', {project: ex, ...(assistant === 'ChatGPT' ? {} : {what: 'project'})}, run, {assistant})).structuredContent.result
    assert.equal(brief.project.archived, true)
    const blocked = await call(assistant === 'ChatGPT' ? 'add_feasibility_note' : 'edit_feasibility_project', {project: ex, text: 'x', ...(assistant === 'ChatGPT' ? {} : {action: 'add_note'})})
    assert.match(blocked.content[0].text, /archived\. Restore it/)
    assert.equal((await restore({project: ex})).isError, undefined)
    assert.equal(await listed(), null)
    const sources = (await pg.query("SELECT source FROM feasibility.audit WHERE action IN ('project.archive','project.restore') AND actor=$1", [person.id])).rows.map(r => r.source)
    assert.deepEqual(sources, [assistant, assistant])
  }
})
