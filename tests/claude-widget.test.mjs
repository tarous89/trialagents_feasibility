// Step 8: the Claude panel. dist/feasibility-claude.html in Chromium under Claude's sandbox CSP, connected to a simulated
// host (ext-apps AppBridge) that forwards tool calls to the real MCP endpoint and store on PGlite. Copied from
// TrialAgents Outsource's panel test, with Feasibility's screens, the CDA Final drawer and the in-page dialogs.
// Skipped when Playwright is not installed.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {randomUUID, createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {PGlite} from '@electric-sql/pglite'
import {hostDb} from './host-db.mjs'
import {feasibility} from '../app/server/store.mjs'
import {feasibilityHttp, claudeResource, claudeDomain} from '../mcp/http.mjs'
import {claudeWidgetUri} from '../mcp/tools.mjs'

let chromium = null
try { chromium = createRequire(import.meta.url)('playwright').chromium } catch {
  try { chromium = createRequire(execFileSync('npm', ['root', '-g']).toString().trim() + '/')('playwright').chromium } catch {}
}
const wait = ms => new Promise(r => setTimeout(r, ms))
const until = async (fn, tries = 40) => { for (let i = 0; i < tries; i++) { const v = await fn(); if (v) return v; await wait(150) } return fn() }
const EX = 'Full feasibility · EX-310 Phase 2b in IPF'

