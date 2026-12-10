// TrialAgents Feasibility store: every sponsor operation, from the web app, ChatGPT or Claude,
// goes through feasibility(db).execute(user, request, source). Copied from TrialAgents Outsource, whose pattern
// follows Pipeline: one transaction per call, membership and role checks first, write requests carry a UUID
// requestId with a receipt for safe retries, edits to a scope or draft questionnaire carry the revision they were
// based on, every change writes an audit row, and email goes to the outbox in the same transaction (mail.mjs
// delivers it). What emails a site is checked in one place (siteEmail below), for the example project and the plan:
// Outsource missed two notice paths there.
import {createHash, createHmac, randomBytes, randomUUID} from 'node:crypto'
import * as R from './rules.mjs'
import {seedExample} from './example.mjs'
import {directorySearch, directoryGuide} from './directory.mjs'
import '../shared/views.js'
import '../shared/templates.js'
const V = globalThis.FEASIBILITY_VIEWS, TEMPLATES = globalThis.FEASIBILITY_TEMPLATES, ST = R.ST
// Stable JSON (sorted keys): jsonb reorders keys, so hashes are taken over this form.
const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(y => [y, x[y]])) : x)
const viewHash = (renderer, query, presentation) => createHash('sha256').update(canon([renderer, query ?? null, presentation])).digest('hex')
// Records an assistant makes carry its name; its panel ("<assistant> workspace") is the person clicking.
export const ASSISTANTS = ['ChatGPT', 'Claude']
const {check, uuid, key, title, text} = R

export const hash = value => createHash('sha256').update(value).digest('hex')
const json = JSON.stringify
export const person = u => [u.firstName, u.lastName].filter(Boolean).join(' ') || u.name || u.email
export const paidPlan = w => !w.suspended && w.plan && w.paid_until && new Date(w.paid_until) > new Date() ? w.plan : 'free'
const one = async (q, s, p) => (await q(s, p))[0]
export const day = d => d ? new Date(typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) ? d + 'T00:00:00Z' : d).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'}) : ''
const first = name => String(name || '').trim().split(/\s+/)[0] || ''
export const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's')
const ts = v => v ? new Date(v).toISOString() : null
export const PLAN_TEXT = 'Sending email to sites is not included in this workspace’s plan.'
export const EXAMPLE_TEXT = 'The example project never emails sites. Create your own project to send questionnaires.'
export const PERSON_ONLY = 'Only a person on your team marks a CDA final, in the app.'

// Site links. The token in the emailed link is derived from a server secret and a per-recipient nonce, and only its
// sha256 digest is stored, so the database alone never holds a working link; the server can still write the link into
// reminders it schedules later (an extension, a reopened questionnaire). 24 bytes, 192 bits. A resend draws a new
// nonce, so earlier links stop working.
export const linkToken = (secret, w, project, site, nonce) => createHmac('sha256', secret).update(['feasibility-site-link-v1', w, project, site, nonce].join(':')).digest().subarray(0, 24).toString('base64url')
export const DEV_SECRET = 'feasibility-development-only'

// A recipient's state, most decisive first. A questionnaire stays open after its deadline (answers are marked late)
// until the team closes it.
export function recipientState(r, resp, fq) {
  if (!r) return 'none'
  if (r.deactivated_at) return 'deactivated'
  if (resp?.submitted_at) return 'submitted'
  if (r.declined_at) return 'declined'
  if (r.closed_at || fq?.closed) return 'closed'
  return 'open'
}
// The site's deadline: its own later date, else the questionnaire's.
export const expiry = (fq, r) => { const own = R.dayOf(r?.deadline), all = R.dayOf(fq?.deadline); return own && (!all || own > all) ? own : all }
// What waits for the CDA, as a noun phrase for emails: 'the documents and questions', 'everything' or ''.
export function heldParts(cda) {
  const h = cda?.hold || {}, parts = [['overview', 'study overview'], ['documents', 'documents'], ['questions', 'questions']].filter(([k]) => h[k]).map(([, l]) => l)
  return !parts.length ? '' : parts.length === 3 ? 'everything' : 'the ' + parts.join(' and ')
}

export async function audit(q, w, project, u, source, action, target, details = {}) {
  await q('INSERT INTO feasibility.audit(workspace_id,project_id,actor,actor_name,source,action,target,details) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
    [w, project ?? null, u.id, person(u), source, action, target ?? null, json(details)])
}
export async function queueMail(q, w, row) {
  await q(`INSERT INTO feasibility.mail(id,workspace_id,template,recipient,context,dedupe,category,user_id,project_id,site_id,token,invitation_id,due_at)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,coalesce($13::timestamptz,now())) ON CONFLICT(dedupe) DO NOTHING`,
    [randomUUID(), w, row.template, row.to, json(row.context), row.dedupe ?? randomUUID(), row.category ?? null, row.userId ?? null,
      row.project ?? null, row.site ?? null, row.token ?? null, row.invitation ?? null, row.due ?? null])
}
// The example project never emails anyone: whatever path queues a row for it, nothing is written.
export async function isExample(q, w, project) {
  return Boolean(project && (await one(q, 'SELECT example FROM feasibility.project WHERE workspace_id=$1 AND id=$2', [w, project]))?.example)
}

// Files arrive as {name, url} (new) or {id} (already stored and allowed here).
async function storeFiles(q, w, project, site, side, u, files, allowed = [], max = 20) {
  check(Array.isArray(files ?? []) && (files ?? []).length <= max, 'Too many files')
  const out = []
  for (const f of files ?? []) {
    if (f && uuid(f.id) && !f.url) { const was = allowed.find(x => x.id === f.id); check(was, 'Unknown file'); out.push({...was, ...(f.cda !== undefined ? {cda: f.cda} : {})}); continue }
    const {name, url, size} = R.upload(f), id = randomUUID()
    await q('INSERT INTO feasibility.file(workspace_id,id,project_id,site_id,side,name,size,content,uploaded_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)', [w, id, project, site, side, name, size, url, u.id])
    out.push({id, name, size, ...(f.cda !== undefined ? {cda: f.cda} : {})})
  }
  return out
}

const sqlMember = `SELECT w.*,m.role,m.preferences FROM feasibility.workspace w JOIN feasibility.member m ON m.workspace_id=w.id WHERE w.id=$1 AND m.user_id=$2`
// Invited members lose access while the plan is not active; the owner always keeps it.
async function membership(q, w, u, lock = false) {
  check(uuid(w), 'Invalid workspace')
  const m = await one(q, sqlMember + (lock ? ' FOR UPDATE OF w' : ''), [w, u.id])
  check(m && (m.role === 'owner' || paidPlan(m) === 'premium'), 'Workspace access unavailable', 403)
  return m
}
async function ensureHome(q, u, source = 'web') {
  const inserted = await one(q, 'INSERT INTO feasibility.workspace(id,owner_id,title) VALUES($1,$2,$3) ON CONFLICT(owner_id) DO NOTHING RETURNING id', [randomUUID(), u.id, person(u)])
  if (inserted) {
    await q("INSERT INTO feasibility.member(workspace_id,user_id,email,display_name,role) VALUES($1,$2,$3,$4,'owner')", [inserted.id, u.id, u.email.toLowerCase(), person(u)])
    await audit(q, inserted.id, null, u, source, 'workspace.created', inserted.id)
    // New workspaces start with the example project; existing ones are never seeded again. Seeding is automatic, so
    // Intel's Admin counts leave it out (source 'system').
    const example = await seedExample(q, inserted.id, u, person(u), String(source).startsWith('ChatGPT') ? 'ChatGPT' : 'Claude')
    await audit(q, inserted.id, example, u, 'system', 'project.example', example)
  }
  return inserted?.id ?? (await one(q, 'SELECT id FROM feasibility.workspace WHERE owner_id=$1', [u.id])).id
}

const readOps = new Set(['bootstrap', 'project.read', 'view.prepare', 'view.read', 'templates', 'directory.guide', 'activity.latest', 'screen.save', 'screen.read', 'logs', 'file.get', 'team.list', 'billing.checkout', 'billing.portal'])
const ownerOps = new Set(['settings.save', 'team.invite', 'team.revoke', 'team.member', 'team.list', 'billing.checkout', 'billing.portal'])
const anyMemberOps = new Set(['bootstrap', 'project.read', 'view.prepare', 'view.read', 'templates', 'directory.guide', 'directory.search', 'activity.latest', 'screen.save', 'screen.read', 'logs', 'file.get', 'preferences.save'])
// Archive, restore and remove need the workspace owner or the project owner.
const ownerOrProjectOwner = new Set(['project.archive', 'project.restore', 'project.remove'])
// Everything that emails a site, in one place: always for these, and for the others whenever they are asked to email.
const SEND_OPS = new Set(['questionnaire.send', 'recipient.remind', 'recipient.deactivate', 'recipient.resend', 'question.answer', 'followup.send', 'selection.notice'])
export function emailsSite(op, input) {
  if (SEND_OPS.has(op)) return true
  if (op === 'cda.final') return input.email === true
  if (op === 'site.stage') return Boolean(input.notice)
  if (['questionnaire.extend', 'questionnaire.close', 'questionnaire.reopen'].includes(op)) return input.email !== false
  return false
}

