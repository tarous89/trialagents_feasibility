// Validation for TrialAgents Feasibility. Every write goes through these checks, whoever sends it:
// the web app, ChatGPT, Claude or a site. Errors carry an HTTP status for the API route.
// Copied from TrialAgents Outsource's rules; questionnaires and answers are validated by the shared module
// app/shared/questionnaire.js, which the questionnaire builder also uses.
import '../shared/questionnaire.js'
import '../shared/stages.js'
export const QN = globalThis.FEASIBILITY_QUESTIONNAIRE
export const ST = globalThis.FEASIBILITY_STAGES

export class FeasibilityError extends Error {
  constructor(status, message) { super(message); this.status = status }
}
export function check(condition, message, status = 400) {
  if (!condition) throw new FeasibilityError(status, message)
}
export const uuid = v => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
export const key = v => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(v) && !['__proto__', 'constructor', 'prototype'].includes(v)
export const title = (v, max = 240) => typeof v === 'string' && v.trim().length > 0 && v.length <= max
export const text = (v, max = 20000) => v === undefined || v === null || (typeof v === 'string' && v.length <= max)
export const email = v => typeof v === 'string' && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
export const isoDate = v => QN.isoDate(v)
// Runs a shared-module check and turns its error into a 400 with the same message.
export const checked = fn => { try { return fn() } catch (e) { check(false, e.message) } }

export const RATINGS = ['Strong', 'Viable', 'Weak', 'Needs clarification']
export const STATUSES = ['Scoping', 'Collecting', 'Evaluating', 'Sites selected']
export const FIT = ['Meets', 'Partly meets', 'Does not meet', 'Unknown']
export const LOG_KINDS = ['Meeting', 'Scheduled', 'Received', 'Call', 'Note', 'Sent']
export const NOTICE_KEYS = ['response', 'question', 'followup', 'declined', 'cda', 'deadline', 'weekly', 'owner']
export const DEFAULT_PREFERENCES = {response: true, question: true, followup: true, declined: true, cda: true, deadline: true, weekly: false, owner: true}
// cdaRemindDays: days after sending before a site with an unreturned CDA is reminded (0 turns it off).
export const DEFAULT_SETTINGS = {currency: 'EUR', dateFormat: 'short', weeks: 3, cdaRemindDays: 7}
// Questionnaire reminders: fixed at 7 days and 1 day before the site's deadline, at 08:00 UTC (decision D5).
export const REMINDER_DAYS = [7, 1]
export const MAX_FILE_BYTES = 8 * 1024 * 1024
export const LEVELS = ['Required', 'Preferred']

const plain = v => v && typeof v === 'object' && !Array.isArray(v)
const list = (v, max) => Array.isArray(v) && v.length <= max
const only = (o, keys) => Object.keys(o).every(k => keys.includes(k))

