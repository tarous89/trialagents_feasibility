// The Feasibility panel inside an assistant (claude.js, chatgpt.js): the whole web app is bundled into the MCP App view
// (scripts/build.mjs → dist/feasibility-<host>.html), so nothing is framed. Its data travels through the app-only
// feasibility_workspace_request tool on the same MCP connection, as the signed-in person. Both hosts run the MCP Apps
// bridge (App from @modelcontextprotocol/ext-apps); docs/ASSISTANTS.md lists what differs, passed in as options.
// The view: opens where each tool result points (screen, selection, a send drawer with the assistant's draft); Open app
// opens feasibility.trialagents.com at the same screen; Ask <assistant> sends the prepared request into the chat; the screen
// is saved for the assistant to read (read_feasibility what: screen); changes made in the chat appear without a reload.
import {App} from '@modelcontextprotocol/ext-apps'

// assistant: the host's name, the only assistant the panel names. displayModes: what the view declares.
// fullscreenOnce: ask the host for full screen once, after the first render (ChatGPT; Claude refuses it without a click
// and opens the side panel from the resource's preferredDisplayMode). billingOnWebsite: plan changes open the website.
// download: save a file through the host instead of the browser.
export function startPanel({assistant, displayModes = ['inline', 'fullscreen'], fullscreenOnce = false, billingOnWebsite = false, download = false}) {
  const app = new App({name: 'TrialAgents Feasibility', version: '0.1.0'}, {tools: {}, availableDisplayModes: displayModes}, {autoResize: false})
  let instance = null, latest = null, watched = null, saved = '', expanded = false
  let resolveStart
  const start = new Promise(r => { resolveStart = r })
  // A view opened without a tool result (a reloaded conversation) shows the person's own workspace.
  setTimeout(() => resolveStart(null), 6000)

  const textOf = reply => reply.content?.find(c => c.type === 'text')?.text
  window.feasibilityTransport = async body => {
    const reply = await app.callServerTool({name: 'feasibility_workspace_request', arguments: {request: body}})
    if (reply.isError) throw Object.assign(new Error(textOf(reply) || 'Feasibility request failed'), {status: reply.structuredContent?.status})
    // The panel's own write already shows: its newest log entry becomes the baseline (a write that logs nothing, such
    // as account details, leaves it as it is).
    if (body.requestId && body.op !== 'activity.latest' && watched === body.workspace) await baseline(body.workspace)
    return reply.structuredContent?.result
  }

  async function baseline(workspace) {
    try {
      const reply = await app.callServerTool({name: 'feasibility_workspace_request', arguments: {request: {op: 'activity.latest', workspace}}})
      if (!reply.isError && watched === workspace) latest = reply.structuredContent?.result?.latest ?? latest
    } catch {}
  }

  window.feasibilityHost = {
    assistant,
    start,
    billingOnWebsite,
    async openLink(url) {
      if (!/^(https:|mailto:)/.test(String(url))) throw new Error('The link could not be opened.')
      const r = await app.openLink({url})
      if (r?.isError) throw new Error('The link could not be opened.')
    },
    // The prepared request, with where the user is, so the assistant can start at once (and read the screen if it needs more).
    async ask(prompt) {
      const sc = window.feasibility?.screen?.() || {}
      const where = [sc.project && 'project “' + sc.project.name + '” (' + sc.project.id + ')', sc.screen && 'screen ' + sc.screen, sc.workspace && 'workspace ' + sc.workspace, instance && 'panel_instance ' + instance].filter(Boolean).join(', ')
      const r = await app.sendMessage({role: 'user', content: [{type: 'text', text: prompt + (where ? '\n\n[Feasibility panel: ' + where + ']' : '')}]})
      if (r?.isError) throw new Error('Message declined')
    },
    ...(download ? {async download(f) {
      // Hosts that do not offer downloads: the browser's own, as on the web.
      if (!app.getHostCapabilities()?.downloadFile) { const a = document.createElement('a'); a.href = f.content; a.download = f.name; document.body.append(a); a.click(); a.remove(); return }
      const [, mimeType = 'application/octet-stream', blob = ''] = /^data:([^;,]+)?;base64,(.*)$/.exec(f.content || '') || []
      const r = await app.downloadFile({contents: [{type: 'resource', resource: {uri: 'file:///' + encodeURIComponent(f.name || 'file'), mimeType, blob}}]})
      if (r?.isError) throw new Error('The file could not be saved.')
    }} : {}),
  }

  app.ontoolresult = result => {
    const t = result._meta?.feasibility
    if (!t?.workspace) {
      // A tool that does not show the panel (an edit, an email): reload the records.
      if (result.structuredContent?.result?.workspace && window.feasibility?.D) void window.feasibility.refresh().catch(() => {})
      return
    }
    instance = t.panel_instance || instance
    // The baseline for chat changes: the workspace's newest log entry as the panel loads it.
    if (latest === null) void window.feasibilityTransport({op: 'activity.latest', workspace: t.workspace}).then(r => { if (latest === null) { latest = r.latest; watched = t.workspace } }).catch(() => {})
    const target = {workspace: t.workspace, hash: t.hash, drawer: t.drawer, refresh: true}
    if (window.feasibility?.D) void window.feasibility.navigate(target).then(report).catch(() => {})
    else { resolveStart(target); expand() }
  }

  // Full screen once, after the panel first shows (hosts that allow the view to ask).
  function expand() {
    if (!fullscreenOnce || expanded) return
    expanded = true
    const ask = () => {
      if (!window.feasibility?.D) return void setTimeout(ask, 300)
      if (app.getHostContext()?.displayMode !== 'fullscreen') void app.requestDisplayMode({mode: 'fullscreen'}).catch(() => {})
    }
    ask()
  }

  // The screen, saved (debounced) whenever the page or a drawer changes, for read_feasibility (what: screen).
  let pending
  function report() {
    clearTimeout(pending)
    pending = setTimeout(async () => {
      const o = window.feasibility
      if (!instance || !o?.D) return
      const state = o.screen(), json = JSON.stringify(state)
      if (json === saved) return
      saved = json
      try { await app.callServerTool({name: 'feasibility_workspace_request', arguments: {request: {op: 'screen.save', workspace: o.D.workspace, input: {instance, state}}}}) } catch { saved = '' }
    }, 700)
  }
  new MutationObserver(report).observe(document.getElementById('app'), {childList: true, subtree: true})
  new MutationObserver(report).observe(document.getElementById('drawer'), {childList: true, attributes: true, attributeFilter: ['open']})
  document.addEventListener('input', report, true)
  document.getElementById('drawer').addEventListener('close', report)

  // Changes made in the chat: refresh when the workspace's newest log entry moves, unless the user is mid-edit.
  const busy = () => {
    const o = window.feasibility, a = document.activeElement
    return document.getElementById('drawer').open || document.getElementById('confirm-dialog')?.open || o.S.draft || o.S.building || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))
  }
  setInterval(async () => {
    const o = window.feasibility
    if (document.hidden || !o?.D) return
    try {
      const {latest: now} = await window.feasibilityTransport({op: 'activity.latest', workspace: o.D.workspace})
      if (latest === null || now === latest || o.D.workspace !== watched) { latest = now; watched = o.D.workspace; return }
      // A change made elsewhere (the chat, a teammate, a site): reloaded once the user is not editing.
      if (!busy()) { await o.refresh(); latest = now }
    } catch {}
  }, 5000)

  function resize(ctx) {
    const d = ctx?.containerDimensions
    if (d?.height || ctx?.displayMode === 'fullscreen') return
    void app.sendSizeChanged({height: Math.min(d?.maxHeight || 760, 760)}).catch(() => {})
  }
  app.onhostcontextchanged = resize
  app.onteardown = async () => ({})
  app.connect().then(() => resize(app.getHostContext())).catch(() => resolveStart(null))
  return app
}
