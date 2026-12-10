// Outbox delivery. Rows are written by store.mjs and respond.mjs in the transaction that causes
// them; this sends due rows, rechecking at send time what may have changed since:
// - team emails: the member still belongs to the workspace (Premium for non-owners) and has
//   not switched the category off in Settings › Notifications;
// - invitations: Premium and the invitation still pending;
// - site emails with a link: the questionnaire has not been resent (new link), deactivated or closed since;
// - scheduled reminders: also Premium, the site has not submitted, declined, been deactivated or been closed out, the
//   deadline they were written for has not passed, and a CDA reminder only while the CDA is neither returned nor final;
// - the deadline-passed notice: the questionnaire is not closed, its deadline has not moved, and sites have not
//   answered (the list is worked out now);
// - the weekly summary: worked out now, and dropped when there is nothing to report.
// The provider idempotency key ties an accepted email to its outbox row, so a retry after a
// crash cannot send twice. Copied from TrialAgents Outsource.
import '../shared/emails.js'
import '../shared/stages.js'
import {paidPlan, recipientState, expiry, readProject, day} from './store.mjs'
import {today as todayOf, addDays} from './rules.mjs'
export const EMAILS = globalThis.FEASIBILITY_EMAILS
const ST = globalThis.FEASIBILITY_STAGES
export const LOGO = 'https://intel.trialagents.com/trialagents-mark-black.png'
export const ADDRESS = 'feasibility@trialagents.com'

