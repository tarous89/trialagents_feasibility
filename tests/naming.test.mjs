// Step 12: each assistant's version names only that assistant (docs/ASSISTANTS.md, "Each host names only itself"):
// nothing a ChatGPT user or model sees says Claude, and nothing a Claude user or model sees says ChatGPT or OpenAI.
// Checked on the panel each host loads, the tool list, instructions and resources each endpoint serves, the results of a
// session that uses every tool, action and email action, the plugin package and the audit sources. No model names
// appear anywhere in them either. The web app (dist/feasibility.html) offers both and is not checked. Copied from
// TrialAgents Outsource.
//
// Exceptions (the list below says where each is allowed and why). Also by design, not listed because no session here
// can produce it: records made through the other assistant keep its name (a site "suggested by", a rating "Drafted by",
// a log entry's source), because that is who made them. A workspace used from one assistant only never shows the
// other's name: the example project names the assistant the workspace was first opened from (app/server/example.mjs);
// each session below uses its own workspace and checks its records and audit sources.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile, readdir} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {PGlite} from '@electric-sql/pglite'
import {hostDb} from './host-db.mjs'
import {feasibility} from '../app/server/store.mjs'
import {feasibilityHttp, claudeResource, chatgptResource} from '../mcp/http.mjs'
import {chatgptOperations} from '../mcp/chatgpt-operations.mjs'

const root = new URL('../', import.meta.url)
const hosts = {
  ChatGPT: {resource: chatgptResource, panel: 'dist/feasibility-chatgpt.html', plugin: 'plugins/chatgpt', other: /claude|anthropic/i},
  Claude: {resource: claudeResource, panel: 'dist/feasibility-claude.html', plugin: 'plugins/claude', other: /chatgpt|openai|oaiusercontent|oaistatic/i},
}
// Model names and identifiers never appear in what either host serves or packages.
const models = /\b(?:gpt-?\d[\w.-]*|o[134]-(?:mini|preview|pro)|sonnet|opus|haiku|claude-(?:\d|instant|opus|sonnet|haiku)[\w.-]*|gemini|llama)\b/i
// Where the other name may appear: [host, places, the exact text (escaping aside), the reason]. Each is removed once
// from that place before the check, so a second occurrence still fails.
const exceptions = [
  ['ChatGPT', ['panel', 'resources/read'], /Hash-based subdomains \(e\.g\., \\*`\{hash\}\.claudemcpcontent\.com\\*`\)/,
    'The MCP Apps library (@modelcontextprotocol/ext-apps) bundled into the panel documents the ui.domain field of its ' +
    'schema with example sandbox domains of both hosts. It is a schema description inside library code: never shown ' +
    'on screen, never sent to the host or the model.'],
  ['Claude', ['panel', 'resources/read'], /URL-derived subdomains \(e\.g\., \\*`www-example-com\.oaiusercontent\.com\\*`\)/,
    'The same MCP Apps library description, naming the other host\'s sandbox domain.'],
]
const found = (host, place, text) => {
  const rest = exceptions.filter(([h, places]) => h === host && places.includes(place)).reduce((t, [, , exact]) => t.replace(exact, ''), text)
  const m = rest.match(new RegExp('.{0,60}(?:' + hosts[host].other.source + ').{0,60}', 'gis')) ?? []
  const named = rest.match(new RegExp('.{0,60}' + models.source + '.{0,60}', 'gis')) ?? []
  return [...m, ...named.map(x => 'model name ' + x)].map(x => place + ': …' + x + '…')
}

execFileSync(process.execPath, [fileURLToPath(new URL('scripts/build.mjs', root))])

