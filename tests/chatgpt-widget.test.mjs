// Step 11: the ChatGPT panel. dist/feasibility-chatgpt.html in Chromium under a strict sandbox CSP, connected to a
// simulated ChatGPT host that forwards tool calls to the real MCP endpoint (/feasibility/chatgpt) and store on PGlite.
// ChatGPT runs MCP Apps views over the same ui/* bridge as Claude (Pipeline, CTIS and Outsource use nothing else there),
// so the host is an ext-apps AppBridge set up as ChatGPT is: full screen, downloads, links and messages. The frame also
// gets a window.openai object that records every use, to show the view needs none of it. Copied from TrialAgents
// Outsource's panel test, with Feasibility's screens.
// Set SHOTS=<dir> for screenshots at 420 and 760 px. Skipped when Playwright is not installed.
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
import {feasibilityHttp, chatgptResource} from '../mcp/http.mjs'

let chromium = null
try { chromium = createRequire(import.meta.url)('playwright').chromium } catch {
  try { chromium = createRequire(execFileSync('npm', ['root', '-g']).toString().trim() + '/')('playwright').chromium } catch {}
}
const wait = ms => new Promise(r => setTimeout(r, ms))
const until = async (fn, tries = 40) => { for (let i = 0; i < tries; i++) { const v = await fn(); if (v) return v; await wait(150) } return fn() }
const EX = 'PACE Phase 2 trial in IPF'

// The page's layout rules, checked on what is on screen: no sideways page scroll, body text 15px and controls 14px as
// on the web app, and no heading touching a field below or beside it.
async function layoutProblems(frame) {
  return frame.evaluate(() => {
    const seen = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' }
    const px = el => parseFloat(getComputedStyle(el).fontSize), out = []
    if (document.documentElement.scrollWidth > window.innerWidth + 1) out.push('page overflows sideways (' + document.documentElement.scrollWidth + ' > ' + window.innerWidth + ')')
    for (const el of [document.querySelector('main'), document.getElementById('drawer')]) if (el && px(el) !== 15) out.push('body text ' + px(el) + 'px')
    // Exceptions, by design (app/web/app.css, prototype/src/feasibility.css): the compact controls inside table rows (row
    // actions, stage pickers, rating and qualification marks, row comments) are 13px. Names that open a record (site and
    // item links) are text, and section tabs (nav) are navigation, not controls.
    const compact = '.row-actions button, .act, .stage-select, select.mark, .move button, .section-head input, .seg-pill, .chip, .rc-toggle, .mini, .filter-chip, table input, table select, table button'
    for (const el of document.querySelectorAll('main button:not(.assistant-link):not(.text-link):not(.link):not(.site-link):not(.item-link):not(nav button), main select, main input:not([type=checkbox]):not([type=radio]):not([type=file]), #drawer button:not(.text-link):not(.link):not(.site-link):not(.item-link), #drawer select, #drawer input:not([type=checkbox]):not([type=radio]):not([type=file])'))
      if (seen(el) && !el.matches(compact) && px(el) !== 14) out.push((el.textContent.trim() || el.name || el.className || el.tagName).slice(0, 30) + ' ' + px(el) + 'px')
    // The open drawer covers the page, so its headings and fields are compared with each other only.
    const layer = document.getElementById('drawer').open ? '#drawer' : 'main'
    const heads = [...document.querySelectorAll(['h1', 'h2', 'h3'].map(h => layer + ' ' + h).join())].filter(seen)
    const fields = [...document.querySelectorAll(['input', 'select', 'textarea'].map(f => layer + ' ' + f).join())].filter(seen)
    for (const h of heads) for (const f of fields) {
      const a = h.getBoundingClientRect(), b = f.getBoundingClientRect()
      const across = a.left < b.right && b.left < a.right, along = a.top < b.bottom && b.top < a.bottom
      if (across && (along || Math.abs(b.top - a.bottom) < 2 || Math.abs(a.top - b.bottom) < 2)) out.push('heading “' + h.textContent.trim().slice(0, 30) + '” touches a field')
    }
    return [...new Set(out)]
  })
}

