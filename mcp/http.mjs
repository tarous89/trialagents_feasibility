// Streamable HTTP MCP endpoint, as in CTIS, Pipeline and Outsource: one handler per assistant audience, the same store.
// Served by the Intel web service at /feasibility/claude and /feasibility/chatgpt, forwarded from mcp.trialagents.com.
// The audience decides the host (assistantFor): its tools (Claude's four; ChatGPT's one per operation), instructions,
// panel address and metadata, and the source recorded for every change ("Claude"/"ChatGPT", "… workspace" for the panel).
// Copied from TrialAgents Outsource.
import {createHash, createHmac, randomUUID} from 'node:crypto'
import {Server, createMcpHandler} from '@modelcontextprotocol/server'
import {toolListFor, templateUriFor, invoke, invokeWorkspaceRequest, describe, instructionsFor, origin, panelUri, isPanelUri, workspaceRequestTool} from './tools.mjs'

export const claudeResource = 'https://mcp.trialagents.com/feasibility/claude'
export const chatgptResource = 'https://mcp.trialagents.com/feasibility/chatgpt'
const mime = 'text/html;profile=mcp-app'
// Claude shows the bundled workspace and frames nothing, so it declares no connect or frame origins. Its domain is
// Claude's own sandbox host for this server URL, <first 32 hex of sha256(server URL)>.claudemcpcontent.com, as CTIS
// and Pipeline send; with any other value Claude does not display the view.
export const claudeDomain = audience => createHash('sha256').update(audience).digest('hex').slice(0, 32) + '.claudemcpcontent.com'
export const assistantFor = audience => new URL(audience).pathname === '/feasibility/chatgpt' ? 'ChatGPT' : 'Claude'
export const metadataPath = audience => '/.well-known/oauth-protected-resource' + new URL(audience).pathname
// preferredDisplayMode (a Claude extension to _meta.ui, read from the resources/read item): Claude moves the view to the
// side panel by itself once the tool call returns. A request from the view without a click is refused.
const claudeMeta = audience => ({ui: {domain: claudeDomain(audience), csp: {connectDomains: [], resourceDomains: []}, preferredDisplayMode: 'fullscreen'}})
// ChatGPT shows the same bundled workspace, which makes no requests either. As in CTIS: the app origin is its domain, it
// opens full screen, and links open without a warning only to the app and the account pages. No Stripe: plan changes
// open Settings › Billing on the website.
export const chatgptMeta = {ui: {domain: origin, csp: {connectDomains: [], resourceDomains: []}}, 'openai/widgetDomain': origin,
  'openai/widgetCSP': {connect_domains: [], resource_domains: [], redirect_domains: [origin, 'https://intel.trialagents.com']},
  'openai/ui': {preferredDisplayMode: 'fullscreen', availableDisplayModes: ['fullscreen']}}

export function protectedResource(issuer = 'https://intel.trialagents.com/oauth/intel', audience = claudeResource) {
  return Response.json({
    resource: audience, authorization_servers: [issuer], scopes_supported: ['mcp:tools'], bearer_methods_supported: ['header'],
    resource_documentation: origin + '/connectors', resource_policy_uri: origin + '/privacy', resource_tos_uri: origin + '/terms',
  }, {headers: {'Cache-Control': 'no-store'}})
}