for (const [host, h] of Object.entries(hosts)) test(host + ' panel, tools, instructions, results, records and package name only ' + host, async () => {
  const pg = new PGlite()
  await pg.exec(await readFile(new URL('app/server/schema.sql', root), 'utf8'))
  const db = hostDb(pg)
  const site = {id: 's1', name: 'Directory Site', country: 'DE', rank: 1, contact: {name: 'Dr Example', email: 'trials@site.example'}, matchedPIs: [], metrics: {therapeuticAreaTrials: 4, diseaseMatchedTrials: 2, latestTrialYear: 2026, sponsors: [], evidence: []}}
  const directory = {fetch: async () => ({ok: true, status: 200, json: async () => ({sites: [site], pis: [], counts: {sites: 1, pis: 0}})}), base: 'https://mcp.example', token: 'service-token', wait: 500, poll: 20}
  const store = feasibility(db, {directory, account: {read: async () => ({email: 'kim@example.com', firstName: 'Kim', lastName: 'Example', organization: ''}), save: async () => ({}), support: async () => {}}})
  const widget = await readFile(new URL(h.panel, root), 'utf8')
  const user = {id: 'u:naming-' + host, email: 'kim@example.com', firstName: 'Kim', lastName: 'Example'}
  const fetcher = async () => new Response('a synopsis', {headers: {'content-type': 'text/plain'}})
  const serve = feasibilityHttp({audience: h.resource, authorize: async () => user, run: store, readWidget: async () => widget, fetcher})
  const seen = []
  async function rpc(method, params) {
    const res = await serve(new Request(h.resource, {method: 'POST', headers: {authorization: 'Bearer x', 'content-type': 'application/json', accept: 'application/json, text/event-stream'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params})}))
    const raw = await res.text(), json = JSON.parse(raw.startsWith('{') ? raw : raw.split('\n').find(l => l.startsWith('data: ')).slice(6))
    seen.push([method + (params?.name ? ' ' + params.name : ''), JSON.stringify(json)])
    return json.result
  }
  const problems = [...found(host, 'panel', widget)]

  const init = await rpc('initialize', {protocolVersion: '2025-06-18', capabilities: {}, clientInfo: {name: 'naming', version: '1'}})
  assert.ok(init.instructions.length > 1500)
  const {tools} = await rpc('tools/list', {})
  const {resources} = await rpc('resources/list', {})
  await rpc('resources/read', {uri: resources[0].uri})

  // A session that touches every tool, action and email action, including refusals and hints.
  const call = (name, args) => rpc('tools/call', {name, arguments: args})
  await call(host === 'ChatGPT' ? 'list_feasibility_projects' : 'read_feasibility', host === 'ChatGPT' ? {} : {what: 'projects'}) // refused: open first
  const opened = (await call('open_feasibility', {read: 'projects'})).structuredContent.result
  const {workspace, workspace_context, panel_instance} = opened, ex = opened.projects[0].id
  const ctx = {workspace, workspace_context}
  const exProject = (await call(host === 'ChatGPT' ? 'read_feasibility_project' : 'read_feasibility', {...ctx, project: ex, ...(host === 'ChatGPT' ? {} : {what: 'project'})})).structuredContent.result
  const named = Object.fromEntries(exProject.sites.map(v => [v.name, v.id]))
  const chu = named['CHU Val-de-Saône'], lorenzo = named['Ospedale San Lorenzo'], amstel = named['Amstel Longcentrum'], fq = exProject.questionnaires[0].id
  const view = exProject.views[0].id, criterion = 'overall', question = randomUUID()
  const body = {title: 'Pre-screen', sections: [{id: 's1', name: 'Population', questions: [{id: 'k1', type: 'number', text: 'Patients a month', metric: 'enrolment_rate'}]}]}
  const viewArgs = {title: 'Enrolment', summary: 'By site', view_kind: 'Chart', renderer: 'live', query: {dataset: 'indicators', fields: ['site', 'enrolment_per_month']}}
  const directoryArgs = {therapeutic_areas: ['Respiratory'], disease_terms: ['idiopathic pulmonary fibrosis'], countries: ['DE']}
  if (host === 'ChatGPT') {
    const project = (await call('create_feasibility_project', {...ctx, request_id: randomUUID(), name: 'Naming check'})).structuredContent.result.project
    const args = {
      list_feasibility_projects: {}, read_feasibility_project: {project: ex}, read_feasibility_site: {project: ex, site: chu}, read_feasibility_responses: {project: ex}, read_feasibility_logs: {},
      read_feasibility_screen: {panel_instance}, search_feasibility_directory: directoryArgs, read_feasibility_directory_guide: {}, list_feasibility_templates: {},
      list_feasibility_views: {project: ex}, read_feasibility_view: {project: ex, view}, read_feasibility_view_guide: {project: ex},
      create_feasibility_project: {name: 'Second', copy_sites_from: ex}, add_feasibility_note: {project, text: 'Note'},
      add_feasibility_site: {project, details: {name: 'Klinik Ost', sources: ['Directory']}}, comment_feasibility_site: {project: ex, site: chu, text: 'Good'},
      log_feasibility_site_activity: {project: ex, site: chu, kind: 'Call', text: 'Call', date: '2026-12-01'}, create_feasibility_view: {project: ex, ...viewArgs},
      update_feasibility_project: {project, revision: 0, description: 'Checked'}, delete_feasibility_project: {project: randomUUID()},
      archive_feasibility_project: {project: ex}, restore_feasibility_project: {project: ex},
      update_feasibility_site: {project: ex, site: chu, details: {city: 'Lyon'}}, remove_feasibility_site: {project: ex, site: chu},
      set_feasibility_site_stage: {project: ex, site: chu, stage: 'Backup'}, check_feasibility_qualifications: {project: ex, site: chu, fit: {}},
      update_feasibility_checklist: {project: ex, site: chu, items: [{text: 'Budget call', done: false}]},
      mark_feasibility_cda_final: {project: ex, site: lorenzo, note: 'Legal accepted it'}, undo_feasibility_cda_final: {project: ex, site: lorenzo},
      save_feasibility_questionnaire: {project, questionnaire_body: body, file: {download_url: 'https://files.oaiusercontent.com/x', file_id: 'file-x', file_name: 'Synopsis.txt'}},
      delete_feasibility_questionnaire: {project, questionnaire: randomUUID()}, rate_feasibility_response: {project: ex, site: chu, criterion, rating: 'Strong', comment: 'Clear plan'},
      record_feasibility_selection: {project: ex, rationale: 'Best fit', approver: 'Kim Example'}, save_feasibility_settings: {},
      update_feasibility_view: {project: ex, view: randomUUID(), version: 1, title: 'X', renderer: 'live'}, save_feasibility_view_values: {project: ex, view, version: 1, values: {}},
      delete_feasibility_view: {project: ex, view: randomUUID()},
    }
    assert.deepEqual(Object.keys(args).sort(), [...chatgptOperations.keys()].sort())
    for (const [name, a] of Object.entries(args)) await call(name, {...ctx, ...(chatgptOperations.get(name).required.includes('request_id') ? {request_id: randomUUID()} : {}), ...a})
  } else {
    for (const what of ['projects', 'logs', 'responses', 'views', 'view_guide', 'directory_guide', 'templates']) await call('read_feasibility', {...ctx, what, project: ex})
    await call('read_feasibility', {...ctx, what: 'directory', ...directoryArgs})
    await call('read_feasibility', {...ctx, what: 'site', project: ex, site: chu})
    await call('read_feasibility', {...ctx, what: 'view', project: ex, view})
    await call('read_feasibility', {...ctx, what: 'screen', panel_instance})
    const project = (await call('edit_feasibility_project', {...ctx, request_id: randomUUID(), action: 'create_project', name: 'Naming check', copy_sites_from: ex})).structuredContent.result.project
    const edits = {update_project: {project, revision: 0, description: 'Checked'}, add_note: {project, text: 'Note'}, save_site: {project, details: {name: 'Klinik Ost', sources: ['Directory']}},
      remove_site: {project: ex, site: chu}, set_stage: {project: ex, site: chu, stage: 'Backup'}, comment_site: {project: ex, site: chu, text: 'Good'},
      log_site: {project: ex, site: chu, kind: 'Call', text: 'Call', date: '2026-12-01'}, check_qualifications: {project: ex, site: chu, fit: {}},
      update_checklist: {project: ex, site: chu, items: [{text: 'Budget call', done: false}]}, save_questionnaire: {project, questionnaire_body: body},
      mark_cda_final: {project: ex, site: lorenzo, note: 'Legal accepted it'}, undo_cda_final: {project: ex, site: lorenzo},
      delete_questionnaire: {project, questionnaire: randomUUID()}, rate: {project: ex, site: chu, criterion, rating: 'Strong'}, record_selection: {project: ex, rationale: 'Best fit'},
      save_settings: {}, create_view: {project: ex, ...viewArgs}, update_view: {project: ex, view: randomUUID(), version: 1, title: 'X', renderer: 'live'},
      save_view_values: {project: ex, view, version: 1, values: {}}, delete_view: {project: ex, view: randomUUID()},
      archive_project: {project: ex}, restore_project: {project: ex}, delete_project: {project: randomUUID()}}
    const actions = tools.find(t => t.name === 'edit_feasibility_project').inputSchema.properties.action.enum
    assert.deepEqual(Object.keys(edits).concat('create_project').sort(), [...actions].sort())
    for (const [action, a] of Object.entries(edits)) await call('edit_feasibility_project', {...ctx, request_id: randomUUID(), action, ...a})
  }
  // Every email action (each refused: the example project never emails), and the send drawer.
  const sends = {send_questionnaire: {questionnaire: fq, sites: [{site: amstel}]}, remind: {site: amstel}, resend: {site: amstel}, deactivate: {site: amstel},
    answer_question: {site: amstel, question, text: 'Yes'}, send_followup: {site: chu, text: 'One more question'}, extend_deadline: {questionnaire: fq, deadline: '2099-01-31'},
    close_questionnaire: {questionnaire: fq}, reopen_questionnaire: {questionnaire: fq, deadline: '2099-01-31'}, selection_notice: {site: chu, stage: 'Backup'}, mark_cda_final: {site: lorenzo}}
  assert.deepEqual(Object.keys(sends).sort(), [...tools.find(t => t.name === 'send_feasibility_email').inputSchema.properties.action.enum].sort())
  for (const [action, a] of Object.entries(sends)) await call('send_feasibility_email', {...ctx, request_id: randomUUID(), project: ex, action, message: 'Hello', ...a})
  for (const email of [{action: 'remind', site: amstel}, {action: 'send_questionnaire', questionnaire: fq, sites: [amstel]}, {action: 'selection_notice', site: chu, stage: 'Backup'}, {action: 'send_followup', site: chu}])
    await call('open_feasibility', {workspace, project: ex, email: {...email, message: 'Hello'}})
  await call('feasibility_workspace_request', {request: {op: 'bootstrap', workspace}})
  await call('feasibility_workspace_request', {request: {op: 'project.read', workspace, input: {project: ex}}})
  await call('feasibility_workspace_request', {request: {op: 'project.note', workspace, requestId: randomUUID(), input: {project: ex, text: 'From the panel'}}})
  await call('feasibility_workspace_request', {request: {op: 'cda.final', workspace, requestId: randomUUID(), input: {project: ex, site: lorenzo}}})

  for (const [where, text] of seen) problems.push(...found(host, where, text))
  // Audit sources and records in this workspace.
  const sources = (await pg.query('SELECT DISTINCT source FROM feasibility.audit')).rows.map(r => r.source)
  problems.push(...found(host, 'audit', sources.join(' ')))
  assert.ok(sources.includes(host) && sources.includes(host + ' workspace'), sources.join())
  const records = (await pg.query("SELECT body::text AS t FROM feasibility.site UNION ALL SELECT coalesce(draft_by,'') FROM feasibility.rating UNION ALL SELECT row_to_json(v)::text FROM feasibility.view v UNION ALL SELECT row_to_json(a)::text FROM feasibility.audit a")).rows.map(r => r.t).join(' ')
  problems.push(...found(host, 'records', records))
  await pg.close()

  // The plugin package for this host.
  async function files(dir) {
    const out = []
    for (const e of await readdir(new URL(dir + '/', root), {withFileTypes: true})) {
      const path = dir + '/' + e.name
      if (e.isDirectory()) out.push(...await files(path))
      else if (!/\.png$/.test(e.name)) out.push(path)
    }
    return out
  }
  const packaged = await files(h.plugin)
  assert.ok(packaged.length >= 3, h.plugin)
  for (const path of packaged) problems.push(...found(host, path, await readFile(new URL(path, root), 'utf8')))
  assert.deepEqual(problems, [])
  // Where this host's own name must appear: it is what the user sees.
  assert.match(init.instructions, new RegExp('Drafted by ' + host))
  assert.ok(widget.includes('FEASIBILITY_ASSISTANTS=["' + host + '"]'), 'the panel names its own host only')
  assert.ok(tools.length >= 5)
})
