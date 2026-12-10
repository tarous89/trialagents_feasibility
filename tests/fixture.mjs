// The prototype's example data (prototype/src/data.js) as the server's project snapshot (project.read), so the shared
// modules can be tested against the reviewed screens before the server exists. Dates are the fixture's (9 Dec 2026).
import {readFileSync} from 'node:fs'
const here = p => new URL(p, import.meta.url)
export function load(...files) { for (const f of files) new Function(readFileSync(here(f), 'utf8'))() }
load('../app/shared/stages.js', '../app/shared/questionnaire.js', '../app/shared/views.js', '../app/shared/templates.js')
const g = globalThis
if (!g.FEASIBILITY_FIXTURE) { g.window ??= undefined; new Function('window', readFileSync(here('../prototype/src/data.js'), 'utf8'))(g) }
export const FIXTURE = g.FEASIBILITY_FIXTURE
export const ST = g.FEASIBILITY_STAGES, QN = g.FEASIBILITY_QUESTIONNAIRE, V = g.FEASIBILITY_VIEWS, T = g.FEASIBILITY_TEMPLATES

const at = d => d ? d + 'T09:00:00.000Z' : null
export function snapshot(p, today = FIXTURE.today) {
  const respOf = sid => p.responses.find(r => r.siteId === sid)
  const recipients = p.questionnaires.flatMap(fq => fq.recipients.map(rec => {
    const resp = respOf(rec.siteId), c = rec.cda || {}, expiry = rec.deadline && rec.deadline > fq.deadline ? rec.deadline : fq.deadline
    const state = rec.deactivated ? 'deactivated' : resp?.submitted ? 'submitted' : rec.declined ? 'declined' : fq.closed ? 'closed' : 'open'
    return {site_id: rec.siteId, questionnaire_id: fq.id, contacts: rec.to, sent_at: at(rec.sent), deadline: rec.deadline || null, expiry, past: !fq.closed && expiry < today,
      opened_at: at(rec.opened), reminded_at: at(rec.reminded), declined_at: at(rec.declined?.[0]), decline_reason: rec.declined?.[1] || null, deactivated_at: at(rec.deactivated?.[0]),
      closed_at: fq.closed && state === 'closed' ? at(fq.closed.date) : null, state,
      cda: {downloaded: at(c.downloaded), returned: c.returned ? {at: at(c.returned.date), by: c.returned.by, side: c.returned.side} : null, final: c.final ? {at: at(c.final.date), by: c.final.by, note: c.final.note || ''} : null},
      cda_status: ST.cdaStatus(Boolean(fq.cda), {downloaded: c.downloaded, returned: c.returned, final: c.final})}
  }))
  const ratings = []
  for (const r of p.responses) for (const [criterion, x] of [...Object.entries(p.assessments[r.id] || {}), ...(p.verdicts[r.id] ? [['overall', p.verdicts[r.id]]] : [])])
    ratings.push({site_id: r.siteId, criterion, rating: x[0], comment: x[1], by_name: x[2], draft_by: ['Claude', 'ChatGPT'].includes(x[2]) ? x[2] : null, at: at(x[3])})
  return {
    project: {id: p.id, name: p.name, description: p.description, scope: p.scope, notes: p.scope.notes, example: Boolean(p.example)},
    sites: p.sites.map(v => {
      const [city, country] = (v.loc || '').split(', ')
      return {id: v.id, name: v.name, department: v.dept, city, country, pi: v.pi, contacts: v.contacts, rank: v.rank, fit: v.fit, suggested: v.suggested || null,
        stage: ST.STORED.includes(v.segment) ? v.segment : null, checklist: [], comments: v.comments, log: v.log}
    }),
    questionnaires: p.questionnaires.map(fq => ({id: fq.id, title: fq.title, instructions: fq.instructions, sections: fq.sections, attachments: fq.attachments, cda: fq.cda || null, deadline: fq.deadline, closed: fq.closed ? {at: at(fq.closed.date), by: fq.closed.by} : null, extensions: fq.extensions || []})),
    recipients,
    responses: p.responses.map(r => {
      const rec = recipients.find(x => x.site_id === r.siteId)
      return {site_id: r.siteId, questionnaire_id: r.questionnaireId, answers: r.answers, comments: r.comments, files: {}, started_at: at(r.started), submitted_at: at(r.submitted), late: Boolean(r.submitted && rec && r.submitted > rec.expiry)}
    }),
    messages: [], ratings, selection: p.selection || null, files: [], views: [],
  }
}
