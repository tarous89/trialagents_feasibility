// The site side. A site contact opens the emailed link (/r/<token>) and signs in with a TrialAgents account using an
// email the questionnaire was sent to, or a colleague's email a contact added. The token finds the questionnaire; the
// sign-in proves the person is one of its contacts or colleagues. Neither is enough alone.
// Copied from TrialAgents Outsource's vendor side. What waits for the CDA is removed here, on the server, not hidden in
// the page: before the CDA is final, `open` returns no held overview, documents or questions.
import {randomUUID} from 'node:crypto'
import * as R from './rules.mjs'
import {audit, queueMail, person, recipientState, expiry, heldParts, day, hash, plural} from './store.mjs'
const {check, uuid, title, text, QN, ST} = R
const json = JSON.stringify
const one = async (q, s, p) => (await q(s, p))[0]
const first = name => String(name || '').trim().split(/\s+/)[0] || ''

const writeOps = new Set(['save', 'submit', 'decline', 'ask', 'reply', 'cda.upload', 'colleague.add'])

export function respond(db, {origin = 'https://feasibility.trialagents.com'} = {}) {
  const appLink = (w, p, s, screen = 'sites') => origin + '/?workspace=' + w + '&project=' + p + '&site=' + s + '#' + screen
  return async function execute(user, request) {
    check(user?.id && user.email, 'Sign in to respond', 401)
    check(request && typeof request.op === 'string' && typeof request.token === 'string' && /^[\w-]{20,64}$/.test(request.token), 'Invalid link')
    const {op, input = {}} = request
    check(input && typeof input === 'object' && !Array.isArray(input), 'Invalid input')
    return db.transaction(async q => {
      const write = writeOps.has(op)
      // Tokens are stored as digests (store.mjs linkToken).
      const r = await one(q, `SELECT r.*,f.body AS fq,f.cda AS fq_cda,f.deadline AS fq_deadline,f.closed AS fq_closed,p.name AS project_name,p.archived_at,p.example,p.body AS project_body,p.owner_id,p.owner_name,
        w.org_name,w.title AS workspace_title,s.body AS site
        FROM feasibility.recipient r JOIN feasibility.questionnaire f ON f.workspace_id=r.workspace_id AND f.project_id=r.project_id AND f.id=r.questionnaire_id
        JOIN feasibility.project p ON p.workspace_id=r.workspace_id AND p.id=r.project_id JOIN feasibility.workspace w ON w.id=r.workspace_id
        JOIN feasibility.site s ON s.workspace_id=r.workspace_id AND s.project_id=r.project_id AND s.id=r.site_id
        WHERE r.token=$1` + (write ? ' FOR UPDATE OF r' : ''), [hash(request.token)])
      check(r, 'This link no longer opens a questionnaire. Ask the sender for a new one.', 404)
      const email = user.email.toLowerCase()
      const contact = r.site.contacts.find(c => r.contacts.includes(c.id) && c.email === email) || r.colleagues.find(c => c.email === email)
      check(contact, 'Sign in with the email address the questionnaire was sent to', 403)
      const w = r.workspace_id, p = r.project_id, s = r.site_id, where = [w, p, s]
      const fq = {...r.fq, cda: r.fq_cda, deadline: r.fq_deadline, closed: r.fq_closed}
      let resp = await one(q, 'SELECT * FROM feasibility.response WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3' + (write ? ' FOR UPDATE' : ''), where)
      const state = recipientState(r, resp, fq)
      const org = r.org_name || r.workspace_title
      check(state !== 'deactivated' && state !== 'closed' && !r.archived_at, org + ' has closed this questionnaire.', 410)
      const scope = r.project_body.scope, deadline = expiry(fq, r), today = R.today(), late = deadline < today
      const cdaStatus = ST.cdaStatus(Boolean(fq.cda), r.cda), final = cdaStatus === 'Final'
      const waits = part => QN.waits(fq, final, part)
      const owner = await one(q, 'SELECT user_id,email FROM feasibility.member WHERE workspace_id=$1 AND user_id=coalesce($2,(SELECT owner_id FROM feasibility.workspace WHERE id=$1))', [w, r.owner_id])
      const sentBy = await one(q, 'SELECT email FROM feasibility.member WHERE workspace_id=$1 AND user_id=$2', [w, r.sent_by])
      // Site emails reply to the person who sent the questionnaire.
      const sender = {org, user: r.sent_by_name, userEmail: sentBy?.email ?? owner?.email ?? ''}
      // The example project never emails anyone.
      const mail = row => r.example ? null : queueMail(q, w, row)
      const team = (template, category, context, to = owner) => to && mail({template, to: to.email, userId: to.user_id, category, project: p, site: s,
        context: {...sender, site: r.site.name, project: r.project_name, questionnaire: fq.title, link: appLink(w, p, s), ...context}})
      const actor = {id: 'site:' + user.id, name: person(user), email}
      const questions = QN.questions(fq)
      const messages = () => q('SELECT id,kind,body,files,by_name,at,answer,answer_files,answer_name,answer_at FROM feasibility.message WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3 ORDER BY at,id', where)
      const dropAutomatic = template => q("DELETE FROM feasibility.mail WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3 AND sent_at IS NULL AND (context->>'automatic')='true'" + (template ? " AND template='" + template + "'" : ''), where)
      const docs = (fq.attachments || []).filter(a => !QN.docWaits(fq, final, a))
      // Files this site may download: its own uploads, the questionnaire's open documents, the CDA, and files the
      // sponsor attached to answers and follow-ups for this site.
      const allowedFiles = async () => {
        const ids = new Set([...docs.map(f => f.id), ...(fq.cda?.files || []).map(f => f.id)])
        for (const x of await messages()) for (const f of [...x.files, ...x.answer_files]) ids.add(f.id)
        return ids
      }
      const log = entry => q('UPDATE feasibility.site SET log=log||$4::jsonb WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [...where, json([{id: randomUUID(), date: today, by: actor.name, ...entry}])])

      if (!write) {
        switch (op) {
          case 'open': {
            if (!r.opened_at) await q('UPDATE feasibility.recipient SET opened_at=now() WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', where)
            const contactPerson = scope.contact ?? (owner ? {name: r.owner_name, email: owner.email} : null)
            const uploads = await q("SELECT id,name,size FROM feasibility.file WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3 AND side='site'", where)
            const held = (fq.attachments || []).length - docs.length
            return {
              org, site: r.site.name, contact: {name: contact.name, email: contact.email}, contactPerson, project: r.project_name, state,
              deadline, late, closed: Boolean(fq.closed),
              cda: fq.cda ? {status: cdaStatus, files: fq.cda.files.map(f => ({id: f.id, name: f.name, size: f.size})), hold: fq.cda.hold, waits: heldParts(fq.cda),
                returned: r.cda.returned ? {at: r.cda.returned.at, by: r.cda.returned.by, side: r.cda.returned.side, file: r.cda.returned.side === 'site' ? r.cda.returned.file : null} : null,
                final: final ? {at: r.cda.final.at} : null} : null,
              questionnaire: {title: fq.title, instructions: fq.instructions, documents: docs, heldDocuments: held,
                sections: waits('questions') ? null : fq.sections, sectionCount: fq.sections.length, questionCount: questions.length,
                // The rows the eligibility and grid questions show, which the questions need even when the overview waits.
                rows: waits('questions') ? null : {eligibility: scope.eligibility, facilities: scope.facilities, variables: scope.variables, period: scope.period}},
              // Only the scope shown to sites: never assumptions, assessment criteria or internal notes.
              overview: waits('overview') ? null : {project: r.project_name, description: r.project_body.description, summary: scope.summary, design: scope.design, period: scope.period,
                milestones: scope.milestones, eligibility: scope.eligibility, facilities: scope.facilities, qualifications: scope.qualifications, variables: scope.variables, contact: contactPerson},
              waiting: {overview: waits('overview'), documents: held > 0, questions: waits('questions')},
              response: resp && !waits('questions') ? {answers: resp.answers, comments: resp.comments, files: resp.files, submitted: resp.submitted_at && new Date(resp.submitted_at).toISOString(), submittedBy: resp.submitted_by_name, late: resp.late} : resp ? {submitted: null} : null,
              messages: (await messages()).map(m => ({...m, at: new Date(m.at).toISOString(), answer_at: m.answer_at && new Date(m.answer_at).toISOString()})),
              uploads, declined: r.declined_at ? {date: new Date(r.declined_at).toISOString(), reason: r.decline_reason} : null,
              colleagues: r.colleagues.map(c => ({name: c.name, email: c.email, by: c.by})),
            }
          }
          case 'cda.download': {
            check(fq.cda, 'This questionnaire has no CDA', 409)
            check(uuid(input.id) && fq.cda.files.some(f => f.id === input.id), 'File unavailable', 404)
            const f = await one(q, 'SELECT id,name,size,content FROM feasibility.file WHERE workspace_id=$1 AND id=$2 AND project_id=$3', [w, input.id, p])
            check(f, 'File unavailable', 404)
            // Downloaded is set by the records, the first time.
            if (!r.cda.downloaded) {
              await q("UPDATE feasibility.recipient SET cda=cda||jsonb_build_object('downloaded',now()) WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3", where)
              await audit(q, w, p, actor, 'site', 'cda.downloaded', s, {site: r.site.name})
            }
            return {id: f.id, name: f.name, size: f.size, content: f.content}
          }
          case 'file.get': {
            check(uuid(input.id), 'Invalid file')
            const f = await one(q, 'SELECT id,name,size,content,side,site_id FROM feasibility.file WHERE workspace_id=$1 AND id=$2 AND project_id=$3', [w, input.id, p])
            check(f && ((f.side === 'site' && f.site_id === s) || (f.side === 'sponsor' && (await allowedFiles()).has(f.id))), 'File unavailable', 404)
            return {id: f.id, name: f.name, size: f.size, content: f.content}
          }
          default: check(false, 'Unknown operation')
        }
      }

      check(uuid(request.requestId), 'A write request ID is required')
      const fingerprint = hash(json([op, hash(request.token), input]))
      const previous = await one(q, 'SELECT digest,result FROM feasibility.receipt WHERE workspace_id=$1 AND actor=$2 AND key=$3', [w, actor.id, request.requestId])
      if (previous) { check(previous.digest === fingerprint, 'Request ID already used', 409); return previous.result }
      const closed = {submitted: 'You have already submitted your answers.', declined: 'You declined this questionnaire.'}
      const open = () => check(state === 'open', closed[state] ?? 'This questionnaire is not open', 409)
      const questionsWait = () => check(!waits('questions'), 'The questions open once ' + org + ' marks your CDA final.', 409)
      let result = {}
      const files = async (list, allowed = []) => {
        check(Array.isArray(list ?? []) && (list ?? []).length <= 20, 'Too many files')
        const out = []
        for (const f of list ?? []) {
          if (f && uuid(f.id) && !f.url) { const was = allowed.find(x => x.id === f.id); check(was, 'Unknown file'); out.push(was); continue }
          const {name, url, size} = R.upload(f), id = randomUUID()
          await q("INSERT INTO feasibility.file(workspace_id,id,project_id,site_id,side,name,size,content,uploaded_by) VALUES($1,$2,$3,$4,'site',$5,$6,$7,$8)", [w, id, p, s, name, size, url, actor.id])
          out.push({id, name, size})
        }
        return out
      }
      switch (op) {
        // A signed copy; status Returned; the project owner is told (teamCdaReturned). CDA reminders stop.
        case 'cda.upload': {
          open(); check(fq.cda, 'This questionnaire has no CDA', 409)
          check(!final, 'Your CDA is already final', 409)
          const [f] = await files([input.file])
          check(f, 'Choose the signed CDA')
          const cda = {...r.cda, returned: {at: new Date().toISOString(), by: actor.name, side: 'site', file: f}}
          await q('UPDATE feasibility.recipient SET cda=$4 WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [...where, json(cda)])
          await dropAutomatic('siteCdaReminder')
          await team('teamCdaReturned', 'cda', {returnedBy: actor.name, cdaWaits: heldParts(fq.cda)})
          await audit(q, w, p, actor, 'site', 'cda.returned', s, {site: r.site.name, file: f.name}); result = {status: 'Returned', file: f}; break
        }
        // Drafts merge: only the questions sent are changed. Row comments live inside eligibility, grid and budget
        // answers; added budget lines are the site's own.
        case 'save': {
          open(); questionsWait()
          const answers = {...(resp?.answers ?? {})}, comments = {...(resp?.comments ?? {})}, attached = {...(resp?.files ?? {})}
          const byId = new Map(questions.map(x => [x.id, x]))
          for (const [k, val] of Object.entries(input.answers ?? {})) {
            const qn = byId.get(k); check(qn, 'Unknown question')
            const bad = QN.answerError(qn, val, scope)
            check(!bad, 'Question ' + (questions.indexOf(qn) + 1) + ' needs ' + bad)
            if (val === null || val === '') delete answers[k]; else answers[k] = val
          }
          for (const [k, val] of Object.entries(input.comments ?? {})) {
            check(byId.has(k) && text(val, 4000), 'Invalid comment')
            if (val) comments[k] = val; else delete comments[k]
          }
          for (const [k, list] of Object.entries(input.files ?? {})) {
            check(byId.has(k) || k === 'extra', 'Unknown question')
            attached[k] = await files(list, attached[k] ?? [])
            if (!attached[k].length) delete attached[k]
          }
          // A file question's answer is the list of its file IDs.
          for (const qn of questions) if (qn.type === 'file') { if (attached[qn.id]?.length) answers[qn.id] = attached[qn.id].map(f => f.id); else delete answers[qn.id] }
          await q(`INSERT INTO feasibility.response(workspace_id,project_id,site_id,questionnaire_id,answers,comments,files,updated_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8)
            ON CONFLICT(workspace_id,project_id,site_id) DO UPDATE SET answers=excluded.answers,comments=excluded.comments,files=excluded.files,updated_by=excluded.updated_by`,
            [w, p, s, r.questionnaire_id, json(answers), json(comments), json(attached), actor.id])
          result = {saved: true, files: attached}; break
        }
        // Checks required answers, records late when past the deadline, sends the receipt and the team's notice, and
        // drops queued reminders.
        case 'submit': {
          open(); questionsWait()
          check(resp, 'Answer the questions before submitting', 409)
          const missing = questions.filter(x => x.required !== false && !QN.answered(x, resp.answers[x.id], resp.files[x.id]))
          check(!missing.length, plural(missing.length, 'required question') + ' still need an answer: ' + missing.slice(0, 5).map(x => questions.indexOf(x) + 1).join(', '), 409)
          await q('UPDATE feasibility.response SET submitted_at=now(),submitted_by=$4,submitted_by_name=$5,late=$6 WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [...where, actor.id, actor.name, late])
          await dropAutomatic()
          const done = questions.filter(x => QN.answered(x, resp.answers[x.id], resp.files[x.id])).length + ' of ' + questions.length
          const nFiles = Object.values(resp.files).reduce((n, l) => n + l.length, 0), date = day(new Date())
          const progress = await one(q, 'SELECT count(*) FILTER (WHERE s.submitted_at IS NOT NULL)::int AS done,(SELECT count(*)::int FROM feasibility.recipient x WHERE x.workspace_id=$1 AND x.project_id=$2) AS total FROM feasibility.response s WHERE s.workspace_id=$1 AND s.project_id=$2', [w, p])
          await mail({template: 'siteReceipt', to: email, project: p, site: s, token: r.token,
            context: {...sender, site: r.site.name, contact: first(actor.name), project: r.project_name, questionnaire: fq.title, date, by: actor.name, answers: done, files: plural(nFiles, 'file'), link: origin + '/r/' + request.token}})
          await team('teamResponse', 'response', {date: date + (late ? ' (late)' : ''), by: actor.name, answers: done, progress: progress.done + ' of ' + plural(progress.total, 'site')})
          await audit(q, w, p, actor, 'site', 'response.submitted', s, {site: r.site.name, answers: done, late: late || undefined}); result = {submitted: true, late}; break
        }
        case 'decline': {
          open()
          check(title(input.reason, 2000), 'Give a short reason')
          await q('UPDATE feasibility.recipient SET declined_at=now(),decline_reason=$4 WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [...where, input.reason.trim()])
          await dropAutomatic()
          await team('teamDeclined', 'declined', {reason: input.reason.trim(), asked: actor.name})
          await audit(q, w, p, actor, 'site', 'questionnaire.declined', s, {site: r.site.name, reason: input.reason.trim()}); break
        }
        // A question with files, before submitting; allowed while the questions wait for the CDA.
        case 'ask': {
          open()
          check(title(input.text, 10000), 'Write your question first')
          const id = randomUUID(), list = await files(input.files)
          await q("INSERT INTO feasibility.message(id,workspace_id,project_id,site_id,kind,body,files,by_user,by_name,by_email) VALUES($1,$2,$3,$4,'question',$5,$6,$7,$8,$9)", [id, w, p, s, input.text.trim(), json(list), actor.id, actor.name, email])
          await team('teamQuestion', 'question', {question: input.text.trim(), asked: actor.name})
          await audit(q, w, p, actor, 'site', 'question.asked', id, {site: r.site.name, question: input.text.trim()}); result = {id}; break
        }
        case 'reply': {
          check(state === 'submitted', 'Follow-ups are answered after you submit', 409)
          check(uuid(input.followup) && title(input.text, 10000), 'Write your reply first')
          const f = await one(q, "SELECT * FROM feasibility.message WHERE id=$1 AND workspace_id=$2 AND project_id=$3 AND site_id=$4 AND kind='followup' FOR UPDATE", [input.followup, w, p, s])
          check(f, 'Follow-up unavailable', 404); check(!f.answer, 'This follow-up is already answered', 409)
          const list = await files(input.files)
          await q('UPDATE feasibility.message SET answer=$2,answer_files=$3,answer_user=$4,answer_name=$5,answer_at=now() WHERE id=$1', [f.id, input.text.trim(), json(list), actor.id, actor.name])
          const asker = await one(q, 'SELECT user_id,email FROM feasibility.member WHERE workspace_id=$1 AND user_id=$2', [w, f.by_user])
          await team('teamFollowUpReply', 'followup', {question: f.body, answer: input.text.trim(), asked: actor.name}, asker)
          await audit(q, w, p, actor, 'site', 'followup.answered', f.id, {site: r.site.name}); break
        }
        // First and last name, email and title. The colleague can then open the link with that email; siteColleague
        // goes to them, and the sponsor sees the new contact in the site panel and the log.
        case 'colleague.add': {
          check(['open', 'submitted'].includes(state), closed[state] ?? 'This questionnaire is not open', 409)
          const f = String(input.firstName ?? '').trim(), l = String(input.lastName ?? '').trim(), e = String(input.email ?? '').trim().toLowerCase()
          check(f && l && f.length <= 120 && l.length <= 120, 'Enter your colleague’s first and last name')
          check(R.email(e), 'Enter your colleague’s email')
          check(text(input.title, 240), 'The title is too long')
          check(!r.site.contacts.some(c => c.email === e) && !r.colleagues.some(c => c.email === e), e + ' can already open this questionnaire', 409)
          check(r.site.contacts.length < 20, 'This site has the most contacts it can have', 409)
          const c = {id: 'k' + randomUUID().slice(0, 8), firstName: f, lastName: l, name: f + ' ' + l, title: String(input.title || '').trim(), email: e}
          const colleague = {...c, by: actor.name, at: new Date().toISOString()}
          await q('UPDATE feasibility.site SET body=jsonb_set(body,\'{contacts}\',(body->\'contacts\')||$4::jsonb) WHERE workspace_id=$1 AND project_id=$2 AND id=$3', [...where, json([c])])
          await q('UPDATE feasibility.recipient SET colleagues=colleagues||$4::jsonb,contacts=contacts||$5::jsonb WHERE workspace_id=$1 AND project_id=$2 AND site_id=$3', [...where, json([colleague]), json([c.id])])
          await log({kind: 'Note', text: actor.name + ' added ' + c.name + ' as a colleague'})
          await mail({template: 'siteColleague', to: e, project: p, site: s, token: r.token,
            context: {...sender, site: r.site.name, colleague: f, addedBy: actor.name, project: r.project_name, questionnaire: fq.title, link: origin + '/r/' + request.token}})
          await audit(q, w, p, actor, 'site', 'colleague.added', s, {site: r.site.name, colleague: c.name}); result = {added: c.id}; break
        }
        default: check(false, 'Unknown operation')
      }
      await q('INSERT INTO feasibility.receipt VALUES($1,$2,$3,$4,$5)', [w, actor.id, request.requestId, fingerprint, json(result)])
      return result
    })
  }
}