export async function deliverMail(db, send, {limit = 25, logo = LOGO, now = () => new Date()} = {}) {
  let sent = 0
  for (let i = 0; i < limit; i++) {
    const found = await db.transaction(async q => {
      const [job] = await q(`SELECT j.*,w.plan,w.paid_until,w.suspended FROM feasibility.mail j JOIN feasibility.workspace w ON w.id=j.workspace_id
        WHERE j.sent_at IS NULL AND j.due_at<=now() ORDER BY j.due_at,j.id LIMIT 1 FOR UPDATE OF j SKIP LOCKED`, [])
      if (!job) return false
      const plan = paidPlan(job), t = EMAILS.T[job.template]
      let allowed = Boolean(t), context = job.context
      const [project] = job.project_id ? await q('SELECT example,archived_at,name,owner_id FROM feasibility.project WHERE workspace_id=$1 AND id=$2', [job.workspace_id, job.project_id]) : [null]
      // The example project never emails anyone, and nothing goes out for a deleted or archived project.
      if (job.project_id && (!project || project.example || project.archived_at)) allowed = false
      if (allowed && job.invitation_id) {
        allowed = plan === 'premium' && (await q('SELECT 1 FROM feasibility.invitation WHERE id=$1 AND expires>now()', [job.invitation_id])).length > 0
      } else if (allowed && job.user_id) {
        const [member] = await q('SELECT role,preferences FROM feasibility.member WHERE workspace_id=$1 AND user_id=$2', [job.workspace_id, job.user_id])
        allowed = Boolean(member) && (member.role === 'owner' || plan === 'premium') && (!job.category || member.preferences[job.category] !== false)
      }
      if (allowed && job.template === 'teamDeadline') {
        const [fq] = await q('SELECT * FROM feasibility.questionnaire WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [job.workspace_id, job.project_id, context.questionnaireId])
        allowed = Boolean(fq) && !fq.closed && String(fq.deadline).slice(0, 10) === context.deadline
        if (allowed) {
          const s = await readProject(q, job.workspace_id, job.project_id), recs = s.recipients.filter(r => r.questionnaire_id === fq.id)
          const open = recs.filter(r => r.state === 'open'), name = id => s.sites.find(x => x.id === id)?.name
          allowed = open.length > 0
          context = {...context, outstanding: open.map(r => name(r.site_id)), answered: recs.filter(r => r.state === 'submitted').length + ' of ' + recs.length + ' sites'}
        }
      }
      if (allowed && job.template === 'teamWeekly') {
        context = {...context, items: await weeklyItems(q, job.workspace_id, job.user_id)}
        allowed = context.items.length > 0
      }
      if (allowed && job.token) {
        const [r] = await q('SELECT * FROM feasibility.recipient WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [job.workspace_id, job.project_id, job.site_id])
        const [resp] = r ? await q('SELECT submitted_at FROM feasibility.response WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [job.workspace_id, job.project_id, job.site_id]) : []
        const [fq] = r ? await q('SELECT deadline,closed,cda FROM feasibility.questionnaire WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [job.workspace_id, job.project_id, r.questionnaire_id]) : []
        allowed = Boolean(r) && r.token === job.token && !r.deactivated_at && !r.closed_at && !fq?.closed
        if (allowed && context.automatic) {
          allowed = plan === 'premium' && recipientState(r, resp, fq) === 'open' && expiry(fq, r) >= todayOf(now())
          if (job.template === 'siteCdaReminder') allowed = allowed && ['Sent', 'Downloaded'].includes(ST.cdaStatus(Boolean(fq.cda), r.cda || {}))
          if (job.template === 'siteReminder') context = {...context, openUntil: day(expiry(fq, r)), cdaPending: Boolean(fq.cda) && ST.cdaStatus(true, r.cda || {}) !== 'Final'}
        }
      }
      if (!allowed) { await q('DELETE FROM feasibility.mail WHERE id=$1', [job.id]); return true }
      const m = EMAILS.render(job.template, context, logo)
      try {
        await send({id: job.id, to: job.recipient, from: m.from, replyTo: m.replyTo, subject: m.subject, html: m.html, text: m.text})
        // The link and message are not kept once sent; the audit row records what went where.
        await q("UPDATE feasibility.mail SET sent_at=now(),context='{}' WHERE id=$1", [job.id])
        await q(`INSERT INTO feasibility.audit(workspace_id,project_id,actor,actor_name,source,action,target,details) VALUES($1,$2,'system','TrialAgents','email','email.sent',$3,$4)`,
          [job.workspace_id, job.project_id, job.site_id ?? job.user_id ?? job.recipient, JSON.stringify({template: job.template, to: job.recipient, subject: m.subject, audience: t.audience, automatic: Boolean(context.automatic) || undefined})])
        if (job.site_id && context.automatic) await q('UPDATE feasibility.recipient SET reminded_at=now() WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [job.workspace_id, job.project_id, job.site_id])
        sent++
      } catch {
        await q("UPDATE feasibility.mail SET attempts=attempts+1,due_at=now()+least(3600,30*(attempts+1))*interval '1 second' WHERE id=$1", [job.id])
      }
      return true
    })
    if (!found) break
  }
  return sent
}

// The weekly summary of one member: for each project they own, responses to assess, signed CDAs to confirm and open
// site questions.
async function weeklyItems(q, w, userId) {
  const projects = await q('SELECT id,name FROM feasibility.project WHERE workspace_id=$1 AND owner_id=$2 AND NOT example AND archived_at IS NULL ORDER BY name', [w, userId])
  const items = []
  for (const p of projects) {
    const s = await readProject(q, w, p.id), crit = (s.project.scope.criteria || []).map(c => c.id)
    const toAssess = s.responses.filter(r => r.submitted_at && [...crit, 'overall'].some(c => !s.ratings.some(x => x.site_id === r.site_id && x.criterion === c && !x.draft_by))).length
    const cdas = s.recipients.filter(r => r.cda_status === 'Returned' && r.state === 'open').length
    const questions = s.messages.filter(m => m.kind === 'question' && !m.answer).length
    const rows = [['Responses to assess', toAssess], ['Signed CDAs to confirm', cdas], ['Open site questions', questions]].filter(([, n]) => n).map(([k, n]) => [k, String(n)])
    if (rows.length) items.push([p.name, rows])
  }
  return items
}

// Queues next Monday's weekly summary (08:00 UTC) for every member who turned it on. Run hourly by the worker; the
// dedupe key weekly:<workspace>:<member>:<week> makes it idempotent.
export async function scheduleWeekly(db, {origin = 'https://feasibility.trialagents.com', now = new Date()} = {}) {
  const t = todayOf(now), dow = new Date(t + 'T00:00:00Z').getUTCDay(), monday = addDays(t, ((8 - dow) % 7) || 7)
  return db.transaction(async q => {
    const rows = await q(`SELECT m.workspace_id,m.user_id,m.email,m.display_name,m.role,w.org_name,w.plan,w.paid_until,w.suspended FROM feasibility.member m JOIN feasibility.workspace w ON w.id=m.workspace_id
      WHERE (m.preferences->>'weekly')='true'`, [])
    let queued = 0
    for (const r of rows) {
      if (r.role !== 'owner' && paidPlan(r) !== 'premium') continue
      const res = await q(`INSERT INTO feasibility.mail(id,workspace_id,template,recipient,context,dedupe,category,user_id,due_at) VALUES(gen_random_uuid(),$1,'teamWeekly',$2,$3,$4,'weekly',$5,$6::timestamptz) ON CONFLICT(dedupe) DO NOTHING RETURNING id`,
        [r.workspace_id, r.email, JSON.stringify({org: r.org_name || r.display_name, user: r.display_name, items: [], link: origin + '/?workspace=' + r.workspace_id, automatic: true}), 'weekly:' + r.workspace_id + ':' + r.user_id + ':' + monday, r.user_id, monday + 'T08:00:00Z'])
      queued += res.length
    }
    return queued
  })
}

// Resend API sender. Called by the worker; the API key comes from the deployment's environment.
// `from` is the deployment's verified sender (AUTH_FROM_EMAIL, as Intel, Pipeline, CTIS and Outsource use, e.g.
// "TrialAgents <hello@trialagents.com>"): its address replaces the default one and the email keeps its
// "<organization> via TrialAgents" display name. No new sender variable.
export function resendSender({apiKey, from, fetch = globalThis.fetch}) {
  const address = from && (/<([^<>\s]+@[^<>\s]+)>/.exec(from)?.[1] || (/^[^<>\s"]+@[^<>\s"]+$/.test(from.trim()) ? from.trim() : null))
  const sender = f => address ? f.replace(/<[^<>]*>\s*$/, '<' + address + '>') : f
  return async mail => {
    const response = await fetch('https://api.resend.com/emails', {method: 'POST',
      headers: {Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json', 'Idempotency-Key': 'feasibility/' + mail.id},
      body: JSON.stringify({from: sender(mail.from), to: [mail.to], reply_to: mail.replyTo || undefined, subject: mail.subject, html: mail.html, text: mail.text}), signal: AbortSignal.timeout(10000)})
    if (!response.ok) throw new Error('Email provider returned ' + response.status)
  }
}