// account: the host's own account records ({read(user), save(user, input), support(user, message)}), so an assistant's
// panel, which cannot open the website's account pages, shows Personal and Support itself.
// directory: {fetch, base, token} for the TrialAgents Intel site search (directory.mjs); secret keys site links.
export function feasibility(db, {origin = 'https://feasibility.trialagents.com', billing, directory, account, secret = DEV_SECRET} = {}) {
  const siteLink = token => origin + '/r/' + token
  const appLink = (w, p, s, screen) => origin + '/?workspace=' + w + (p ? '&project=' + p : '') + (s ? '&site=' + s : '') + (screen ? '#' + screen : '')

  return async function execute(user, request, source = 'web') {
    check(user?.id && user.email, 'Sign in to Feasibility', 401)
    check(request && typeof request.op === 'string', 'Invalid request')
    const {op, input = {}} = request
    check(input && typeof input === 'object' && !Array.isArray(input), 'Invalid input')
    if (op === 'account.read' || op === 'account.save' || op === 'support.send') {
      check(account, 'Change your account on the website', 503)
      if (op === 'account.read') return account.read(user)
      if (op === 'account.save') {
        const f = String(input.firstName ?? '').trim(), l = String(input.lastName ?? '').trim(), org = String(input.organization ?? '').trim()
        check(f && l && f.length <= 80 && l.length <= 80, 'Enter your first and last name')
        check(org.length <= 160, 'Enter an organization name of up to 160 characters')
        return account.save(user, {firstName: f, lastName: l, organization: org})
      }
      const message = String(input.message ?? '').trim()
      check(message && message.length <= 5000, 'Write your message (up to 5,000 characters)')
      await account.support(user, message); return {sent: true}
    }
    // The site directory can take minutes: membership is checked in its own transaction and the search runs outside
    // one, so no connection is held while TrialAgents Intel works (directory.mjs).
    if (op === 'directory.search') {
      check(directory, 'The site directory is unavailable', 503)
      const m = await db.transaction(q => membership(q, request.workspace, user))
      return directorySearch(db, input, {...directory, premium: paidPlan(m) === 'premium'})
    }
    return db.transaction(async q => {
      if (op === 'team.accept') return accept(q, user, input, source)
      const w = request.workspace || (op === 'bootstrap' && await ensureHome(q, user, source))
      const write = !readOps.has(op)
      const m = await membership(q, w, user, write || op.startsWith('billing.'))
      if (ownerOps.has(op)) check(m.role === 'owner', 'Workspace owner required', 403)
      else if (!anyMemberOps.has(op)) check(m.role !== 'reader', 'Read-only workspace access', 403)
      const plan = paidPlan(m), settings = R.settings({...R.DEFAULT_SETTINGS, ...m.settings})
      const sender = {org: m.org_name || person(user), user: person(user), userEmail: user.email}
      const now = new Date(), today = R.today(now)

      // Loaders shared by the operations below.
      const project = async (id, lock = false) => {
        check(uuid(id), 'Invalid project')
        const p = await one(q, 'SELECT * FROM feasibility.project WHERE workspace_id=$1 AND id=$2' + (lock ? ' FOR UPDATE' : ''), [w, id])
        check(p, 'Project unavailable', 404)
        // An archived project is read-only: only restoring or deleting it changes it.
        check(!write || !p.archived_at || ['project.restore', 'project.remove'].includes(op), 'This project is archived. Restore it to change it.', 409)
        return p
      }
      const site = async (p, id) => {
        check(uuid(id), 'Invalid site')
        const s = await one(q, 'SELECT * FROM feasibility.site WHERE workspace_id=$1 AND project_id=$2 AND id=$3 FOR UPDATE', [w, p.id, id])
        check(s, 'Site unavailable', 404); return s
      }
      const questionnaire = async (p, id, lock = true) => {
        check(uuid(id), 'Invalid questionnaire')
        const fq = await one(q, 'SELECT * FROM feasibility.questionnaire WHERE workspace_id=$1 AND project_id=$2 AND id=$3' + (lock ? ' FOR UPDATE' : ''), [w, p.id, id])
        check(fq, 'Questionnaire unavailable', 404); return fq
      }
      const recipient = async (p, s) => {
        const r = await one(q, 'SELECT * FROM feasibility.recipient WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3 FOR UPDATE', [w, p.id, s.id])
        check(r, s.body.name + ' has no questionnaire in this project', 409)
        const fq = await questionnaire(p, r.questionnaire_id, false)
        const resp = await one(q, 'SELECT * FROM feasibility.response WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [w, p.id, s.id])
        return {r, fq, resp, state: recipientState(r, resp, fq)}
      }
      const tokenOf = (p, s, r) => linkToken(secret, w, p.id, s.id, r.nonce)
      const people = (s, r) => s.body.contacts.filter(c => r.contacts.includes(c.id))
      const owner = async p => one(q, 'SELECT user_id,email,display_name FROM feasibility.member WHERE workspace_id=$1 AND user_id=coalesce($2,(SELECT owner_id FROM feasibility.workspace WHERE id=$1))', [w, p.owner_id])
      const cdaStatusOf = (fq, r) => ST.cdaStatus(Boolean(fq.cda), r.cda || {})
      const siteCtx = (p, s, r, fq, c, extra = {}) => {
        const final = cdaStatusOf(fq, r) === 'Final'
        return {...sender, site: s.body.name, contact: c.firstName || first(c.name), project: p.name, questionnaire: fq.body.title, openUntil: day(expiry(fq, r)),
          cda: Boolean(fq.cda), cdaWaits: final ? '' : heldParts(fq.cda), cdaPending: Boolean(fq.cda) && !final, link: siteLink(tokenOf(p, s, r)), ...extra}
      }
      // The example project never emails anyone; every other row goes to the outbox.
      const mail = async (p, row) => { if (!p.example) await queueMail(q, w, row) }
      // One email per contact on the questionnaire; link-bearing rows carry the token digest so the worker drops them
      // if the questionnaire is resent, deactivated or closed before delivery.
      const mailContacts = async (template, p, s, r, fq, extra = {}, opts = {}) => {
        for (const c of people(s, r)) await mail(p, {template, to: c.email, context: siteCtx(p, s, r, fq, c, extra), project: p.id, site: s.id,
          token: opts.token === false ? null : r.token, due: opts.due, dedupe: opts.dedupe && opts.dedupe + ':' + c.id})
      }
      // Scheduled email for one site: reminders 7 days and 1 day before its deadline at 08:00 UTC, and the CDA reminder
      // cdaRemindDays after sending while the CDA is neither returned nor final. Queued rows are replaced, so a moved
      // deadline or a changed setting reschedules them; a reminder whose date has passed is not queued.
      const schedule = async (p, s, r, fq) => {
        await q("DELETE FROM feasibility.mail WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3 AND sent_at IS NULL AND (context->>'automatic')='true'", [w, p.id, s.id])
        const resp = await one(q, 'SELECT submitted_at FROM feasibility.response WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [w, p.id, s.id])
        if (recipientState(r, resp, fq) !== 'open') return
        const dl = expiry(fq, r), started = Boolean(await one(q, 'SELECT 1 FROM feasibility.response WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [w, p.id, s.id]))
        for (const n of R.REMINDER_DAYS) {
          const due = R.reminderAt(dl, n)
          if (due > now) await mailContacts('siteReminder', p, s, r, fq, {automatic: true, started, days: n}, {due, dedupe: 'remind:' + r.token + ':' + dl + ':' + n})
        }
        const status = cdaStatusOf(fq, r)
        if (fq.cda && settings.cdaRemindDays && ['Sent', 'Downloaded'].includes(status)) {
          const due = new Date(new Date(r.sent_at).getTime() + settings.cdaRemindDays * 86400000)
          if (due > now) await mailContacts('siteCdaReminder', p, s, r, fq, {automatic: true}, {due, dedupe: 'cda:' + r.token + ':' + due.toISOString().slice(0, 10)})
        }
      }
      // The project owner's notice the day after a questionnaire's deadline, while sites have not answered. Replaced
      // when the deadline moves; dropped when the questionnaire closes (mail.mjs rechecks at send time).
      const scheduleDeadline = async (p, fq, deadline) => {
        await q("DELETE FROM feasibility.mail WHERE workspace_id=$1 AND project_id=$2 AND template='teamDeadline' AND sent_at IS NULL AND context->>'questionnaireId'=$3", [w, p.id, fq.id])
        const o = await owner(p), due = new Date(R.addDays(deadline, 1) + 'T08:00:00Z')
        if (o && due > now) await mail(p, {template: 'teamDeadline', to: o.email, userId: o.user_id, category: 'deadline', project: p.id, due, dedupe: 'deadline:' + fq.id + ':' + deadline,
          context: {...sender, project: p.name, questionnaire: fq.body.title, questionnaireId: fq.id, deadline, openUntil: day(deadline), link: appLink(w, p.id, null, 'questionnaires'), automatic: true}})
      }
      // Selection notices: one per site and stage, never twice.
      const sendNotice = async (p, s, stage, message) => {
        check(ST.NOTICE_STAGES.includes(stage), 'Only Selected, Backup and Not selected notify a site', 400)
        check(!(s.notice || {})[stage], 'A ' + stage + ' notice was already sent to ' + s.body.name, 409)
        const {r, fq} = await recipient(p, s)
        check(text(message, 10000), 'The message is too long')
        const template = {Selected: 'siteSelected', Backup: 'siteBackup', 'Not selected': 'siteNotSelected'}[stage]
        await mailContacts(template, p, s, r, fq, {message: message || ''}, {token: false})
        const notice = {...(s.notice || {}), [stage]: {at: now.toISOString(), by: person(user)}}
        await q('UPDATE feasibility.site SET notice=$4,log=log||$5::jsonb WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, s.id, json(notice),
          json([{id: randomUUID(), kind: 'Sent', text: stage + ' notice emailed', date: today, by: person(user), byId: user.id}])])
        s.notice = notice
        await audit(q, w, p.id, user, source, 'notice.sent', s.id, {site: s.body.name, stage})
      }
      const outstanding = async (p, fq) => {
        const rows = await q('SELECT r.*,s.submitted_at FROM feasibility.recipient r LEFT JOIN feasibility.response s USING(workspace_id,project_id,site_id) WHERE r.workspace_id=$1 AND r.project_id=$2 AND r.questionnaire_id=$3', [w, p.id, fq.id])
        return rows.filter(r => recipientState(r, r.submitted_at ? {submitted_at: r.submitted_at} : null, fq) === 'open')
      }
      const futureDate = (d, what = 'The deadline') => { check(R.isoDate(d), what + ' is a date such as 2027-01-31'); check(d >= today, what + ' cannot be in the past'); return d }

      if (!write) {
        switch (op) {
          case 'bootstrap': {
            const memberships = await q('SELECT w.id,w.title,w.org_name,m.role,w.plan,w.paid_until,w.suspended FROM feasibility.workspace w JOIN feasibility.member m ON w.id=m.workspace_id WHERE m.user_id=$1 ORDER BY w.title,w.id', [user.id])
            const projects = await q(`SELECT p.id,p.name,p.status,p.owner_id,p.owner_name,p.created_at,p.example,p.archived_at,
              (SELECT count(*)::int FROM feasibility.site v WHERE v.workspace_id=p.workspace_id AND v.project_id=p.id) AS sites,
              (SELECT count(*)::int FROM feasibility.recipient r WHERE r.workspace_id=p.workspace_id AND r.project_id=p.id) AS sent,
              (SELECT count(*)::int FROM feasibility.response s WHERE s.workspace_id=p.workspace_id AND s.project_id=p.id AND s.submitted_at IS NOT NULL) AS received
              FROM feasibility.project p WHERE p.workspace_id=$1 ORDER BY p.created_at DESC,p.id`, [w])
            return {workspace: w, title: m.title, role: m.role, plan, orgName: m.org_name, settings, preferences: {...R.DEFAULT_PREFERENCES, ...m.preferences},
              user: {id: user.id, name: person(user), email: user.email},
              billing: m.role === 'owner' ? {customer: Boolean(m.customer), plan: m.plan, paidThrough: ts(m.paid_until), suspended: m.suspended} : undefined,
              workspaces: memberships.filter(x => x.role === 'owner' || paidPlan(x) === 'premium').map(x => ({id: x.id, title: x.org_name || x.title, role: x.role})),
              members: await q('SELECT user_id AS id,display_name AS name,email,role FROM feasibility.member WHERE workspace_id=$1 ORDER BY display_name', [w]),
              projects: projects.map(x => ({...x, created_at: ts(x.created_at), archived_at: ts(x.archived_at)}))}
          }
          case 'project.read': return readProject(q, w, (await project(input.project)).id)
          // Custom views: data bindings, theme and procedure for authoring; one view with its live data.
          case 'view.prepare': {
            const s = await readProject(q, w, (await project(input.project)).id), datasets = V.datasets()
            for (const k of Object.keys(datasets)) datasets[k].rows = V.DATASETS[k].rows(s).length
            const current = input.view ? s.views.find(v => v.id === input.view) : undefined
            check(!input.view || current, 'View unavailable', 404)
            return {project: s.project.id, revision: s.project.revision, datasets, kinds: V.KINDS, theme: V.THEME, procedure: V.PROCEDURE, current}
          }
          case 'view.read': {
            const s = await readProject(q, w, (await project(input.project)).id), v = s.views.find(x => x.id === input.view)
            check(v, 'View unavailable', 404)
            return {...v, data: v.renderer === 'live' ? V.run(s, v.query) : undefined}
          }
          // The assistants' questionnaire templates and the directory's vocabulary (no project needed).
          case 'templates': return input.id ? (TEMPLATES.get(input.id) ?? check(false, 'Unknown template; use one of ' + TEMPLATES.TEMPLATES.map(t => t.id).join(', '), 404)) : {templates: TEMPLATES.TEMPLATES}
          case 'directory.guide': return directoryGuide()
          // The newest audit entry: an open panel polls it to show changes made in the chat.
          case 'activity.latest': return {latest: (await one(q, 'SELECT max(id)::text AS id FROM feasibility.audit WHERE workspace_id=$1', [w]))?.id ?? '0'}
          // What an assistant panel shows (project, screen, selection, open drawer), per person and panel, so the
          // assistant can read the screen. Kept a day; never shared with other members.
          case 'screen.save': {
            check(typeof input.instance === 'string' && /^[\w.-]{20,80}$/.test(input.instance), 'Invalid panel')
            const st = input.state
            check(st && typeof st === 'object' && !Array.isArray(st) && json(st).length <= 24000, 'Invalid screen state')
            await q('DELETE FROM feasibility.screen WHERE user_id=$1 AND at<now()-interval \'1 day\'', [user.id])
            await q('INSERT INTO feasibility.screen(user_id,instance,workspace_id,state) VALUES($1,$2,$3,$4) ON CONFLICT(user_id,instance) DO UPDATE SET workspace_id=excluded.workspace_id,state=excluded.state,at=now()',
              [user.id, input.instance, w, json(st)])
            return {}
          }
          case 'screen.read': {
            const r = await one(q, 'SELECT state,at FROM feasibility.screen WHERE user_id=$1 AND instance=$2 AND workspace_id=$3', [user.id, String(input.instance ?? ''), w])
            check(r, 'The panel has not reported its screen yet. Ask the user what they are looking at.', 404)
            return {...r.state, as_of: ts(r.at)}
          }
          // Settings › Logs: the team audit history with the prototype's filters, 10 entries a page.
          case 'logs': {
            const page = Number.isInteger(input.page) && input.page > 0 ? input.page : 1
            const search = String(input.search ?? '').trim().slice(0, 200)
            check(!input.project || uuid(input.project), 'Invalid project')
            for (const k of ['from', 'to']) check(!input[k] || R.isoDate(input[k]), 'Dates are like 2026-12-31')
            for (const k of ['member', 'source', 'action']) check(text(input[k], 200), 'Invalid filter')
            const where = `workspace_id=$1 AND ($2::uuid IS NULL OR project_id=$2) AND ($3::text='' OR actor=$3 OR actor_name=$3) AND ($4::text='' OR source=$4)
              AND ($5::text='' OR action=$5 OR action LIKE $5 || '.%') AND ($6::date IS NULL OR happened_at>=$6::date) AND ($7::date IS NULL OR happened_at<$7::date + 1)
              AND ($8::text='' OR position(lower($8) in lower(concat_ws(' ',actor_name,source,action,target,details::text)))>0)`
            const params = [w, input.project || null, input.member || '', input.source || '', input.action || '', input.from || null, input.to || null, search]
            const total = (await one(q, 'SELECT count(*)::int AS n FROM feasibility.audit WHERE ' + where, params)).n
            const entries = await q(`SELECT id::text AS id,project_id,actor_name,source,action,target,details,happened_at FROM feasibility.audit WHERE ${where} ORDER BY id DESC LIMIT 10 OFFSET $9`, [...params, (page - 1) * 10])
            const facets = await one(q, `SELECT coalesce(jsonb_agg(DISTINCT actor_name),'[]') AS members,coalesce(jsonb_agg(DISTINCT source),'[]') AS sources,coalesce(jsonb_agg(DISTINCT action),'[]') AS actions FROM feasibility.audit WHERE workspace_id=$1`, [w])
            return {entries: entries.map(e => ({...e, happened_at: ts(e.happened_at)})), total, page, pages: Math.max(1, Math.ceil(total / 10)), facets}
          }
          case 'file.get': {
            check(uuid(input.id), 'Invalid file')
            const f = await one(q, 'SELECT id,name,size,content FROM feasibility.file WHERE workspace_id=$1 AND id=$2', [w, input.id])
            check(f, 'File unavailable', 404); return f
          }
          case 'team.list': return {members: await q('SELECT user_id,email,display_name,role FROM feasibility.member WHERE workspace_id=$1 ORDER BY email', [w]),
            invitations: (await q('SELECT id,email,role,expires FROM feasibility.invitation WHERE workspace_id=$1 AND expires>now() ORDER BY email', [w])).map(i => ({...i, expires: ts(i.expires)}))}
          case 'billing.checkout': case 'billing.portal': check(billing, 'Billing unavailable', 503); return billing(q, m, user, op, input)
          default: check(false, 'Unknown operation')
        }
      }

      check(uuid(request.requestId), 'A write request ID is required')
      const fingerprint = hash(json([op, input, request.revision ?? null]))
      const previous = await one(q, 'SELECT digest,result FROM feasibility.receipt WHERE workspace_id=$1 AND actor=$2 AND key=$3', [w, user.id, request.requestId])
      if (previous) { check(previous.digest === fingerprint, 'Request ID already used', 409); return previous.result }
      // What emails a site: never from the example project (409), and only on Premium (402), whichever path asks.
      if (emailsSite(op, input)) {
        const p = uuid(input.project) && await one(q, 'SELECT example FROM feasibility.project WHERE workspace_id=$1 AND id=$2', [w, input.project])
        check(!p?.example, EXAMPLE_TEXT, 409)
        check(plan === 'premium', PLAN_TEXT, 402)
      }
      if (ownerOrProjectOwner.has(op)) {
        const p = uuid(input.project) && await one(q, 'SELECT owner_id FROM feasibility.project WHERE workspace_id=$1 AND id=$2', [w, input.project])
        check(!p || m.role === 'owner' || p.owner_id === user.id, 'Only the project owner or the workspace owner can ' + {'project.archive': 'archive', 'project.restore': 'restore', 'project.remove': 'delete'}[op] + ' a project', 403)
      }
      let result = {}
      switch (op) {
        case 'settings.save': {
          const orgName = String(input.orgName ?? m.org_name).trim()
          check(orgName.length <= 120 && !/[<>"]/.test(orgName), 'Invalid organization name')
          const value = R.settings({...m.settings, ...(input.settings ?? {})})
          await q('UPDATE feasibility.workspace SET org_name=$2,settings=$3 WHERE id=$1', [w, orgName, json(value)])
          await audit(q, w, null, user, source, op, w, {before: {orgName: m.org_name, settings: m.settings}, after: {orgName, settings: value}})
          // A changed CDA reminder delay reschedules the CDA reminders already queued (Outsource does not reschedule).
          if (value.cdaRemindDays !== settings.cdaRemindDays) {
            const queued = await q("SELECT DISTINCT project_id,site_id FROM feasibility.mail WHERE workspace_id=$1 AND template='siteCdaReminder' AND sent_at IS NULL AND (context->>'automatic')='true'", [w])
            const open = await q("SELECT r.project_id,r.site_id FROM feasibility.recipient r JOIN feasibility.questionnaire f ON f.workspace_id=r.workspace_id AND f.project_id=r.project_id AND f.id=r.questionnaire_id WHERE r.workspace_id=$1 AND f.cda IS NOT NULL AND r.deactivated_at IS NULL AND r.declined_at IS NULL AND r.closed_at IS NULL", [w])
            settings.cdaRemindDays = value.cdaRemindDays
            const seen = new Set()
            for (const x of [...queued, ...open]) {
              if (seen.has(x.project_id + x.site_id)) continue; seen.add(x.project_id + x.site_id)
              const p = await one(q, 'SELECT * FROM feasibility.project WHERE workspace_id=$1 AND id=$2', [w, x.project_id])
              if (!p || p.archived_at) continue
              const s = await one(q, 'SELECT * FROM feasibility.site WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, x.site_id]), {r, fq} = await recipient(p, s)
              await schedule(p, s, r, fq)
            }
          }
          break
        }
        case 'preferences.save':
          await q('UPDATE feasibility.member SET preferences=$3 WHERE workspace_id=$1 AND user_id=$2', [w, user.id, json({...m.preferences, ...R.preferences(input)})]); break

        // copySitesFrom brings the sites and contacts of another project in this workspace, without responses, ratings
        // or notes. A site whose CDA was final there carries it ({project, at}); a later send starts its CDA as Final.
        case 'project.create': {
          check(title(input.name) && text(input.description, 4000), 'Name the project')
          const id = randomUUID(), scope = R.scope(input.scope ?? {})
          let ownerId = user.id, ownerName = person(user)
          if (input.owner && input.owner !== user.id) {
            const o = await one(q, 'SELECT user_id,email,display_name,role FROM feasibility.member WHERE workspace_id=$1 AND user_id=$2', [w, input.owner])
            check(o && o.role !== 'reader', 'The owner must be an editor or the workspace owner')
            ownerId = o.user_id; ownerName = o.display_name
          }
          await q('INSERT INTO feasibility.project(workspace_id,id,name,status,owner_id,owner_name,body) VALUES($1,$2,$3,$4,$5,$6,$7)',
            [w, id, input.name.trim(), 'Scoping', ownerId, ownerName, json({description: input.description || '', scope, notes: []})])
          let copied = 0, carried = 0
          if (input.copySitesFrom) {
            const from = await project(input.copySitesFrom)
            const sites = await q('SELECT * FROM feasibility.site WHERE workspace_id=$1 AND project_id=$2 ORDER BY (body->>\'rank\')::int NULLS LAST,body->>\'name\'', [w, from.id])
            const finals = new Map((await q("SELECT site_id,cda FROM feasibility.recipient WHERE workspace_id=$1 AND project_id=$2 AND cda ? 'final'", [w, from.id])).filter(r => r.cda.final).map(r => [r.site_id, r.cda]))
            for (const s of sites) {
              const c = finals.get(s.id)
              const carry = c ? {project: from.name, projectId: from.id, at: c.final.at, by: c.final.by, file: c.returned?.file ?? null} : s.body.carried ?? null
              const body = {...s.body, fit: {}, carried: carry}
              await q("INSERT INTO feasibility.site(workspace_id,project_id,id,body,stage,log) VALUES($1,$2,$3,$4,'Longlist',$5)", [w, id, randomUUID(), json(body),
                json([{id: randomUUID(), kind: 'Note', text: 'Copied from ' + from.name, date: today, by: person(user), byId: user.id}])])
              copied++; if (carry) carried++
            }
          }
          await audit(q, w, id, user, source, op, id, {name: input.name.trim(), sites: copied, carried})
          if (ownerId !== user.id) {
            const o = await one(q, 'SELECT user_id,email FROM feasibility.member WHERE workspace_id=$1 AND user_id=$2', [w, ownerId])
            await queueMail(q, w, {template: 'teamOwner', to: o.email, userId: o.user_id, category: 'owner', project: id, context: {...sender, project: input.name.trim(), link: appLink(w, id)}})
          }
          result = {id, revision: 0, sites: copied, carried}; break
        }
        case 'project.save': {
          const p = await project(input.project, true)
          check(request.revision === p.revision, 'This project changed. Reload before saving.', 409)
          check(title(input.name) && text(input.description, 4000) && R.STATUSES.includes(input.status ?? p.status), 'Invalid project')
          const scope = R.scope(input.scope ?? p.body.scope)
          let ownerId = p.owner_id, ownerName = p.owner_name
          // Changing the owner emails the new owner (teamOwner), as the tool descriptions say.
          if (input.owner !== undefined && input.owner !== p.owner_id) {
            const o = await one(q, 'SELECT user_id,email,display_name,role FROM feasibility.member WHERE workspace_id=$1 AND user_id=$2', [w, input.owner])
            check(o && o.role !== 'reader', 'The owner must be an editor or the workspace owner')
            ownerId = o.user_id; ownerName = o.display_name
            if (o.user_id !== user.id) await mail(p, {template: 'teamOwner', to: o.email, userId: o.user_id, category: 'owner', project: p.id, context: {...sender, project: input.name, link: appLink(w, p.id)}})
          }
          const body = {...p.body, description: input.description || '', scope}
          await q('UPDATE feasibility.project SET name=$3,status=$4,owner_id=$5,owner_name=$6,body=$7,revision=revision+1 WHERE workspace_id=$1 AND id=$2', [w, p.id, input.name.trim(), input.status ?? p.status, ownerId, ownerName, json(body)])
          await audit(q, w, p.id, user, source, op, p.id, {before: {name: p.name, status: p.status, owner: p.owner_name, ...p.body, notes: undefined}, after: {name: input.name, status: input.status ?? p.status, owner: ownerName, description: body.description, scope}})
          result = {revision: p.revision + 1}; break
        }
        case 'project.note': {
          const p = await project(input.project, true)
          check(title(input.text, 4000), 'Write a note first')
          const note = {id: randomUUID(), by: person(user), byId: user.id, date: now.toISOString(), text: input.text.trim()}
          await q("UPDATE feasibility.project SET body=jsonb_set(body,'{notes}',coalesce(body->'notes','[]')||$3::jsonb) WHERE workspace_id=$1 AND id=$2", [w, p.id, json([note])])
          await audit(q, w, p.id, user, source, op, p.id, {text: note.text}); result = {id: note.id}; break
        }
        case 'project.remove': {
          const p = await project(input.project, true)
          await q('DELETE FROM feasibility.mail WHERE workspace_id=$1 AND project_id=$2 AND sent_at IS NULL', [w, p.id])
          await q('DELETE FROM feasibility.project WHERE workspace_id=$1 AND id=$2', [w, p.id])
          await audit(q, w, null, user, source, op, p.id, {name: p.name, example: p.example}); break
        }
        // Archiving lists the project apart and makes it read-only. Questionnaires still open for sites are closed first:
        // their links stop working and queued mail is dropped (nobody is emailed). It needs closeOpen when any are open,
        // so the person confirms that first: a destructive side effect needs a second, explicit call.
        case 'project.archive': {
          const p = await project(input.project, true)
          check(!p.archived_at, 'This project is already archived', 409)
          const fqs = await q('SELECT * FROM feasibility.questionnaire WHERE workspace_id=$1 AND project_id=$2 AND sent_at IS NOT NULL AND closed IS NULL', [w, p.id])
          const open = []
          for (const fq of fqs) for (const r of await outstanding(p, fq)) open.push(r.site_id)
          const n = fqs.length
          check(!open.length || input.closeOpen === true, 'Archiving closes ' + plural(n, 'open questionnaire') + ': ' + plural(open.length, 'site') + ' can no longer open or answer ' + (n === 1 ? 'it' : 'them') + '. Nobody is emailed. Confirm to close ' + (n === 1 ? 'it' : 'them') + ' and archive.', 409)
          if (open.length) {
            await q('UPDATE feasibility.recipient SET closed_at=now() WHERE workspace_id=$1 AND project_id=$2 AND site_id=ANY($3::uuid[])', [w, p.id, open])
            for (const fq of fqs) await q('UPDATE feasibility.questionnaire SET closed=$4 WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, fq.id, json({at: now.toISOString(), by: person(user), emailed: false, archived: true})])
          }
          await q('DELETE FROM feasibility.mail WHERE workspace_id=$1 AND project_id=$2 AND sent_at IS NULL', [w, p.id])
          await q('UPDATE feasibility.project SET archived_at=now(),archived_by=$3,revision=revision+1 WHERE workspace_id=$1 AND id=$2', [w, p.id, person(user)])
          await audit(q, w, p.id, user, source, op, p.id, {name: p.name, closed: open.length})
          result = {archived: true, closed: open.length, revision: p.revision + 1}; break
        }
        // Restoring makes the project editable again; questionnaires archiving closed stay closed until reopened.
        case 'project.restore': {
          const p = await project(input.project, true)
          check(p.archived_at, 'This project is not archived', 409)
          await q("UPDATE feasibility.project SET archived_at=NULL,archived_by='',revision=revision+1 WHERE workspace_id=$1 AND id=$2", [w, p.id])
          await audit(q, w, p.id, user, source, op, p.id, {name: p.name})
          result = {archived: false, revision: p.revision + 1}; break
        }

        case 'site.save': {
          const p = await project(input.project), raw = input.site ?? {}, body = R.site(raw), id = raw.id || randomUUID()
          check(uuid(id), 'Invalid site')
          const was = await one(q, 'SELECT * FROM feasibility.site WHERE workspace_id=$1 AND project_id=$2 AND id=$3 FOR UPDATE', [w, p.id, id])
          if (was) {
            const r = await one(q, 'SELECT contacts FROM feasibility.recipient WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [w, p.id, id])
            check(!r || r.contacts.every(c => body.contacts.some(x => x.id === c)), 'A contact who received the questionnaire cannot be removed', 409)
            body.suggested = raw.suggested === undefined ? was.body.suggested ?? null : body.suggested
            body.carried = was.body.carried ?? null
            await q('UPDATE feasibility.site SET body=$4 WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, id, json(body)])
          } else {
            // A site an assistant adds keeps who suggested it, when and from which sources, until a person changes it.
            if (ASSISTANTS.includes(source)) body.suggested = {by: source, date: today, sources: body.suggested?.sources ?? body.sources ?? []}
            const stage = raw.stage ?? 'Longlist'
            check(ST.STAGE_BEFORE.includes(stage), 'New sites start on the Longlist or the Shortlist')
            check(!(await one(q, 'SELECT 1 FROM feasibility.site WHERE workspace_id=$1 AND project_id=$2 AND lower(body->>\'name\')=lower($3)', [w, p.id, body.name])), body.name + ' is already in this project', 409)
            await q('INSERT INTO feasibility.site(workspace_id,project_id,id,body,stage) VALUES($1,$2,$3,$4,$5)', [w, p.id, id, json(body), stage])
          }
          await audit(q, w, p.id, user, source, was ? 'site.updated' : 'site.created', id, {before: was?.body, after: body}); result = {id}; break
        }
        case 'site.remove': {
          const p = await project(input.project), s = await site(p, input.site)
          check(!(await one(q, 'SELECT 1 FROM feasibility.recipient WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [w, p.id, s.id])), 'A site that received a questionnaire stays in the project. Move it to Not selected instead.', 409)
          await q('DELETE FROM feasibility.site WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, s.id])
          await audit(q, w, p.id, user, source, op, s.id, {name: s.body.name}); break
        }
        // The team's stage: Longlist or Shortlist before sending, a decision at any time, or null for the automatic
        // stage. An optional note goes to the site log; Selected, Backup and Not selected may email the site (notice).
        case 'site.stage': {
          const p = await project(input.project), s = await site(p, input.site)
          const stage = input.stage ?? null
          check(stage === null || ST.STORED.includes(stage), 'Choose ' + ST.STORED.join(', ') + ', or the automatic stage')
          const sent = Boolean(await one(q, 'SELECT 1 FROM feasibility.recipient WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [w, p.id, s.id]))
          check(!sent || !ST.STAGE_BEFORE.includes(stage) || stage === s.stage, 'Once a questionnaire is sent, the stage follows it. Choose a decision, or the automatic stage.', 409)
          check(text(input.note, 2000), 'The comment is too long')
          const before = ST.ofSnapshot(await readProject(q, w, p.id), {id: s.id, stage: s.stage})
          const note = input.note?.trim() ? {text: input.note.trim(), by: person(user), byId: user.id, at: now.toISOString(), stage: stage ?? 'automatic'} : input.note === '' ? null : s.stage_note
          const log = input.note?.trim() ? [{id: randomUUID(), kind: 'Note', text: 'Stage ' + (stage ?? 'set to automatic') + ': ' + input.note.trim(), date: today, by: person(user), byId: user.id}] : []
          await q('UPDATE feasibility.site SET stage=$4,stage_note=$5,log=log||$6::jsonb WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, s.id, stage, note && json(note), json(log)])
          await audit(q, w, p.id, user, source, op, s.id, {site: s.body.name, before, after: stage ?? 'automatic', note: input.note?.trim() || undefined})
          if (input.notice) {
            check(stage && ST.NOTICE_STAGES.includes(stage), 'Only Selected, Backup and Not selected can notify the site')
            await sendNotice(p, s, stage, input.notice.message)
          }
          break
        }
        case 'site.comment': {
          const p = await project(input.project), s = await site(p, input.site)
          check(title(input.text, 4000), 'Write a comment first')
          const c = {id: randomUUID(), by: person(user), byId: user.id, date: now.toISOString(), text: input.text.trim()}
          await q('UPDATE feasibility.site SET comments=comments||$4::jsonb WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, s.id, json([c])])
          await audit(q, w, p.id, user, source, op, s.id, {site: s.body.name, text: c.text}); result = {id: c.id}; break
        }
        case 'site.log': {
          const p = await project(input.project), s = await site(p, input.site)
          check(R.LOG_KINDS.includes(input.kind) && title(input.text, 1000) && R.isoDate(input.date), 'A log entry needs a kind (' + R.LOG_KINDS.join(', ') + '), a text and a date')
          const e = {id: randomUUID(), kind: input.kind, text: input.text.trim(), date: input.date, by: person(user), byId: user.id}
          await q('UPDATE feasibility.site SET log=log||$4::jsonb WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, s.id, json([e])])
          await audit(q, w, p.id, user, source, op, s.id, {site: s.body.name, kind: e.kind, text: e.text, date: e.date}); result = {id: e.id}; break
        }
        // Qualification checks against the scope's facilities and qualifications.
        case 'site.qualify': {
          const p = await project(input.project), s = await site(p, input.site)
          const body = R.site({...s.body, fit: {...s.body.fit, ...(input.fit ?? {})}}), reqs = [...p.body.scope.facilities, ...p.body.scope.qualifications], ids = new Set(reqs.map(x => x.id))
          check(Object.keys(body.fit).every(k => ids.has(k)), 'Unknown facility or qualification; use the scope’s ids')
          // Checked once every requirement has a value other than Unknown.
          const qualified = reqs.length && reqs.every(x => body.fit[x.id] && body.fit[x.id][0] !== 'Unknown') ? s.qualified ?? {by: person(user), byId: user.id, date: now.toISOString()} : null
          body.carried = s.body.carried ?? null
          await q('UPDATE feasibility.site SET body=$4,qualified=$5 WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, s.id, json(body), qualified && json(qualified)])
          await audit(q, w, p.id, user, source, op, s.id, {site: s.body.name, before: s.body.fit, after: body.fit}); break
        }
        // The team's own steps for the site (budget, contract, ethics, initiation visit). Never shown to the site.
        case 'site.checklist': {
          const p = await project(input.project), s = await site(p, input.site)
          check(Array.isArray(input.items) && input.items.length <= 50 && input.items.every(x => x && title(x.text, 500) && typeof x.done === 'boolean' && (!x.date || R.isoDate(x.date)) && (x.id === undefined || key(x.id))), 'A checklist has up to 50 items, each with a text, done and an optional date')
          const items = input.items.map(x => ({id: x.id || randomUUID().slice(0, 8), text: x.text.trim(), done: x.done, date: x.date || null}))
          await q('UPDATE feasibility.site SET checklist=$4 WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, s.id, json(items)])
          await audit(q, w, p.id, user, source, op, s.id, {site: s.body.name, items: items.length, done: items.filter(x => x.done).length}); break
        }
        // Material kept on the site after selection (visit reports, budgets, contract drafts). Never shown to the site.
        case 'site.file': {
          const p = await project(input.project), s = await site(p, input.site)
          let files = s.files
          if (input.remove) {
            check(uuid(input.remove) && files.some(f => f.id === input.remove), 'File unavailable', 404)
            files = files.filter(f => f.id !== input.remove)
            await q('DELETE FROM feasibility.file WHERE workspace_id=$1 AND id=$2', [w, input.remove])
          } else {
            check(files.length < 50, 'A site keeps up to 50 files')
            const [f] = await storeFiles(q, w, p.id, s.id, 'sponsor', user, [input.add], [], 1)
            check(f, 'Choose a file')
            files = [...files, {...f, by: person(user), date: today}]
            result = {id: f.id}
          }
          await q('UPDATE feasibility.site SET files=$4 WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, s.id, json(files)])
          await audit(q, w, p.id, user, source, op, s.id, {site: s.body.name, [input.remove ? 'removed' : 'added']: input.remove ? true : input.add?.name}); break
        }

        // Drafts only: once a questionnaire is sent it does not change. Validated against the scope (rules.mjs and
        // app/shared/questionnaire.js); files arrive as data URLs and are stored apart.
        case 'questionnaire.save': {
          const p = await project(input.project), raw = input.questionnaire ?? {}, id = raw.id || randomUUID()
          check(uuid(id), 'Invalid questionnaire')
          const was = await one(q, 'SELECT * FROM feasibility.questionnaire WHERE workspace_id=$1 AND project_id=$2 AND id=$3 FOR UPDATE', [w, p.id, id])
          check(!was?.sent_at, 'A sent questionnaire is not edited. Send a follow-up instead.', 409)
          if (was) check(request.revision === was.revision, 'This questionnaire changed. Reload before saving.', 409)
          const body = R.questionnaire({...raw, attachments: (raw.attachments ?? []).map(a => ({cda: a.cda})), cda: raw.cda ? {...raw.cda, files: []} : raw.cda}, p.body.scope)
          // A duplicate keeps the documents and CDA of the questionnaire it copies: any file already on this project's
          // questionnaires may be referenced by its id.
          const known = was ? [...was.body.attachments, ...(was.cda?.files ?? [])] : (await q('SELECT body,cda FROM feasibility.questionnaire WHERE workspace_id=$1 AND project_id=$2', [w, p.id])).flatMap(x => [...(x.body.attachments || []), ...(x.cda?.files || [])])
          const attachments = await storeFiles(q, w, p.id, null, 'sponsor', user, raw.attachments, known)
          const cda = body.cda && {...body.cda, files: await storeFiles(q, w, p.id, null, 'sponsor', user, raw.cda.files, known, 5)}
          const deadline = body.deadline ?? (was ? R.dayOf(was.deadline) : R.addDays(today, settings.weeks * 7))
          const stored = {title: body.title, instructions: body.instructions, sections: body.sections, attachments}
          if (was) await q('UPDATE feasibility.questionnaire SET body=$4,cda=$5,deadline=$6,revision=revision+1 WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, id, json(stored), cda && json(cda), deadline])
          else await q('INSERT INTO feasibility.questionnaire(workspace_id,project_id,id,body,cda,deadline) VALUES($1,$2,$3,$4,$5,$6)', [w, p.id, id, json(stored), cda && json(cda), deadline])
          await audit(q, w, p.id, user, source, was ? 'questionnaire.updated' : 'questionnaire.created', id, {title: body.title, questions: R.questions(body).length, cda: cda ? heldParts(cda) || 'in parallel' : null, deadline})
          result = {id, revision: was ? was.revision + 1 : 0, deadline}; break
        }
        case 'questionnaire.remove': {
          const p = await project(input.project); check(uuid(input.questionnaire), 'Invalid questionnaire')
          const gone = await one(q, 'DELETE FROM feasibility.questionnaire WHERE workspace_id=$1 AND project_id=$2 AND id=$3 AND sent_at IS NULL RETURNING body', [w, p.id, input.questionnaire])
          check(gone, 'Only an unsent draft can be deleted', 409)
          await audit(q, w, p.id, user, source, op, input.questionnaire, {title: gone.body.title}); break
        }
        // The send panel is the review step: sites, contacts, the deadline (confirmed) and the message. Each site
        // receives one questionnaire per project. Sites that carried a final CDA from another project start as Final
        // unless carryCda is false. Queues siteInvite and schedules the reminders.
        case 'questionnaire.send': {
          const p = await project(input.project, true), fq = await questionnaire(p, input.questionnaire)
          check(fq.body.sections.some(x => x.questions.length), 'Add at least one question before sending')
          check(Array.isArray(input.sites) && input.sites.length > 0 && input.sites.length <= 100, 'Choose 1 to 100 sites to send to')
          check(text(input.message, 10000), 'The message is too long')
          check(input.deadline !== undefined, 'Confirm the deadline (a date such as 2027-01-31)')
          const deadline = futureDate(input.deadline)
          const fqDeadline = R.dayOf(fq.deadline)
          // A questionnaire already sent keeps its deadline; a later date applies to the sites added now.
          const own = fq.sent_at && fqDeadline && deadline > fqDeadline ? deadline : null
          if (!fq.sent_at) { await q('UPDATE feasibility.questionnaire SET deadline=$4,sent_at=now() WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, fq.id, deadline]); fq.deadline = deadline }
          const seen = new Set()
          let carriedFinal = 0
          for (const x of input.sites) {
            check(x && uuid(x.site) && !seen.has(x.site), 'Invalid site'); seen.add(x.site)
            const s = await site(p, x.site)
            check(Array.isArray(x.contacts) && x.contacts.length > 0 && x.contacts.every(c => s.body.contacts.some(k => k.id === c)), 'Choose at least one contact at ' + s.body.name)
            check(!(await one(q, 'SELECT 1 FROM feasibility.recipient WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [w, p.id, s.id])), s.body.name + ' already has a questionnaire in this project', 409)
            const nonce = randomBytes(18).toString('base64url'), token = linkToken(secret, w, p.id, s.id, nonce)
            const carry = fq.cda && s.body.carried && input.carryCda !== false
            const cda = carry ? {carried: {project: s.body.carried.project, at: s.body.carried.at}, final: {at: now.toISOString(), by: person(user), note: 'Final CDA carried from ' + s.body.carried.project}} : {}
            if (carry) carriedFinal++
            const r = {nonce, token: hash(token), contacts: [...new Set(x.contacts)], deadline: own, sent_at: now.toISOString(), cda}
            await q('INSERT INTO feasibility.recipient(workspace_id,project_id,site_id,questionnaire_id,contacts,token,nonce,sent_by,sent_by_name,sent_at,deadline,cda) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,now(),$10,$11)',
              [w, p.id, s.id, fq.id, json(r.contacts), r.token, nonce, user.id, person(user), own, json(cda)])
            await mailContacts('siteInvite', p, s, r, fq, {message: input.message || ''})
            await schedule(p, s, r, fq)
          }
          await scheduleDeadline(p, fq, R.dayOf(fq.deadline))
          if (p.status === 'Scoping') await q("UPDATE feasibility.project SET status='Collecting' WHERE workspace_id=$1 AND id=$2", [w, p.id])
          await audit(q, w, p.id, user, source, op, fq.id, {title: fq.body.title, sites: [...seen], deadline: own ?? R.dayOf(fq.deadline), carriedFinal})
          result = {sent: seen.size, deadline: own ?? R.dayOf(fq.deadline), carriedFinal}; break
        }
        // A new deadline for everyone, or for one site. Reminders move with it; a site with a later deadline of its own
        // keeps it. email (default true) tells the sites without an answer.
        case 'questionnaire.extend': case 'questionnaire.reopen': {
          const p = await project(input.project, true), fq = await questionnaire(p, input.questionnaire)
          check(fq.sent_at, 'Send the questionnaire first; a draft’s deadline is saved with the draft', 409)
          const reopen = op === 'questionnaire.reopen'
          check(reopen ? fq.closed : !fq.closed, reopen ? 'This questionnaire is open; extend its deadline instead' : 'This questionnaire is closed. Reopen it with a new deadline.', 409)
          const to = futureDate(input.deadline, 'The new deadline'), previous = R.dayOf(fq.deadline)
          check(text(input.message, 10000), 'The message is too long')
          const email = input.email !== false
          let targets = []
          if (input.site) {
            check(!reopen, 'Reopen the questionnaire for every site')
            const s = await site(p, input.site), {r, state} = await recipient(p, s)
            check(r.questionnaire_id === fq.id, s.body.name + ' did not receive this questionnaire', 409)
            check(state === 'open', 'Only a site that has not answered can be given more time', 409)
            check(to > expiry(fq, r), 'The new deadline must be later than ' + day(expiry(fq, r)), 400)
            await q('UPDATE feasibility.recipient SET deadline=$4,extended_at=now() WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [w, p.id, s.id, to])
            targets = [s.id]
          } else {
            check(reopen || to > previous, 'The new deadline must be later than ' + day(previous))
            const closed = fq.closed
            await q('UPDATE feasibility.questionnaire SET deadline=$4,closed=NULL WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, fq.id, to])
            if (reopen) await q('UPDATE feasibility.recipient SET closed_at=NULL WHERE workspace_id=$1 AND project_id=$2 AND questionnaire_id=$3', [w, p.id, fq.id])
            // A site's own later deadline stays unless the new date is later.
            await q('UPDATE feasibility.recipient SET deadline=NULL WHERE workspace_id=$1 AND project_id=$2 AND questionnaire_id=$3 AND deadline<=$4::date', [w, p.id, fq.id, to])
            fq.deadline = to; fq.closed = null
            targets = (await outstanding(p, fq)).map(r => r.site_id)
            if (closed && !reopen) targets = []
            await scheduleDeadline(p, fq, to)
          }
          const ext = {at: now.toISOString(), by: person(user), from: previous, to, sites: input.site ? [input.site] : null, emailed: email, reopened: reopen || undefined}
          await q('UPDATE feasibility.questionnaire SET extensions=extensions||$4::jsonb WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, fq.id, json([ext])])
          let emailed = 0
          for (const sid of targets) {
            const s = await site(p, sid), {r, state, resp} = await recipient(p, s)
            if (state !== 'open') continue
            await schedule(p, s, r, fq)
            // Sites with a later deadline of their own are left out of the email.
            if (email && (input.site || expiry(fq, r) === to)) { await mailContacts('siteExtended', p, s, r, fq, {message: input.message || '', previous: day(previous), started: Boolean(resp)}); emailed++ }
            await q('UPDATE feasibility.site SET log=log||$4::jsonb WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, s.id, json([{id: randomUUID(), kind: 'Note', text: (reopen ? 'Questionnaire reopened, ' : 'Deadline extended ') + 'to ' + day(to), date: today, by: person(user), byId: user.id}])])
          }
          await audit(q, w, p.id, user, source, op, fq.id, {title: fq.body.title, from: previous, to, site: input.site || undefined, emailed})
          result = {deadline: to, emailed}; break
        }
        // Sites without an answer can no longer open it, their drafts are not shared, and they become No response.
        // Queued mail is dropped. email (default true) sends siteClosed.
        case 'questionnaire.close': {
          const p = await project(input.project, true), fq = await questionnaire(p, input.questionnaire)
          check(fq.sent_at, 'Only a sent questionnaire can be closed', 409)
          check(!fq.closed, 'This questionnaire is already closed', 409)
          check(text(input.message, 10000), 'The message is too long')
          const email = input.email !== false, open = await outstanding(p, fq)
          await q('UPDATE feasibility.questionnaire SET closed=$4 WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, fq.id, json({at: now.toISOString(), by: person(user), emailed: email})])
          await q("DELETE FROM feasibility.mail WHERE workspace_id=$1 AND project_id=$2 AND template='teamDeadline' AND sent_at IS NULL AND context->>'questionnaireId'=$3", [w, p.id, fq.id])
          for (const x of open) {
            await q('UPDATE feasibility.recipient SET closed_at=now() WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [w, p.id, x.site_id])
            await q('DELETE FROM feasibility.mail WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3 AND sent_at IS NULL', [w, p.id, x.site_id])
            const s = await site(p, x.site_id)
            if (email) await mailContacts('siteClosed', p, s, x, fq, {message: input.message || ''}, {token: false})
          }
          await audit(q, w, p.id, user, source, op, fq.id, {title: fq.body.title, closed: open.length, emailed: email ? open.length : 0})
          result = {closed: open.length}; break
        }
        // remind sends siteCdaReminder while the CDA is not final, otherwise siteReminder.
        case 'recipient.remind': {
          const p = await project(input.project), s = await site(p, input.site), {r, fq, resp, state} = await recipient(p, s)
          check(state === 'open', 'Only a site that has not answered can be reminded', 409); check(text(input.message, 10000), 'The message is too long')
          const cdaReminder = fq.cda && cdaStatusOf(fq, r) !== 'Final'
          await mailContacts(cdaReminder ? 'siteCdaReminder' : 'siteReminder', p, s, r, fq, {message: input.message || '', started: Boolean(resp)})
          await q('UPDATE feasibility.recipient SET reminded_at=now(),cda=CASE WHEN $4 THEN cda||jsonb_build_object(\'reminded\',now()) ELSE cda END WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [w, p.id, s.id, Boolean(cdaReminder)])
          await audit(q, w, p.id, user, source, op, s.id, {site: s.body.name, cda: Boolean(cdaReminder)}); break
        }
        case 'recipient.deactivate': {
          const p = await project(input.project), s = await site(p, input.site), {r, fq, state} = await recipient(p, s)
          check(['open', 'declined'].includes(state), 'This questionnaire cannot be deactivated', 409); check(text(input.message, 10000), 'The message is too long')
          await q('UPDATE feasibility.recipient SET deactivated_at=now() WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [w, p.id, s.id])
          await q('DELETE FROM feasibility.mail WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3 AND sent_at IS NULL', [w, p.id, s.id])
          await mailContacts('siteDeactivated', p, s, r, fq, {message: input.message || ''}, {token: false})
          await audit(q, w, p.id, user, source, op, s.id, {site: s.body.name}); break
        }
        // Reopens a declined or deactivated questionnaire with a new link. It keeps the deadline, or gives two weeks when
        // less than one is left; the CDA status and the site's draft are kept.
        case 'recipient.resend': {
          const p = await project(input.project), s = await site(p, input.site), {r, fq, state} = await recipient(p, s)
          check(['declined', 'deactivated'].includes(state), 'Only a declined or deactivated questionnaire can be resent', 409)
          check(!fq.closed, 'This questionnaire is closed. Reopen it first.', 409)
          check(text(input.message, 10000), 'The message is too long')
          const current = expiry(fq, r), deadline = current && current >= R.addDays(today, 7) ? null : R.addDays(today, 14)
          const nonce = randomBytes(18).toString('base64url'), token = hash(linkToken(secret, w, p.id, s.id, nonce))
          const next = {...r, nonce, token, deadline: deadline ?? r.deadline, declined_at: null, deactivated_at: null}
          await q('UPDATE feasibility.recipient SET token=$4,nonce=$5,deadline=$6,resent_at=now(),declined_at=NULL,decline_reason=NULL,deactivated_at=NULL WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [w, p.id, s.id, token, nonce, deadline ?? r.deadline])
          await mailContacts('siteResend', p, s, next, fq, {message: input.message || ''})
          await schedule(p, s, next, fq)
          await audit(q, w, p.id, user, source, op, s.id, {site: s.body.name, was: state, deadline: expiry(fq, next)}); result = {deadline: expiry(fq, next)}; break
        }
        // Only a person on the sponsor's team marks a CDA final or undoes it. The panel sources ("… workspace") are the
        // person clicking, so they may; a tool call (Claude, ChatGPT) may not. email: siteCdaFinal when something waited;
        // extendTo: that site's deadline.
        case 'cda.final': case 'cda.undo': {
          check(!ASSISTANTS.includes(source), PERSON_ONLY, 403)
          const p = await project(input.project), s = await site(p, input.site), {r, fq, state} = await recipient(p, s)
          check(fq.cda, fq.body.title + ' has no CDA', 409)
          const c = {...(r.cda || {})}
          if (op === 'cda.undo') {
            check(c.final, 'This CDA is not final', 409)
            delete c.final
            await q('UPDATE feasibility.recipient SET cda=$4 WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [w, p.id, s.id, json(c)])
            await schedule(p, s, {...r, cda: c}, fq)
            await audit(q, w, p.id, user, source, op, s.id, {site: s.body.name, status: ST.cdaStatus(true, c)}); result = {status: ST.cdaStatus(true, c)}; break
          }
          check(!c.final, 'This CDA is already final', 409)
          check(text(input.note, 1000) && text(input.message, 10000), 'The note is too long')
          const waited = heldParts(fq.cda)
          check(!input.email || waited, 'Nothing waited for this CDA, so there is no email to send', 400)
          check(!input.email || state === 'open', 'The site has already answered or can no longer open the questionnaire', 409)
          c.final = {at: now.toISOString(), by: person(user), byId: user.id, note: String(input.note || '').trim()}
          await q('UPDATE feasibility.recipient SET cda=$4 WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [w, p.id, s.id, json(c)])
          const next = {...r, cda: c}
          if (input.extendTo) {
            check(state === 'open', 'Only a site that has not answered can be given more time', 409)
            const to = futureDate(input.extendTo, 'The new deadline')
            check(to > expiry(fq, r), 'The new deadline must be later than ' + day(expiry(fq, r)))
            await q('UPDATE feasibility.recipient SET deadline=$4,extended_at=now() WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [w, p.id, s.id, to])
            await q('UPDATE feasibility.questionnaire SET extensions=extensions||$4::jsonb WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, fq.id, json([{at: now.toISOString(), by: person(user), from: expiry(fq, r), to, sites: [s.id], emailed: Boolean(input.email), cda: true}])])
            next.deadline = to
          }
          await schedule(p, s, next, fq)
          if (input.email) await mailContacts('siteCdaFinal', p, s, next, fq, {message: input.message || ''})
          await audit(q, w, p.id, user, source, op, s.id, {site: s.body.name, note: c.final.note || undefined, emailed: Boolean(input.email), extendedTo: next.deadline !== r.deadline ? next.deadline : undefined})
          result = {status: 'Final', deadline: expiry(fq, next)}; break
        }
        // The sponsor uploads a signed copy received another way; the status becomes Returned.
        case 'cda.upload': {
          const p = await project(input.project), s = await site(p, input.site), {r, fq} = await recipient(p, s)
          check(fq.cda, fq.body.title + ' has no CDA', 409)
          const [f] = await storeFiles(q, w, p.id, s.id, 'sponsor', user, [input.file], [], 1)
          check(f, 'Choose the signed CDA')
          const c = {...(r.cda || {}), returned: {at: now.toISOString(), by: person(user), side: 'sponsor', file: f}}
          await q('UPDATE feasibility.recipient SET cda=$4 WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [w, p.id, s.id, json(c)])
          await schedule(p, s, {...r, cda: c}, fq)
          await audit(q, w, p.id, user, source, op, s.id, {site: s.body.name, file: f.name}); result = {status: ST.cdaStatus(true, c), file: f.id}; break
        }
        // Answers and follow-ups go to one site at a time; there is no send-to-all.
        case 'question.answer': {
          const p = await project(input.project), s = await site(p, input.site), {r, fq, state} = await recipient(p, s)
          check(uuid(input.question) && title(input.text, 10000), 'Write an answer first')
          check(!['deactivated', 'closed'].includes(state), 'This questionnaire is ' + state + ' for ' + s.body.name, 409)
          const qn = await one(q, "SELECT * FROM feasibility.message WHERE id=$1 AND workspace_id=$2 AND project_id=$3 AND site_id=$4 AND kind='question' FOR UPDATE", [input.question, w, p.id, s.id])
          check(qn, 'Question unavailable', 404); check(!qn.answer, 'This question is already answered', 409)
          const files = await storeFiles(q, w, p.id, s.id, 'sponsor', user, input.files)
          await q('UPDATE feasibility.message SET answer=$2,answer_files=$3,answer_user=$4,answer_name=$5,answer_at=now() WHERE id=$1', [qn.id, input.text.trim(), json(files), user.id, person(user)])
          await mail(p, {template: 'siteAnswer', to: qn.by_email, project: p.id, site: s.id, token: r.token,
            context: {...siteCtx(p, s, r, fq, {firstName: first(qn.by_name)}), question: qn.body, asked: qn.by_name, answer: input.text.trim()}})
          await audit(q, w, p.id, user, source, op, qn.id, {site: s.body.name, question: qn.body}); break
        }
        case 'followup.send': {
          const p = await project(input.project), s = await site(p, input.site), {r, fq, state} = await recipient(p, s)
          check(state === 'submitted', 'Follow-ups go to sites that have submitted', 409); check(title(input.text, 10000), 'Write a follow-up first')
          const id = randomUUID(), files = await storeFiles(q, w, p.id, s.id, 'sponsor', user, input.files)
          await q("INSERT INTO feasibility.message(id,workspace_id,project_id,site_id,kind,body,files,by_user,by_name,by_email) VALUES($1,$2,$3,$4,'followup',$5,$6,$7,$8,$9)", [id, w, p.id, s.id, input.text.trim(), json(files), user.id, person(user), user.email])
          await mailContacts('siteFollowUp', p, s, r, fq, {question: input.text.trim()})
          await audit(q, w, p.id, user, source, op, id, {site: s.body.name, text: input.text.trim()}); result = {id}; break
        }

        // Only for submitted responses. A rating an assistant saves keeps draft_by until a person saves it again.
        case 'rating.save': {
          const p = await project(input.project), s = await site(p, input.site), {state} = await recipient(p, s)
          check(state === 'submitted', 'Assess a response after it is submitted', 409)
          const criterion = input.criterion
          check(criterion === 'overall' || p.body.scope.criteria.some(c => c.id === criterion), 'Unknown criterion; use the scope’s assessment criteria or overall')
          check(input.rating === null || R.RATINGS.includes(input.rating), 'The rating is one of ' + R.RATINGS.join(', ')); check(text(input.comment, 4000), 'The comment is too long')
          if (input.rating === null) await q('DELETE FROM feasibility.rating WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3 AND criterion=$4', [w, p.id, s.id, criterion])
          else await q(`INSERT INTO feasibility.rating(workspace_id,project_id,site_id,criterion,rating,comment,by_user,by_name,draft_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)
            ON CONFLICT(workspace_id,project_id,site_id,criterion) DO UPDATE SET rating=excluded.rating,comment=excluded.comment,by_user=excluded.by_user,by_name=excluded.by_name,draft_by=excluded.draft_by,at=now()`,
            [w, p.id, s.id, criterion, input.rating, input.comment || '', user.id, person(user), ASSISTANTS.includes(source) ? source : null])
          await audit(q, w, p.id, user, source, op, s.id, {site: s.body.name, criterion, rating: input.rating, comment: input.comment || '', draft: ASSISTANTS.includes(source) || undefined}); break
        }
        // The selection's rationale and approver. Selected sites are their stages; notices go through selection.notice.
        case 'selection.save': {
          const p = await project(input.project, true)
          check(text(input.rationale, 10000) && text(input.approver, 240), 'Invalid selection')
          await q(`INSERT INTO feasibility.selection(workspace_id,project_id,rationale,approver,by_user,by_name) VALUES($1,$2,$3,$4,$5,$6)
            ON CONFLICT(workspace_id,project_id) DO UPDATE SET rationale=excluded.rationale,approver=excluded.approver,by_user=excluded.by_user,by_name=excluded.by_name,decided_at=now()`,
            [w, p.id, input.rationale || '', input.approver || '', user.id, person(user)])
          await q("UPDATE feasibility.project SET status='Sites selected' WHERE workspace_id=$1 AND id=$2", [w, p.id])
          await audit(q, w, p.id, user, source, op, p.id, {rationale: input.rationale || '', approver: input.approver || ''}); break
        }
        // siteSelected, siteBackup or siteNotSelected to the sites the user ticked: each site gets the notice of its stage.
        case 'selection.notice': {
          const p = await project(input.project)
          check(Array.isArray(input.notices) && input.notices.length > 0 && input.notices.length <= 100 && input.notices.every(n => n && uuid(n.site) && text(n.message, 10000)), 'Tick the sites to notify')
          const snap = await readProject(q, w, p.id)
          for (const n of input.notices) {
            const s = await site(p, n.site), stage = ST.ofSnapshot(snap, {id: s.id, stage: s.stage})
            check(ST.NOTICE_STAGES.includes(stage), s.body.name + ' is ' + stage + '; notices go to Selected, Backup and Not selected sites', 409)
            await sendNotice(p, s, stage, n.message)
          }
          result = {sent: input.notices.length}; break
        }
        case 'view.save': {
          const p = await project(input.project), v = input.view ?? {}
          check(plan === 'premium' || p.example, 'Custom views are not included in this workspace’s plan, except in the example project.', 402)
          check(title(v.title, 120) && text(v.summary, 300) && V.KINDS.includes(v.kind ?? 'Table') && ['live', 'static', 'interactive'].includes(v.renderer),
            'A view needs a title (up to 120 characters), a one-line summary, a kind (' + V.KINDS.join(', ') + ') and a renderer (live, static or interactive)')
          check(!/^projection$/i.test(v.title.trim()), 'Projection is the app’s built-in view; give this view another title')
          let query = null, presentation = ''
          if (v.renderer === 'live') {
            check(!v.presentation, 'A live view saves a query, not HTML')
            query = R.checked(() => V.checkQuery(v.query))
          } else {
            const bad = V.checkMarkup(v.presentation); check(!bad, bad); presentation = v.presentation
            if (v.query != null) query = R.checked(() => V.checkQuery(v.query))
          }
          const digest = viewHash(v.renderer, query, presentation)
          let id = v.id, version = 1
          if (id) {
            check(uuid(id) && Number.isInteger(v.version), 'Revise a view with its id and version')
            const row = await one(q, `UPDATE feasibility.view SET title=$4,summary=$5,kind=$6,renderer=$7,query=$8,presentation=$9,hash=$10,state='{}',version=version+1,updated_at=now()
              WHERE workspace_id=$1 AND project_id=$2 AND id=$3 AND version=$11 RETURNING version`, [w, p.id, id, v.title.trim(), v.summary || '', v.kind ?? 'Table', v.renderer, query && json(query), presentation, digest, v.version])
            check(row, 'This view changed since you read it; read it again before revising', 409); version = row.version
          } else {
            id = randomUUID()
            await q('INSERT INTO feasibility.view(workspace_id,project_id,id,title,summary,kind,renderer,query,presentation,hash,author_id,author_name,source) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)',
              [w, p.id, id, v.title.trim(), v.summary || '', v.kind ?? 'Table', v.renderer, query && json(query), presentation, digest, user.id, person(user), source])
          }
          // Verify after save: what is stored is what was sent.
          const saved = await one(q, 'SELECT renderer,query,presentation,hash FROM feasibility.view WHERE workspace_id=$1 AND id=$2', [w, id])
          check(saved.hash === digest && viewHash(saved.renderer, saved.query, saved.presentation) === digest, 'The view could not be verified after saving', 500)
          await audit(q, w, p.id, user, source, v.id ? 'view.updated' : 'view.created', id, {title: v.title.trim(), renderer: v.renderer}); result = {id, version, hash: digest}; break
        }
        // Values of an interactive view's controls, shared by the team.
        case 'view.state': {
          const p = await project(input.project), st = input.state
          check(uuid(input.view) && Number.isInteger(input.version), 'Invalid view')
          check(st && typeof st === 'object' && !Array.isArray(st) && Object.keys(st).length <= 300 && json(st).length <= 24000 &&
            Object.entries(st).every(([k, x]) => key(k) && ['string', 'number', 'boolean'].includes(typeof x)), 'Invalid control values')
          const row = await one(q, "UPDATE feasibility.view SET state=$5,version=version+1,updated_at=now() WHERE workspace_id=$1 AND project_id=$2 AND id=$3 AND version=$4 AND renderer='interactive' RETURNING version,title",
            [w, p.id, input.view, input.version, json(st)])
          check(row, 'This view changed; reopen it before saving', 409)
          await audit(q, w, p.id, user, source, op, input.view, {title: row.title}); result = {id: input.view, version: row.version}; break
        }
        case 'view.remove': {
          const p = await project(input.project)
          check(uuid(input.view), 'Invalid view')
          const v = await one(q, 'SELECT title,author_id FROM feasibility.view WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [w, p.id, input.view])
          check(v, 'View unavailable', 404)
          check(m.role === 'owner' || v.author_id === user.id || p.owner_id === user.id, 'Only its author, the project owner or the workspace owner can delete a view', 403)
          await q('DELETE FROM feasibility.view WHERE workspace_id=$1 AND id=$2', [w, input.view])
          await audit(q, w, p.id, user, source, op, input.view, {title: v.title}); break
        }

        case 'team.invite': {
          check(plan === 'premium', 'Team members are not included in this workspace’s plan', 402)
          const email = String(input.email ?? '').trim().toLowerCase()
          check(R.email(email) && ['editor', 'reader'].includes(input.role), 'Enter an email and role')
          check(!(await one(q, 'SELECT 1 FROM feasibility.member WHERE workspace_id=$1 AND email=$2', [w, email])), 'Already a member', 409)
          await q('DELETE FROM feasibility.invitation WHERE workspace_id=$1 AND email=$2', [w, email])
          const token = randomBytes(32).toString('base64url'), id = randomUUID(), expires = new Date(Date.now() + 7 * 86400000)
          await q('INSERT INTO feasibility.invitation VALUES($1,$2,$3,$4,$5,$6)', [id, w, email, input.role, hash(token), expires])
          await queueMail(q, w, {template: 'teamInvite', to: email, invitation: id, dedupe: 'invite:' + id,
            context: {...sender, org: m.org_name, role: input.role === 'editor' ? 'Editor' : 'Read only', expires: day(expires), link: origin + '/?invite=' + token}})
          await audit(q, w, null, user, source, op, id, {email, role: input.role}); result = {id}; break
        }
        case 'team.revoke':
          check(uuid(input.id), 'Invalid invitation')
          await q('DELETE FROM feasibility.invitation WHERE workspace_id=$1 AND id=$2', [w, input.id]); await audit(q, w, null, user, source, op, input.id); break
        case 'team.member': {
          check(['editor', 'reader', 'remove'].includes(input.role), 'Invalid role')
          const target = await one(q, 'SELECT role FROM feasibility.member WHERE workspace_id=$1 AND user_id=$2', [w, input.user])
          check(target && target.role !== 'owner', 'Select an invited member')
          if (input.role === 'remove') await q('DELETE FROM feasibility.member WHERE workspace_id=$1 AND user_id=$2', [w, input.user])
          else await q('UPDATE feasibility.member SET role=$3 WHERE workspace_id=$1 AND user_id=$2', [w, input.user, input.role])
          await audit(q, w, null, user, source, op, input.user, {before: target.role, after: input.role}); break
        }
        default: check(false, 'Unknown operation')
      }
      await q('INSERT INTO feasibility.receipt VALUES($1,$2,$3,$4,$5)', [w, user.id, request.requestId, fingerprint, json(result)])
      return result
    })
  }
}

// Everything the project pages need, in one read. The client computes Overview, the activity, the stages and the
// status columns from these records, as the prototype does. Timestamps are ISO text and deadlines are dates, whatever
// the database driver returns. Each site carries its current stage (app/shared/stages.js) for tools and views.
const sequence = async fns => { const out = []; for (const f of fns) out.push(await f()); return out }
export async function readProject(q, w, id) {
  const p = await one(q, 'SELECT * FROM feasibility.project WHERE workspace_id=$1 AND id=$2', [w, id])
  const where = [w, id]
  const [sites, questionnaires, recipients, responses, messages, ratings, selection, files, views] = await sequence([
    () => q('SELECT id,body,stage,stage_note,checklist,files,comments,log,qualified,notice,created_at FROM feasibility.site WHERE workspace_id=$1 AND project_id=$2 ORDER BY (body->>\'rank\')::int NULLS LAST,created_at,body->>\'name\'', where),
    () => q('SELECT id,body,cda,deadline,closed,extensions,revision,created_at,sent_at FROM feasibility.questionnaire WHERE workspace_id=$1 AND project_id=$2 ORDER BY created_at,id', where),
    () => q('SELECT site_id,questionnaire_id,contacts,sent_by_name,sent_at,deadline,extended_at,opened_at,reminded_at,resent_at,declined_at,decline_reason,deactivated_at,closed_at,cda,colleagues FROM feasibility.recipient WHERE workspace_id=$1 AND project_id=$2', where),
    () => q('SELECT site_id,questionnaire_id,answers,comments,files,started_at,submitted_at,submitted_by_name,late FROM feasibility.response WHERE workspace_id=$1 AND project_id=$2', where),
    () => q('SELECT id,site_id,kind,body,files,by_name,at,answer,answer_files,answer_name,answer_at FROM feasibility.message WHERE workspace_id=$1 AND project_id=$2 ORDER BY at,id', where),
    () => q('SELECT site_id,criterion,rating,comment,by_name,draft_by,at FROM feasibility.rating WHERE workspace_id=$1 AND project_id=$2', where),
    () => q('SELECT rationale,approver,by_name,decided_at FROM feasibility.selection WHERE workspace_id=$1 AND project_id=$2', where),
    () => q('SELECT id,site_id,side,name,size FROM feasibility.file WHERE workspace_id=$1 AND project_id=$2', where),
    () => q('SELECT id,title,summary,kind,renderer,query,presentation,state,version,author_id,author_name,source,created_at,updated_at FROM feasibility.view WHERE workspace_id=$1 AND project_id=$2 ORDER BY created_at DESC,id', where),
  ])
  const now = new Date()
  const fqs = questionnaires.map(r => ({id: r.id, ...r.body, cda: r.cda ?? null, deadline: R.dayOf(r.deadline), closed: r.closed ?? null, extensions: r.extensions, revision: r.revision, created: ts(r.created_at), sent: ts(r.sent_at)}))
  const resps = responses.map(r => ({...r, started_at: ts(r.started_at), submitted_at: ts(r.submitted_at)}))
  const snap = {
    project: {id: p.id, name: p.name, status: p.status, owner: p.owner_name, ownerId: p.owner_id, created: ts(p.created_at), revision: p.revision, example: p.example, archived: ts(p.archived_at), archivedBy: p.archived_by || undefined, ...p.body},
    sites: sites.map(s => ({id: s.id, ...s.body, stage: s.stage ?? null, stage_note: s.stage_note ?? null, checklist: s.checklist, files: s.files, comments: s.comments, log: s.log, qualified: s.qualified ?? null, notice: s.notice || {}, created: ts(s.created_at)})),
    questionnaires: fqs,
    recipients: recipients.map(r => {
      const fq = fqs.find(x => x.id === r.questionnaire_id), resp = resps.find(s => s.site_id === r.site_id), exp = expiry(fq, r)
      const state = recipientState(r, resp, fq)
      return {site_id: r.site_id, questionnaire_id: r.questionnaire_id, contacts: r.contacts, sent_by_name: r.sent_by_name, sent_at: ts(r.sent_at), deadline: R.dayOf(r.deadline), expiry: exp,
        past: state === 'open' && R.past(exp, now), extended_at: ts(r.extended_at), opened_at: ts(r.opened_at), reminded_at: ts(r.reminded_at), resent_at: ts(r.resent_at),
        declined_at: ts(r.declined_at), decline_reason: r.decline_reason, deactivated_at: ts(r.deactivated_at), closed_at: ts(r.closed_at), cda: r.cda || {}, colleagues: r.colleagues,
        state, cda_status: ST.cdaStatus(Boolean(fq?.cda), r.cda || {})}
    }),
    responses: resps,
    messages: messages.map(x => ({...x, at: ts(x.at), answer_at: ts(x.answer_at)})),
    ratings: ratings.map(x => ({...x, at: ts(x.at)})),
    selection: selection[0] ? {...selection[0], decided_at: ts(selection[0].decided_at)} : null,
    files, views: views.map(v => ({...v, created_at: ts(v.created_at), updated_at: ts(v.updated_at)})),
  }
  for (const s of snap.sites) s.current_stage = ST.ofSnapshot(snap, s)
  return snap
}

async function accept(q, u, input, source) {
  check(typeof input.token === 'string' && /^[\w-]{43}$/.test(input.token), 'Invalid invitation')
  const lookup = await one(q, 'SELECT workspace_id FROM feasibility.invitation WHERE digest=$1', [hash(input.token)])
  if (!lookup) {
    const receipt = await one(q, 'SELECT workspace_id FROM feasibility.accepted_invitation WHERE digest=$1 AND user_id=$2 AND expires>now()', [hash(input.token), u.id])
    check(receipt, 'Invitation expired or revoked', 410)
    await membership(q, receipt.workspace_id, u); return {workspace: receipt.workspace_id}
  }
  const w = lookup.workspace_id, m = await one(q, 'SELECT * FROM feasibility.workspace WHERE id=$1 FOR UPDATE', [w])
  check(paidPlan(m) === 'premium', 'Team members are not included in this workspace’s plan', 402)
  const inv = await one(q, 'DELETE FROM feasibility.invitation WHERE digest=$1 AND lower(email)=lower($2) AND expires>now() RETURNING *', [hash(input.token), u.email])
  check(inv, 'Sign in with the invited email or request a fresh invitation', 403)
  await q('INSERT INTO feasibility.member(workspace_id,user_id,email,display_name,role) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING', [w, u.id, u.email.toLowerCase(), person(u), inv.role])
  await q('INSERT INTO feasibility.accepted_invitation VALUES($1,$2,$3,$4)', [hash(input.token), w, u.id, inv.expires])
  await audit(q, w, null, u, source, 'team.join', u.id, {role: inv.role}); return {workspace: w}
}
