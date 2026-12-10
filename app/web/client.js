// TrialAgents Feasibility web client: the transport to /api/feasibility and an adapter that turns the server's records
// into the shape the interface renders (the prototype's model, prototype/src/data.js), so the reviewed screens stay as
// they are. Everything shown on Overview, Sites and Assessment is computed from these records by app.js; nothing here
// invents data. Copied from TrialAgents Outsource's client.
(() => {
const API = '/api/feasibility'
const iso = d => d ? new Date(d).toISOString().slice(0, 10) : ''
const size = n => n == null ? '' : typeof n === 'string' ? n : n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB'
const chip = f => f ? {...f, id: f.id, name: f.name, size: size(f.size)} : f
const uuid = () => crypto.randomUUID()
const PLAN = {free: 'Free', premium: 'Premium'}
const ROLE = {owner: 'Owner', editor: 'Editor', reader: 'Read only'}
// The plan, as the Billing page offers it (decision D2): one paid plan that includes the team.
const PLANS = [
  {id: 'free', name: 'Free', price: '€0', note: 'Plan feasibility and draft questionnaires', features: ['Projects, scope and site lists', 'Draft questionnaires and preview them as a site', 'The assistants, to draft, find sites and build views']},
  {id: 'premium', name: 'Premium', price: '€249', note: 'Send questionnaires and CDAs, with your team', features: ['Everything in Free', 'Send questionnaires, CDAs, reminders and follow-ups', 'Site questions, responses and files', 'Assessment, indicators and custom views', 'Unlimited editors and read-only members', 'Team audit log']},
]
const ST = () => window.FEASIBILITY_STAGES

// A record an assistant made shows the assistant (its source); the app, a panel ("<assistant> workspace") and the system show the person.
const assistantSource = src => Boolean(src) && !['web', 'system', 'site', 'email'].includes(src) && !/ workspace$/.test(src)
class ApiError extends Error { constructor(status, message) { super(message); this.status = status } }
async function post(path, body) {
  // Inside an assistant's panel, requests run through the panel's own tool on the MCP connection (app/web/claude.js, chatgpt.js).
  const T = window.feasibilityTransport
  if (T) { try { return await T(body) } catch (e) { throw new ApiError(e.status ?? 0, e.message || 'Something went wrong. Try again.') } }
  let res
  try { res = await fetch(path, {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}) }
  catch { throw new ApiError(0, 'You appear to be offline. Try again.') }
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) { signIn(); throw new ApiError(401, 'Sign in to continue') }
  if (!res.ok) throw new ApiError(res.status, data.error || 'Something went wrong. Try again.')
  return data
}
// Sponsors usually have an account and log in; site contacts usually arrive without one and sign up. Inside a panel
// nothing redirects.
function signIn() {
  if (window.feasibilityTransport) return
  const back = location.pathname + location.search
  location.assign('/auth?mode=' + (back.startsWith('/r/') ? 'signup' : 'login') + '&feasibility=1' + (back !== '/' ? '&return=' + encodeURIComponent(back) : ''))
}

// Server snapshot (project.read in app/server/store.mjs) → the interface's project (the prototype's model).
function toProject(s) {
  const P = s.project
  const msgs = sid => s.messages.filter(m => m.site_id === sid)
  const qa = m => ({id: m.id, q: m.body, by: m.by_name, date: iso(m.at), files: m.files.map(chip), a: m.answer || undefined, aBy: m.answer_name, aDate: iso(m.answer_at), aFiles: m.answer_files.map(chip)})
  const files = f => Object.fromEntries(Object.entries(f || {}).map(([k, l]) => [k, l.map(chip)]))
  const responses = s.responses.map(r => ({id: r.site_id, siteId: r.site_id, questionnaireId: r.questionnaire_id, started: iso(r.started_at), submitted: iso(r.submitted_at), by: r.submitted_by_name || '', late: Boolean(r.late),
    answers: r.submitted_at ? r.answers : {}, draft: r.submitted_at ? undefined : r.answers, comments: r.submitted_at ? r.comments : {}, files: r.submitted_at ? files(r.files) : {},
    siteQuestions: msgs(r.site_id).filter(m => m.kind === 'question').map(qa), followups: msgs(r.site_id).filter(m => m.kind === 'followup').map(qa)}))
  // A site that asked a question before saving any answer is shown as in progress.
  for (const rc of s.recipients) if (!responses.some(r => r.siteId === rc.site_id) && msgs(rc.site_id).length)
    responses.push({id: rc.site_id, siteId: rc.site_id, questionnaireId: rc.questionnaire_id, started: iso(msgs(rc.site_id)[0].at), submitted: '', by: '', answers: {}, draft: {}, comments: {}, files: {},
      siteQuestions: msgs(rc.site_id).filter(m => m.kind === 'question').map(qa), followups: msgs(rc.site_id).filter(m => m.kind === 'followup').map(qa)})
  const assessments = {}, verdicts = {}
  for (const x of s.ratings) {
    const v = [x.rating, x.comment, x.draft_by || x.by_name, iso(x.at), x.draft_by || '']
    if (x.criterion === 'overall') verdicts[x.site_id] = v; else (assessments[x.site_id] ??= {})[x.criterion] = v
  }
  const cda = c => ({downloaded: iso(c.downloaded), reminded: iso(c.reminded), returned: c.returned ? {date: iso(c.returned.at), by: c.returned.by, side: c.returned.side, file: chip(c.returned.file)} : undefined,
    final: c.final ? {date: iso(c.final.at), by: c.final.by, note: c.final.note || ''} : undefined, carried: c.carried ? {project: c.carried.project, date: iso(c.carried.at)} : undefined})
  const sites = s.sites.map((v, i) => ({id: v.id, rank: v.rank ?? i + 1, name: v.name, dept: v.department || '', loc: [v.city, v.country].filter(Boolean).join(', '), city: v.city || '', country: v.country || '', pi: v.pi || '',
    segment: v.stage, current: v.current_stage, contacts: v.contacts.map(c => ({...c, addedBy: (s.recipients.find(r => r.site_id === v.id)?.colleagues || []).find(x => x.email === c.email)?.by})), fit: v.fit || {},
    qualDone: v.qualified ? {by: v.qualified.by, date: iso(v.qualified.date)} : undefined, stageNote: v.stage_note ? {text: v.stage_note.text, by: v.stage_note.by, date: iso(v.stage_note.at)} : undefined,
    comments: v.comments.map(c => ({...c, date: iso(c.date)})), log: v.log.map(l => ({...l, date: String(l.date).slice(0, 10)})),
    files: v.files.map(f => ({...chip(f), by: f.by, date: f.date})), checklist: v.checklist.map(c => [c.text, c.done, c.date || '', c.id]),
    suggested: v.suggested ? {by: v.suggested.by, date: v.suggested.date || iso(v.created), sources: v.suggested.sources || []} : undefined,
    sources: v.sources || [], notice: v.notice || {}, colleagues: (s.recipients.find(r => r.site_id === v.id)?.colleagues || []).map(c => ({name: c.name, by: c.by, date: iso(c.at)})),
    cdaCarried: v.carried ? {project: v.carried.project, date: iso(v.carried.at), by: v.carried.by, file: chip(v.carried.file)} : undefined,
    raw: {name: v.name, department: v.department, city: v.city, country: v.country, pi: v.pi, contacts: v.contacts, sources: v.sources || [], fit: v.fit || {}, rank: v.rank ?? null}}))
  const questionnaires = s.questionnaires.map(q => ({id: q.id, title: q.title, deadline: q.deadline, created: iso(q.created), sent: iso(q.sent), revision: q.revision, instructions: q.instructions || '',
    attachments: (q.attachments || []).map(chip), cda: q.cda ? {files: q.cda.files.map(chip), hold: q.cda.hold} : null, sections: q.sections,
    closed: q.closed ? {date: iso(q.closed.at), by: q.closed.by, emailed: q.closed.emailed} : undefined,
    extensions: (q.extensions || []).map(x => ({...x, date: iso(x.at)})),
    recipients: s.recipients.filter(r => r.questionnaire_id === q.id).map(r => ({siteId: r.site_id, to: r.contacts, sent: iso(r.resent_at || r.sent_at), opened: iso(r.opened_at), reminded: iso(r.reminded_at), resent: Boolean(r.resent_at),
      deadline: r.deadline || undefined, extended: iso(r.extended_at), cda: cda(r.cda || {}), state: r.state, closedAt: iso(r.closed_at),
      declined: r.declined_at ? [iso(r.declined_at), r.decline_reason] : undefined, deactivated: r.deactivated_at ? [iso(r.deactivated_at), ''] : undefined}))}))
  const sel = s.selection
  const selection = sel && {date: iso(sel.decided_at), approver: sel.approver, rationale: sel.rationale, by: sel.by_name,
    notices: Object.fromEntries(s.sites.filter(v => s.recipients.some(r => r.site_id === v.id) && ST().NOTICE_STAGES.includes(v.current_stage)).map(v => [v.id, [v.current_stage, iso(v.notice?.[v.current_stage]?.at)]]))}
  return {id: P.id, name: P.name, description: P.description || '', owner: P.owner, ownerId: P.ownerId, status: P.status, created: iso(P.created), revision: P.revision, example: Boolean(P.example),
    archived: P.archived ? iso(P.archived) : '', archivedBy: P.archivedBy || '',
    scope: {summary: '', design: {}, period: {kind: 'year'}, milestones: [], eligibility: [], facilities: [], qualifications: [], variables: [], assumptions: '', criteria: [], ...P.scope, notes: (P.notes || []).map(n => ({...n, date: iso(n.date)}))},
    sites, questionnaires, responses, assessments, verdicts, selection: selection || undefined, raw: s,
    views: (s.views || []).map(v => ({id: v.id, title: v.title, summary: v.summary, kind: v.kind, renderer: v.renderer, query: v.query, presentation: v.presentation, state: v.state || {}, version: v.version,
      by: assistantSource(v.source) ? v.source : v.author_name, authorId: v.author_id, date: iso(v.updated_at), created: iso(v.created_at)}))}
}

const C = {
  ApiError, signIn, iso, uuid, size, chip, PLANS, PLAN, state: null,
  // Sponsor app
  // Loads can overlap (a live update while the user's own refresh runs): only the latest one is kept,
  // so an older answer that arrives last never replaces newer data.
  loads: 0, landed: 0,
  async load(workspace) {
    const n = ++C.loads
    const boot = await post(API, {op: 'bootstrap', ...(workspace ? {workspace} : {})})
    const D = {workspace: boot.workspace, workspaces: boot.workspaces, role: boot.role, settings: boot.settings, today: iso(new Date()),
      user: {id: boot.user.id, name: boot.user.name, email: boot.user.email, initials: boot.user.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()},
      sponsor: boot.orgName, prefs: boot.preferences, plan: PLAN[boot.plan], renews: iso(boot.billing?.paidThrough), billing: boot.billing,
      plans: PLANS, team: boot.members.map(m => ({id: m.id, name: m.name, email: m.email, role: ROLE[m.role], key: m.role})), invitations: [], projects: []}
    D.projects = await Promise.all(boot.projects.map(p => C.read(p.id, D.workspace)))
    if (n < C.landed) return C.state
    C.landed = n
    return (C.state = D)
  },
  async read(id, workspace = C.state.workspace) {
    return toProject(await post(API, {op: 'project.read', workspace, input: {project: id}}))
  },
  async reload(id) {
    const D = C.state, i = D.projects.findIndex(p => p.id === id), fresh = await C.read(id)
    if (i < 0) D.projects.unshift(fresh); else D.projects[i] = fresh
    return fresh
  },
  async refreshWorkspace() {
    const boot = await post(API, {op: 'bootstrap', workspace: C.state.workspace})
    Object.assign(C.state, {sponsor: boot.orgName, prefs: boot.preferences, plan: PLAN[boot.plan], settings: boot.settings, renews: iso(boot.billing?.paidThrough), billing: boot.billing,
      team: boot.members.map(m => ({id: m.id, name: m.name, email: m.email, role: ROLE[m.role], key: m.role}))})
  },
  query: (op, input = {}) => post(API, {op, workspace: C.state.workspace, input}),
  // Every write carries a fresh request ID; a retry of the same call reuses it.
  // writing and wrote: the live updates (app.js) skip the notice of this tab's own change, which it already shows.
  writing: 0, wrote: 0,
  async write(op, input = {}, revision) {
    C.writing++
    try { return await post(API, {op, workspace: C.state.workspace, input, requestId: uuid(), ...(revision === undefined ? {} : {revision})}) }
    finally { C.writing--; C.wrote = Date.now() }
  },
  async team() {
    const t = await C.query('team.list')
    C.state.invitations = t.invitations.map(i => ({id: i.id, email: i.email, role: ROLE[i.role], expires: iso(i.expires)}))
    C.state.team = t.members.map(m => ({id: m.user_id, name: m.display_name, email: m.email, role: ROLE[m.role], key: m.role}))
  },
  async signOut() { await fetch('/api/auth/logout', {method: 'POST', credentials: 'same-origin'}).catch(() => {}); signIn() },
  // Accepting a team invitation returns the workspace to open.
  accept: token => post(API, {op: 'team.accept', input: {token}, requestId: uuid()}),
  // Site page
  site: (op, token, input = {}, write = false) => post(API + '/respond', {op, token, input, ...(write ? {requestId: uuid()} : {})}),
  // Files: read for upload as data URLs; download through the API.
  readFiles: list => Promise.all([...list].map(f => new Promise((ok, fail) => { const r = new FileReader(); r.onload = () => ok({name: f.name, bytes: f.size, url: String(r.result).replace(/^data:;base64,/, 'data:application/octet-stream;base64,')}); r.onerror = () => fail(new ApiError(400, 'Could not read ' + f.name)); r.readAsDataURL(f) }))),
  async download(id, token, op = 'file.get') {
    const f = token ? await C.site(op, token, {id}) : await C.query('file.get', {id})
    // A host that saves files itself (chatgpt.js, claude.js) gets the file; elsewhere the browser downloads it.
    if (window.feasibilityHost?.download) return window.feasibilityHost.download(f)
    const a = document.createElement('a'); a.href = f.content; a.download = f.name; document.body.append(a); a.click(); a.remove()
  },
}
window.FEASIBILITY_CLIENT = C
})()