test('Claude shows the workspace in its own view: Open app, Ask Claude, drafts in the send drawer, the screen, chat changes, dialogs and the CDA Final drawer', {skip: !chromium && 'Playwright is not installed'}, async t => {
  execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/build.mjs', import.meta.url))])
  const widget = await readFile(new URL('../dist/feasibility-claude.html', import.meta.url), 'utf8')
  // One self-contained document: no script or stylesheet loads from the app (the sandbox CSP below also blocks requests).
  assert.ok(!/<script[^>]+src=|<link[^>]+stylesheet/i.test(widget))
  assert.ok(widget.includes('FEASIBILITY_ASSISTANTS=["Claude"]'))
  assert.ok(!/window\.openai|\bopenai\b/.test(widget), 'the Claude panel never touches window.openai')

  const pg = new PGlite(); t.after(() => pg.close())
  await pg.exec(await readFile(new URL('../app/server/schema.sql', import.meta.url), 'utf8'))
  // The host's account records: Personal and Support work inside the panel.
  const profile = {email: 'sam@example.com', firstName: 'Sam', lastName: 'Example', organization: ''}, supportMessages = []
  const account = {read: async () => profile, save: async (u, x) => Object.assign(profile, x), support: async (u, message) => { supportMessages.push(message) }}
  const store = feasibility(hostDb(pg), {account})
  const user = {id: 'u:panel', email: 'sam@example.com', firstName: 'Sam', lastName: 'Example'}
  const sources = []
  const serve = feasibilityHttp({authorize: async () => user, run: (u, r, source) => { sources.push(source); return store(u, r, source) }, readWidget: async () => widget})
  async function mcp(method, params) {
    const res = await serve(new Request(claudeResource, {method: 'POST', headers: {authorization: 'Bearer x', 'content-type': 'application/json', accept: 'application/json, text/event-stream'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params})}))
    const raw = await res.text(), json = JSON.parse(raw.startsWith('{') ? raw : raw.split('\n').find(l => l.startsWith('data: ')).slice(6))
    assert.ifError(json.error); return json.result
  }
  const claude = (name, args) => mcp('tools/call', {name, arguments: args})
  // The panel's address names its content, so Claude fetches a changed panel instead of the copy it kept;
  // earlier addresses still open older conversations, with the current panel.
  const uri = 'ui://trialagents-feasibility/claude-workspace-' + createHash('sha256').update(widget).digest('hex').slice(0, 12) + '.html'
  const listed = (await mcp('tools/list', {})).tools.find(x => x.name === 'open_feasibility')
  assert.equal(listed._meta.ui.resourceUri, uri)
  assert.deepEqual((await mcp('resources/list', {})).resources.map(r => r.uri), [uri])
  assert.ok(!(await mcp('tools/list', {})).tools.some(x => x._meta?.ui?.resourceUri === claudeWidgetUri))
  const {contents: [resource]} = await mcp('resources/read', {uri})
  assert.equal(resource.text, widget); assert.equal(resource.mimeType, 'text/html;profile=mcp-app')
  // Claude opens it in the side panel by itself: the preference is on the resources/read item, with Claude's own sandbox domain.
  assert.equal(resource._meta.ui.preferredDisplayMode, 'fullscreen')
  assert.equal(resource._meta.ui.domain, claudeDomain('https://mcp.trialagents.com/feasibility/claude'))
  assert.match(resource._meta.ui.domain, /^[0-9a-f]{32}\.claudemcpcontent\.com$/)
  for (const old of ['claude-workspace', 'claude-workspace-0123456789ab']) assert.equal((await mcp('resources/read', {uri: 'ui://trialagents-feasibility/' + old + '.html'})).contents[0].text, widget)

  // Claude opens the example project's sites.
  const first = await claude('open_feasibility', {})
  const {workspace, workspace_context, projects} = first.structuredContent.result
  const ex = projects[0].id
  const opened = await claude('open_feasibility', {project: ex, screen: 'sites'})
  const instance = opened.structuredContent.result.panel_instance
  const sites = Object.fromEntries((await claude('read_feasibility', {workspace, workspace_context, what: 'project', project: ex})).structuredContent.result.sites.map(v => [v.name, v.id]))

  const host = await build({stdin: {resolveDir: process.cwd(), contents: `
    import {AppBridge, PostMessageTransport} from '@modelcontextprotocol/ext-apps/app-bridge';
    const iframe = document.querySelector('iframe'), modes = ['inline', 'fullscreen'];
    const bridge = new AppBridge(null, {name: 'test', version: '1'}, {serverTools: {}, openLinks: {}, message: {text: {}}}, {hostContext: {displayMode: 'inline', availableDisplayModes: modes}});
    bridge.onrequestdisplaymode = async ({mode}) => { await window.modeRequested(mode); bridge.setHostContext({displayMode: mode, availableDisplayModes: modes}); return {mode} };
    bridge.oncalltool = p => window.dispatch(p);
    bridge.onopenlink = p => window.opened(p.url).then(() => ({}));
    bridge.onmessage = p => window.sent(p).then(() => ({}));
    window.sendResult = r => bridge.sendToolResult(r);
    bridge.oninitialized = () => bridge.sendToolResult(${JSON.stringify({content: opened.content, structuredContent: opened.structuredContent, _meta: opened._meta})});
    bridge.connect(new PostMessageTransport(iframe.contentWindow, iframe.contentWindow)).then(() => iframe.src = '/widget');`}, bundle: true, write: false, format: 'iife'})
  const browser = await chromium.launch(); t.after(() => browser.close())
  const page = await browser.newPage({viewport: {width: 1300, height: 900}}), links = [], messages = [], calls = [], errors = [], modes = [], dialogs = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('dialog', d => { dialogs.push(d.type()); void d.dismiss() })
  await page.exposeFunction('sent', p => { messages.push(p) })
  await page.exposeFunction('opened', u => { links.push(u) })
  await page.exposeFunction('modeRequested', m => { modes.push(m) })
  await page.exposeFunction('dispatch', async p => { calls.push(p.arguments?.request?.op ?? p.name); return claude(p.name, p.arguments) })
  // A window.openai that records any use: the Claude panel must never touch it.
  await page.addInitScript(() => { if (location.pathname !== '/widget') return; window.openaiUses = []; window.openai = new Proxy({}, {get: (o, k) => { if (typeof k === 'string') window.openaiUses.push(k); return undefined }}) })
  // Claude's sandbox: no external origins.
  const csp = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src data:; connect-src 'none'; frame-src blob: data:"
  await page.route('https://host.example/**', route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/widget') return route.fulfill({contentType: 'text/html', headers: {'Content-Security-Policy': csp}, body: resource.text})
    if (path === '/host.js') return route.fulfill({contentType: 'application/javascript', body: host.outputFiles[0].text})
    return route.fulfill({contentType: 'text/html', body: '<style>*{margin:0}iframe{width:100vw;height:100vh;border:none}</style><iframe></iframe><script src="/host.js"></script>'})
  })
  await page.goto('https://host.example/')
  const frame = page.frameLocator('iframe'), inFrame = () => page.frames().find(f => f.url().endsWith('/widget'))
  await frame.locator('h1', {hasText: 'Sites'}).waitFor({timeout: 10000}).catch(e => { throw new Error(JSON.stringify({errors, calls}), {cause: e}) })
  assert.ok(calls.every(c => ['bootstrap', 'project.read', 'screen.save', 'activity.latest', 'team.list', 'account.read'].includes(c)), calls.join())
  assert.ok(await frame.getByText('Ospedale San Lorenzo').first().isVisible())
  const go = hash => inFrame().evaluate(h => window.feasibility.navigate({hash: h}), hash)
  const text = () => inFrame().evaluate(() => document.body.innerText)

  // Personal and Support open in the panel itself, not on the website.
  await go('settings/Personal')
  await frame.locator('[data-save-account] [name=organization]').fill('Example Bio')
  await frame.locator('[data-save-account] button[type=submit]').click()
  await frame.locator('#notice', {hasText: 'Details saved'}).waitFor()
  assert.equal(profile.organization, 'Example Bio')
  await go('settings/Support')
  await frame.locator('[data-support] textarea').fill('How do I add a second workspace?')
  await frame.locator('[data-support] button[type=submit]').click()
  await frame.getByText('Message received.').waitFor()
  assert.deepEqual(supportMessages, ['How do I add a second workspace?'])
  // The App tab names Claude only.
  await go('settings/App')
  await frame.getByText(/You are using Feasibility inside Claude/).waitFor()
  // Billing states the plan; no plans, prices, badges or plan buttons in the panel.
  await go('settings/Billing')
  await frame.getByText(/This workspace is on \w+\./).waitFor()
  assert.match(await text(), /The workspace owner manages the plan in the Feasibility web app/)
  assert.doesNotMatch(await text(), /€|Most popular|Choose|Upgrade|See plans|Compare plans|per month/)
  assert.equal(await frame.locator('.pkg, [data-plan], [data-billing-portal], [data-settings-go="Billing"]').count(), 0)
  await go('settings/Team')
  assert.doesNotMatch(await text(), /See plans|€|Upgrade/)
  assert.ok(!calls.includes('billing.checkout') && !calls.includes('billing.portal'))
  await go(ex + '/sites')

  // Header: Open app only, at the same screen.
  const header = frame.locator('#pipeline-header .assistant-link')
  assert.deepEqual(await header.allInnerTexts(), ['Open app'])
  await header.click()
  await until(() => links.length)
  assert.equal(links[0], 'https://feasibility.trialagents.com/?workspace=' + workspace + '#' + ex + '/sites')

  // Ask Claude (here on the Custom views tab) sends the prepared request into the chat with where the user is.
  await go(ex + '/assessment/views')
  const ask = frame.locator('[data-handoff="Claude"]').first()
  assert.equal(await ask.innerText(), 'Ask Claude')
  assert.equal(await frame.locator('[data-handoff="ChatGPT"]').count(), 0)
  await ask.click()
  await until(() => messages.length)
  const said = messages[0].content[0].text
  assert.ok(said.startsWith('Create a custom view for “' + EX + '”'), said)
  assert.ok(said.includes('[Feasibility panel: ') && said.includes('panel_instance ' + instance) && said.includes('screen assessment') && said.includes('workspace ' + workspace), said)

  // The screen reaches Claude, with the site open.
  await go(ex + '/sites')
  await frame.locator('.site-link', {hasText: 'Amstel Longcentrum'}).first().click()
  const screenNow = async (panel_instance = instance) => (await claude('read_feasibility', {what: 'screen', workspace, workspace_context, panel_instance})).structuredContent?.result
  let sc = await until(async () => { const s = await screenNow(); return s?.open_site && s })
  assert.equal(sc.screen, 'sites'); assert.equal(sc.project.name, EX); assert.equal(sc.open_site, sites['Amstel Longcentrum'])
  await inFrame().evaluate(() => document.getElementById('drawer').close())

  // A change made in the chat appears without reloading.
  await claude('edit_feasibility_project', {workspace, workspace_context, project: ex, request_id: randomUUID(), action: 'save_site', details: {name: 'Hôpital Pasteur Nice', country: 'FR', sources: ['You']}})
  assert.equal(await frame.getByText('Hôpital Pasteur Nice').count(), 0)
  await frame.getByText('Hôpital Pasteur Nice').first().waitFor({timeout: 12000})

  // open_feasibility with email opens the send drawer with Claude's draft; the user's edit reaches Claude.
  const prepared = await claude('open_feasibility', {workspace, project: ex, email: {action: 'remind', site: sites['Amstel Longcentrum'], message: 'Dear Sanne, a short reminder from Claude.'}})
  assert.ok(!prepared.isError, prepared.content[0].text)
  await page.evaluate(r => window.sendResult(r), {content: prepared.content, structuredContent: prepared.structuredContent, _meta: prepared._meta})
  const body = frame.locator('#msg-body')
  await body.waitFor({timeout: 8000})
  assert.equal(await body.inputValue(), 'Dear Sanne, a short reminder from Claude.')
  await body.fill('Dear Sanne, edited by me.')
  // Each result that shows the panel names a new panel instance; the panel reports under the latest one.
  const latestPanel = prepared.structuredContent.result.panel_instance
  sc = await until(async () => { const s = await screenNow(latestPanel); return s?.text?.['msg-body'] === 'Dear Sanne, edited by me.' && s })
  assert.equal(sc.text['msg-body'], 'Dear Sanne, edited by me.'); assert.match(sc.drawer.title, /Send reminder/)
  // Sending from the example project is refused before anything is emailed, in an in-page dialog.
  await frame.locator('[data-send-message]').click()
  await frame.getByText('The example project never emails').first().waitFor()
  await inFrame().evaluate(() => document.getElementById('drawer').close())

  // Confirmations stay in the panel: the askFirst dialog.
  await go(ex + '/overview')
  await frame.locator('.title-actions [data-delete-example]').click()
  const dialog = frame.locator('#confirm-dialog')
  await dialog.waitFor()
  assert.match(await dialog.innerText(), /Delete the example project\?/)
  await dialog.locator('button[value="no"]').click()
  await dialog.waitFor({state: 'hidden'})
  assert.ok(await frame.locator('h1').first().isVisible())
  assert.ok((await inFrame().evaluate(() => window.feasibility.D.projects.length)) >= 1, 'the example project is kept')

  // The CDA Final drawer works in the panel, because the person is the one clicking (recorded as Claude workspace).
  await go(ex + '/sites/' + sites['Ospedale San Lorenzo'])
  await frame.locator('#drawer [data-cda-final]').first().click()
  await frame.locator('#drawer h2', {hasText: 'Mark the CDA final'}).waitFor()
  const mailBox = frame.locator('#drawer [data-outcome-email]')
  if (await mailBox.count()) await mailBox.uncheck()
  await frame.locator('#cda-note').fill('Covered by the master CDA')
  await frame.locator('[data-confirm-cda-final]').click()
  await frame.locator('#notice', {hasText: 'CDA final for Ospedale San Lorenzo'}).waitFor()
  const lorenzo = (await claude('read_feasibility', {workspace, workspace_context, what: 'site', project: ex, site: sites['Ospedale San Lorenzo']})).structuredContent.result
  assert.equal(lorenzo.questionnaire.cda, 'Final')
  assert.equal((await pg.query("SELECT source FROM feasibility.audit WHERE action='cda.final'")).rows[0].source, 'Claude workspace')

  assert.deepEqual(errors, []); assert.deepEqual(dialogs, [])
  // Claude refuses a mode request without a click, so the view makes none; the resource's preference does it.
  assert.deepEqual(modes, [])
  assert.deepEqual(await inFrame().evaluate(() => window.openaiUses), [])
  assert.ok(sources.includes('Claude workspace') && sources.includes('Claude') && !sources.some(s => /ChatGPT/.test(s)), [...new Set(sources)].join())
  assert.equal((await pg.query('SELECT count(*)::int AS n FROM feasibility.mail')).rows[0].n, 0)
})