test('ChatGPT shows the workspace full screen: Open app, Ask ChatGPT, drafts, Personal and Support, the screen, chat changes, in-panel confirmations, downloads', {skip: !chromium && 'Playwright is not installed'}, async t => {
  execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/build.mjs', import.meta.url))])
  const widget = await readFile(new URL('../dist/feasibility-chatgpt.html', import.meta.url), 'utf8')
  assert.ok(!/<script[^>]+src=|<link[^>]+stylesheet/i.test(widget))
  assert.ok(widget.includes('FEASIBILITY_ASSISTANTS=["ChatGPT"]'))

  const pg = new PGlite(); t.after(() => pg.close())
  await pg.exec(await readFile(new URL('../app/server/schema.sql', import.meta.url), 'utf8'))
  const profile = {email: 'sam@example.com', firstName: 'Sam', lastName: 'Example', organization: ''}, supportMessages = []
  const account = {read: async () => profile, save: async (u, x) => Object.assign(profile, x), support: async (u, message) => { supportMessages.push(message) }}
  const store = feasibility(hostDb(pg), {account})
  const user = {id: 'u:chatgpt-panel', email: 'sam@example.com', firstName: 'Sam', lastName: 'Example'}
  const sources = []
  const serve = feasibilityHttp({audience: chatgptResource, authorize: async () => user, run: (u, r, source) => { sources.push(source); return store(u, r, source) }, readWidget: async () => widget})
  const session = 'conversation-' + randomUUID()
  async function mcp(method, params) {
    const res = await serve(new Request(chatgptResource, {method: 'POST', headers: {authorization: 'Bearer x', 'content-type': 'application/json', accept: 'application/json, text/event-stream'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params})}))
    const raw = await res.text(), json = JSON.parse(raw.startsWith('{') ? raw : raw.split('\n').find(l => l.startsWith('data: ')).slice(6))
    assert.ifError(json.error); return json.result
  }
  // ChatGPT names the conversation in every call (openai/session), which ties workspace_context and panels to it.
  const chatgpt = (name, args) => mcp('tools/call', {name, arguments: args, _meta: {'openai/session': session}})

  // The panel's address names its content, so ChatGPT fetches a changed panel instead of the template it kept.
  const uri = 'ui://trialagents-feasibility/chatgpt-workspace-' + createHash('sha256').update(widget).digest('hex').slice(0, 12) + '.html'
  const open = (await mcp('tools/list', {})).tools.find(x => x.name === 'open_feasibility')
  assert.equal(open._meta.ui.resourceUri, uri); assert.equal(open._meta['openai/outputTemplate'], uri)
  const [listed] = (await mcp('resources/list', {})).resources
  assert.equal(listed.uri, uri); assert.equal(listed.mimeType, 'text/html;profile=mcp-app')
  const {contents: [resource]} = await mcp('resources/read', {uri})
  assert.equal(resource.text, widget)
  assert.equal(resource._meta['openai/widgetDomain'], 'https://feasibility.trialagents.com')
  assert.deepEqual(resource._meta['openai/ui'], {preferredDisplayMode: 'fullscreen', availableDisplayModes: ['fullscreen']})
  for (const old of ['chatgpt-workspace.html', 'chatgpt-workspace-0123456789ab.html']) assert.equal((await mcp('resources/read', {uri: 'ui://trialagents-feasibility/' + old})).contents[0].text, widget)

  const first = await chatgpt('open_feasibility', {})
  const {workspace, workspace_context, projects} = first.structuredContent.result
  const ex = projects[0].id
  const opened = await chatgpt('open_feasibility', {project: ex, screen: 'sites'})
  const instance = opened.structuredContent.result.panel_instance
  const sites = Object.fromEntries((await chatgpt('read_feasibility_project', {workspace, workspace_context, project: ex})).structuredContent.result.sites.map(v => [v.name, v.id]))

  const host = await build({stdin: {resolveDir: process.cwd(), contents: `
    import {AppBridge, PostMessageTransport} from '@modelcontextprotocol/ext-apps/app-bridge';
    const iframe = document.querySelector('iframe'), modes = ['fullscreen', 'inline'];
    const bridge = new AppBridge(null, {name: 'chatgpt-test', version: '1'}, {serverTools: {}, openLinks: {}, downloadFile: {}, message: {text: {}}}, {hostContext: {displayMode: 'inline', availableDisplayModes: modes, containerDimensions: {maxHeight: 640}}});
    bridge.onrequestdisplaymode = async ({mode}) => { await window.modeRequested(mode); bridge.setHostContext({displayMode: mode, availableDisplayModes: modes}); return {mode} };
    bridge.oncalltool = p => window.dispatch(p);
    bridge.onopenlink = p => window.opened(p.url).then(() => ({}));
    bridge.onmessage = p => window.sent(p).then(() => ({}));
    bridge.ondownloadfile = p => window.saved(p).then(() => ({}));
    window.sendResult = r => bridge.sendToolResult(r);
    bridge.oninitialized = () => bridge.sendToolResult(${JSON.stringify({content: opened.content, structuredContent: opened.structuredContent, _meta: opened._meta})});
    bridge.connect(new PostMessageTransport(iframe.contentWindow, iframe.contentWindow)).then(() => iframe.src = '/widget');`}, bundle: true, write: false, format: 'iife'})
  const browser = await chromium.launch(); t.after(() => browser.close())
  const page = await browser.newPage({viewport: {width: 760, height: 900}, deviceScaleFactor: process.env.SHOTS ? 2 : 1})
  const links = [], messages = [], calls = [], errors = [], modes = [], files = [], dialogs = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('dialog', d => { dialogs.push(d.type()); void d.dismiss() })
  await page.exposeFunction('sent', p => { messages.push(p) })
  await page.exposeFunction('opened', u => { links.push(u) })
  await page.exposeFunction('saved', p => { files.push(p) })
  await page.exposeFunction('modeRequested', m => { modes.push(m) })
  await page.exposeFunction('dispatch', async p => { calls.push(p.arguments?.request?.op ?? p.name); return chatgpt(p.name, p.arguments) })
  // A window.openai that records any use: the view must not depend on it.
  await page.addInitScript(() => { if (location.pathname !== '/widget') return; window.openaiUses = []; window.openai = new Proxy({}, {get: (o, k) => { if (typeof k === 'string') window.openaiUses.push(k); return undefined }}) })
  // ChatGPT's sandbox: nothing loads from outside the document.
  const csp = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src data:; connect-src 'none'; frame-src blob: data:"
  await page.route('https://host.example/**', route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/widget') return route.fulfill({contentType: 'text/html', headers: {'Content-Security-Policy': csp}, body: resource.text})
    if (path === '/host.js') return route.fulfill({contentType: 'application/javascript', body: host.outputFiles[0].text})
    return route.fulfill({contentType: 'text/html', body: '<style>*{margin:0}iframe{width:100vw;height:100vh;border:none}</style><iframe sandbox="allow-scripts allow-same-origin allow-forms allow-downloads"></iframe><script src="/host.js"></script>'})
  })
  await page.goto('https://host.example/')
  const frame = page.frameLocator('iframe'), inFrame = () => page.frames().find(f => f.url().endsWith('/widget'))
  await frame.locator('h1', {hasText: 'Sites'}).waitFor({timeout: 10000}).catch(e => { throw new Error(JSON.stringify({errors, calls}), {cause: e}) })
  assert.ok(calls.every(c => ['bootstrap', 'project.read', 'screen.save', 'activity.latest', 'team.list', 'account.read'].includes(c)), calls.join())
  assert.ok(await frame.getByText('Ospedale San Lorenzo').first().isVisible())
  // Full screen, asked once after the first render.
  await until(() => modes.length)
  assert.deepEqual(modes, ['fullscreen'])

  const shot = async name => { if (!process.env.SHOTS) return; await wait(600); await page.screenshot({path: process.env.SHOTS + '/' + name + '.png'}) }
  const go = hash => inFrame().evaluate(h => window.feasibility.navigate({hash: h}), hash)
  const visibleText = () => inFrame().evaluate(() => document.body.innerText + ' ' + (document.querySelector('#pipeline-header')?.shadowRoot?.textContent ?? ''))
  const screensChecked = []
  async function checkScreen(name) {
    await wait(250)
    for (const width of [420, 760]) {
      await page.setViewportSize({width, height: 900})
      await wait(150)
      assert.deepEqual(await layoutProblems(inFrame()), [], name + ' at ' + width + 'px')
      await shot('chatgpt-' + name + '-' + width)
    }
    assert.doesNotMatch(await visibleText(), /Claude/, name)
    screensChecked.push(name)
  }
  await checkScreen('sites')
  for (const [name, hash] of [['overview', ex + '/overview'], ['scope', ex + '/scope'], ['questionnaires', ex + '/questionnaires'], ['responses', ex + '/responses/' + sites['CHU Val-de-Saône']],
    ['assessment', ex + '/assessment'], ['views', ex + '/assessment/views'], ['settings-app', 'settings/App'], ['settings-billing', 'settings/Billing'], ['settings-team', 'settings/Team'], ['settings-logs', 'settings/Logs']]) {
    await go(hash); await checkScreen(name)
  }
  await page.setViewportSize({width: 760, height: 900})

  // Personal and Support open in the panel itself.
  await go('settings/Personal')
  await frame.locator('[data-save-account] [name=organization]').fill('Example Bio')
  await checkScreen('settings-personal')
  await frame.locator('[data-save-account] button[type=submit]').click()
  await frame.locator('#notice', {hasText: 'Details saved'}).waitFor()
  assert.equal(profile.organization, 'Example Bio')
  await go('settings/Support')
  await frame.locator('[data-support] textarea').fill('How do I add a second workspace?')
  await frame.locator('[data-support] button[type=submit]').click()
  await frame.getByText('Message received.').waitFor()
  assert.deepEqual(supportMessages, ['How do I add a second workspace?'])

  // Billing states the plan; no plans, prices, badges or plan buttons inside ChatGPT, and no checkout: the billing link
  // opens Settings › Billing on the website.
  await go('settings/Billing')
  const billing = await visibleText()
  assert.match(billing, /This workspace is on \w+\./)
  assert.doesNotMatch(billing, /€|Most popular|Choose|Upgrade|See plans|Compare plans|per month/)
  assert.equal(await frame.locator('.pkg, [data-plan], [data-settings-go="Billing"]').count(), 0)
  await frame.locator('[data-billing-portal]').click()
  await until(() => links.length)
  assert.equal(links.pop(), 'https://feasibility.trialagents.com/?workspace=' + workspace + '#settings/Billing')
  await go('settings/Team')
  assert.doesNotMatch(await visibleText(), /See plans|€/)
  assert.ok(!calls.includes('billing.checkout') && !calls.includes('billing.portal'))

  // The Billing and Team tabs (plans, members, invitations) open the website's page in a new tab; the panel stays where it was.
  await go('settings/App')
  for (const tab of ['Billing', 'Team']) {
    const before = links.length
    await frame.locator('[data-settings-section="' + tab + '"]').click()
    await until(() => links.length > before)
    assert.equal(links.pop(), 'https://feasibility.trialagents.com/?workspace=' + workspace + '#settings/' + tab)
    assert.equal(await frame.locator('[data-settings-section="App"][aria-pressed="true"]').count(), 1)
  }

  // Header: Open app only, at the same screen.
  await go(ex + '/sites')
  const header = frame.locator('#pipeline-header .assistant-link')
  assert.deepEqual(await header.allInnerTexts(), ['Open app'])
  await header.click()
  await until(() => links.length)
  assert.equal(links.pop(), 'https://feasibility.trialagents.com/?workspace=' + workspace + '#' + ex + '/sites')

  // Ask ChatGPT sends the prepared request into the chat with where the user is.
  await go(ex + '/assessment/views')
  const ask = frame.locator('[data-handoff="ChatGPT"]').first()
  assert.equal(await ask.innerText(), 'Ask ChatGPT')
  assert.equal(await frame.locator('[data-handoff="Claude"]').count(), 0)
  await ask.click()
  await until(() => messages.length)
  const said = messages[0].content[0].text
  assert.ok(said.startsWith('Create a custom view for “' + EX + '”'), said)
  assert.ok(said.includes('panel_instance ' + instance) && said.includes('workspace ' + workspace), said)

  // The screen reaches ChatGPT, with the site open.
  await go(ex + '/sites')
  await frame.locator('.site-link', {hasText: 'Amstel Longcentrum'}).first().click()
  const screenNow = async (panel_instance = instance) => (await chatgpt('read_feasibility_screen', {workspace, workspace_context, panel_instance})).structuredContent?.result
  const sc = await until(async () => { const s = await screenNow(); return s?.open_site && s })
  assert.equal(sc.screen, 'sites'); assert.equal(sc.project.name, EX)
  await checkScreen('site-panel')
  await inFrame().evaluate(() => document.getElementById('drawer').close())

  // A change made in the chat appears without reloading.
  await chatgpt('add_feasibility_site', {workspace, workspace_context, project: ex, request_id: randomUUID(), details: {name: 'Charité Lung Centre', country: 'DE', sources: ['You']}})
  assert.equal(await frame.getByText('Charité Lung Centre').count(), 0)
  await frame.getByText('Charité Lung Centre').first().waitFor({timeout: 12000})

  // open_feasibility with email opens the send drawer with the draft; the user's edit reaches ChatGPT.
  const prepared = await chatgpt('open_feasibility', {workspace, project: ex, email: {action: 'remind', site: sites['Amstel Longcentrum'], message: 'Dear Sanne, a short reminder.'}})
  assert.ok(!prepared.isError, prepared.content[0].text)
  assert.match(prepared.structuredContent.result.next_hint, /read_feasibility_screen/)
  await page.evaluate(r => window.sendResult(r), {content: prepared.content, structuredContent: prepared.structuredContent, _meta: prepared._meta})
  const body = frame.locator('#msg-body')
  await body.waitFor({timeout: 8000})
  assert.equal(await body.inputValue(), 'Dear Sanne, a short reminder.')
  await body.fill('Dear Sanne, edited by me.')
  await checkScreen('draft')
  const latestPanel = prepared.structuredContent.result.panel_instance
  const edited = await until(async () => { const s = await screenNow(latestPanel); return s?.text?.['msg-body'] === 'Dear Sanne, edited by me.' && s })
  assert.match(edited.drawer.title, /Send reminder/)
  await frame.locator('[data-send-message]').click()
  await frame.getByText('The example project never emails').first().waitFor()
  await inFrame().evaluate(() => document.getElementById('drawer').close())

  // Confirmations stay in the panel (the sandbox may block confirm()): the askFirst dialog.
  await go(ex + '/overview')
  await frame.locator('.title-actions [data-delete-example]').click()
  const dialog = frame.locator('#confirm-dialog')
  await dialog.waitFor()
  assert.match(await dialog.innerText(), /Delete the example project\?/)
  await dialog.locator('button[value="no"]').click()
  await dialog.waitFor({state: 'hidden'})
  assert.ok(await frame.locator('h1').first().isVisible())

  // Files are saved through the host.
  await inFrame().evaluate(() => window.feasibilityHost.download({name: 'brief.txt', content: 'data:text/plain;base64,aGVsbG8='}))
  assert.deepEqual(files.map(f => f.contents[0].resource), [{uri: 'file:///brief.txt', mimeType: 'text/plain', blob: 'aGVsbG8='}])

  assert.deepEqual(errors, []); assert.deepEqual(dialogs, [])
  assert.deepEqual(await inFrame().evaluate(() => window.openaiUses), [])
  assert.deepEqual(modes, ['fullscreen'], 'full screen is asked once only')
  assert.ok(sources.includes('ChatGPT workspace') && sources.includes('ChatGPT') && !sources.some(s => /Claude/.test(s)))
  assert.equal((await pg.query('SELECT count(*)::int AS n FROM feasibility.mail')).rows[0].n, 0)
  assert.ok(screensChecked.length >= 14)
})