export function settings(input) {
  check(plain(input), 'Invalid settings')
  const value = {...DEFAULT_SETTINGS, ...input}
  // Settings saved by an earlier version keep working: remindDays was never Feasibility's.
  delete value.remindDays
  check(only(value, Object.keys(DEFAULT_SETTINGS)), 'Unknown setting')
  check(['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'AUD', 'JPY'].includes(value.currency), 'Unknown currency')
  check(['short', 'dmy', 'mdy', 'iso'].includes(value.dateFormat), 'Unknown date format')
  check(Number.isInteger(value.weeks) && value.weeks >= 1 && value.weeks <= 26, 'The default deadline is 1 to 26 weeks')
  check(Number.isInteger(value.cdaRemindDays) && value.cdaRemindDays >= 0 && value.cdaRemindDays <= 30, 'CDA reminders go 0 to 30 days after sending (0 turns them off)')
  return value
}
export function preferences(input) {
  check(plain(input) && Object.entries(input).every(([k, v]) => NOTICE_KEYS.includes(k) && typeof v === 'boolean'), 'Invalid notification preference')
  return input
}

// Scope: the part shown to sites (summary, design, criteria, period, facilities, qualifications, variables, milestones,
// contact) and the internal part (assumptions, assessment criteria and notes). Notes are appended with project.note.
export function scope(input) {
  check(plain(input), 'Invalid scope')
  check(only(input, ['summary', 'design', 'period', 'milestones', 'eligibility', 'facilities', 'qualifications', 'variables', 'assumptions', 'criteria', 'contact', 'notes']), 'Unknown scope field')
  const s = {summary: '', design: {}, period: {kind: 'year'}, milestones: [], eligibility: [], facilities: [], qualifications: [], variables: [], assumptions: '', criteria: [], ...input}
  delete s.notes
  check(text(s.summary) && text(s.assumptions), 'Scope text is too long')
  const d = s.design ?? {}
  check(plain(d) && only(d, ['type', 'collection', 'phase', 'indication', 'population', 'target', 'sites', 'countries']), 'Unknown design field')
  check(!d.type || ['Interventional', 'Non-interventional'].includes(d.type), 'The design type is Interventional or Non-interventional')
  check(!d.collection || ['Prospective', 'Retrospective', 'Prospective and retrospective', 'Both'].includes(d.collection), 'Data collection is Prospective, Retrospective, or Prospective and retrospective')
  check(text(d.phase, 60) && text(d.indication, 500) && text(d.population, 1000) && text(d.countries, 500), 'Design text is too long')
  for (const k of ['target', 'sites']) check(d[k] === undefined || d[k] === null || (Number.isInteger(d[k]) && d[k] >= 0 && d[k] <= 1000000), 'Target patients and sites are whole numbers')
  s.design = d
  const per = s.period ?? {kind: 'year'}
  check(plain(per) && ['year', 'month', 'lookback'].includes(per.kind), 'The counting period is year, month or lookback')
  if (per.kind === 'lookback') check(isoDate(per.from) && isoDate(per.to) && per.from <= per.to, 'A look-back period needs a from and a to date')
  s.period = per.kind === 'lookback' ? {kind: 'lookback', from: per.from, to: per.to} : {kind: per.kind}
  check(list(s.milestones, 50) && s.milestones.every(m => plain(m) && title(m.text) && (!m.date || isoDate(m.date))), 'Each milestone needs a name and a valid date')
  const ids = new Set()
  const items = (arr, label, valid) => {
    check(list(arr, 100), 'Too many ' + label)
    for (const x of arr) {
      check(plain(x) && key(x.id) && title(x.text, 1000) && valid(x), 'Invalid ' + label.replace(/s$/, '') + (plain(x) && x.text ? ': ' + String(x.text).slice(0, 60) : ''))
      check(!ids.has(x.id) && x.id !== 'all' && x.id !== 'overall', 'Duplicate scope item ID ' + x.id); ids.add(x.id)
    }
  }
  items(s.eligibility, 'eligibility criteria', x => ['Inclusion', 'Exclusion'].includes(x.kind))
  items(s.facilities, 'facilities', x => LEVELS.includes(x.level))
  items(s.qualifications, 'qualifications', x => LEVELS.includes(x.level))
  items(s.variables, 'variables', x => text(x.def, 1000))
  items(s.criteria, 'criteria', () => true)
  if (s.contact !== undefined) check(s.contact === null || (plain(s.contact) && title(s.contact.name) && email(s.contact.email)), 'The contact needs a name and an email')
  return s
}

// A contact has a first and a last name (docs/PRODUCTION.md); name is the two joined, what emails and lists show.
// A contact taken from the site directory keeps source 'CTIS record' and the trial it came from (decision D1).
export function contacts(arr) {
  check(list(arr, 20), 'A site has up to 20 contacts')
  const ids = new Set()
  const out = arr.map(c => {
    check(plain(c), 'Each contact needs a first name, a last name and a valid email')
    const firstName = String(c.firstName ?? '').trim(), lastName = String(c.lastName ?? '').trim()
    const name = firstName || lastName ? [firstName, lastName].filter(Boolean).join(' ') : String(c.name ?? '').trim()
    const [f = '', ...l] = name.split(/\s+/)
    const out = {id: c.id, firstName: firstName || lastName ? firstName : f, lastName: firstName || lastName ? lastName : l.join(' '), name, title: c.title || '', email: typeof c.email === 'string' ? c.email.trim().toLowerCase() : c.email}
    if (c.source !== undefined) out.source = c.source
    if (c.trial !== undefined) out.trial = c.trial
    return out
  })
  for (const c of out) {
    check(key(c.id) && title(c.name) && text(c.firstName, 120) && text(c.lastName, 120) && email(c.email) && text(c.title, 240), 'Each contact needs a first name, a last name and a valid email')
    check(c.source === undefined || ['CTIS record', 'User'].includes(c.source), 'A contact source is CTIS record or User')
    check(c.trial === undefined || title(c.trial, 60), 'Invalid trial reference')
    check(!ids.has(c.id), 'Duplicate contact'); ids.add(c.id)
  }
  return out
}
export function site(input) {
  check(plain(input), 'Invalid site')
  check(only(input, ['id', 'name', 'department', 'city', 'country', 'pi', 'contacts', 'sources', 'fit', 'rank', 'suggested', 'carried', 'stage']), 'Unknown site field')
  check(title(input.name), 'Name the site')
  check(text(input.department, 240) && text(input.city, 120) && text(input.country, 2) && text(input.pi, 240), 'Invalid site details')
  check(!input.country || /^[A-Z]{2}$/.test(input.country), 'The country is a two-letter code such as DE')
  check(input.rank === undefined || input.rank === null || (Number.isInteger(input.rank) && input.rank > 0 && input.rank < 10000), 'Invalid rank')
  const sources = input.sources ?? []
  check(list(sources, 10) && sources.every(x => title(x, 300)), 'A site has up to 10 sources of up to 300 characters')
  const fit = input.fit ?? {}
  check(plain(fit) && Object.entries(fit).every(([k, v]) => key(k) && Array.isArray(v) && FIT.includes(v[0]) && text(v[1], 1000)), 'Invalid qualification check')
  const suggested = input.suggested ?? null
  check(suggested === null || (plain(suggested) && ['ChatGPT', 'Claude', 'User'].includes(suggested.by) && (!suggested.date || isoDate(suggested.date)) &&
    (suggested.sources === undefined || (list(suggested.sources, 10) && suggested.sources.every(x => title(x, 300))))), 'A suggestion has who suggested it, a date and up to 10 sources')
  return {name: input.name.trim(), department: input.department || '', city: input.city || '', country: input.country || '', pi: input.pi || '',
    contacts: contacts(input.contacts ?? []), sources, fit, rank: input.rank ?? null, suggested, carried: input.carried ?? null}
}

// Questionnaires follow docs/QUESTIONNAIRE_SCHEMA.md through the shared module, against the project's scope.
export const questionnaire = (input, scopeValue) => checked(() => QN.validate(input, scopeValue))
export const questions = fq => QN.questions(fq)
export const answerError = (q, v, scopeValue) => QN.answerError(q, v, scopeValue)
export const answered = (q, v, files) => QN.answered(q, v, files)

// Files arrive as data URLs. Stored separately and referenced by ID.
export function upload(f) {
  check(plain(f) && title(f.name) && typeof f.url === 'string' && /^data:[\w.+-]+\/[\w.+-]+;base64,[A-Za-z0-9+/]*={0,2}$/.test(f.url), 'Invalid file')
  const size = Math.floor((f.url.length - f.url.indexOf(',') - 1) * 3 / 4)
  check(size <= MAX_FILE_BYTES, 'Files are limited to 8 MB each', 413)
  return {name: f.name.trim(), url: f.url, size}
}

// Calendar dates (deadlines). A deadline passes when that day ends in UTC.
export const today = (now = new Date()) => now.toISOString().slice(0, 10)
export const dayOf = v => v == null ? null : typeof v === 'string' ? v.slice(0, 10) : new Date(v).toISOString().slice(0, 10)
export const addDays = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10) }
export const past = (d, now = new Date()) => Boolean(d) && dayOf(d) < today(now)
// The reminder 7 or 1 days before a deadline is due at 08:00 UTC that day.
export const reminderAt = (deadline, days) => new Date(addDays(dayOf(deadline), -days) + 'T08:00:00Z')