// authorize(token, audience) -> user {id, email, firstName, lastName} or null
// run(user, request, source) -> the store's execute; readWidget() -> this host's bundled panel (dist/feasibility-claude.html
// or dist/feasibility-chatgpt.html). contextKey: a server secret for workspace_context and panel instances.
// fetcher: downloads ChatGPT attachments (openai/fileParams); tests pass their own.
export function feasibilityHttp({authorize, run, readWidget, audience = claudeResource, version = '0.1.0', contextKey = 'trialagents-feasibility-workspace', fetcher = fetch}) {
  const assistant = assistantFor(audience), instructions = instructionsFor(assistant)
  const meta = assistant === 'ChatGPT' ? chatgptMeta : claudeMeta(audience), template = templateUriFor(assistant)
  // The panel's address comes from its content, read once per process (it changes only with a deploy).
  let panel = null
  const current = () => panel ??= Promise.resolve(readWidget ? readWidget() : '').then(html => ({html, uri: panelUri(createHash('sha256').update(html).digest('hex').slice(0, 12), assistant)}), e => { panel = null; throw e })
  const swap = (m, uri) => ({...m, ui: {...m.ui, resourceUri: uri}, ...(m['openai/outputTemplate'] ? {'openai/outputTemplate': uri} : {})})
  const tools = async () => { const {uri} = await current(); return toolListFor(assistant).map(t => t._meta?.ui?.resourceUri === template ? {...t, _meta: swap(t._meta, uri)} : t) }
  return async request => {
    if (new URL(request.url).pathname !== new URL(audience).pathname) return new Response(null, {status: 404})
    const token = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
    let user
    try { if (token) user = await authorize(token, audience) } catch { return Response.json({error: 'Authorization temporarily unavailable'}, {status: 503}) }
    if (!user) return Response.json({error: 'Connect TrialAgents Feasibility'}, {status: 401, headers: {
      'WWW-Authenticate': 'Bearer resource_metadata="' + new URL(metadataPath(audience), audience).href + '", scope="mcp:tools"', 'Cache-Control': 'no-store'}})
    const handler = createMcpHandler(() => {
      const server = new Server({name: 'TrialAgents Feasibility', version}, {capabilities: {tools: {}, resources: {}}, instructions})
      server.setRequestHandler('tools/list', async () => ({tools: await tools()}))
      server.setRequestHandler('tools/call', async ({params}) => {
        if (params.name === workspaceRequestTool) return invokeWorkspaceRequest(params.arguments, r => run(user, r, assistant + ' workspace'), {assistant})
        // As in CTIS: workspace_context ties later calls to a workspace shown in this conversation. It is made from the
        // person and the host's conversation, never from the access token, which is refreshed mid-conversation.
        const session = params._meta?.['openai/session']
        const context = createHmac('sha256', contextKey).update(JSON.stringify(['feasibility-presentation-v1', user.id, typeof session === 'string' ? session : null])).digest('base64url').slice(0, 24)
        // A panel instance names one shown panel; the signature ties it to this conversation, so a model cannot read
        // another conversation's screen (the store already limits it to the person).
        const sign = (w, id) => createHmac('sha256', contextKey).update(JSON.stringify(['feasibility-panel-v1', context, w, id])).digest('base64url').slice(0, 22)
        const panelOk = (w, instance) => { const [id, signature] = String(instance ?? '').split('.'); return Boolean(id) && signature === sign(w, id) }
        const reply = await invoke(params.name, params.arguments, r => run(user, r, assistant), {context, assistant, panelOk, fetcher})
        const shown = reply._meta?.feasibility
        if (shown?.workspace) {
          const id = randomUUID(), instance = id + '.' + sign(shown.workspace, id)
          shown.panel_instance = instance; reply.structuredContent.result.panel_instance = instance; describe(reply)
        }
        return reply
      })
      server.setRequestHandler('resources/list', async () => ({resources: [{uri: (await current()).uri, name: 'TrialAgents Feasibility workspace', mimeType: mime, _meta: meta}]}))
      server.setRequestHandler('resources/read', async ({params}) => {
        if (!isPanelUri(params.uri, assistant) || !readWidget) throw new Error('Unknown TrialAgents Feasibility resource')
        return {contents: [{uri: params.uri, mimeType: mime, text: (await current()).html, _meta: meta}]}
      })
      return server
    }, {legacy: 'stateless', maxRequestBodySize: 32_000_000}) // panel uploads: up to 24 MB of files per call, as on the web
    const response = await handler.fetch(request)
    response.headers.set('Cache-Control', 'private, no-store')
    return response
  }
}
export {origin}
