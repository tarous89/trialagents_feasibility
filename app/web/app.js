// TrialAgents Feasibility web app: the interface reviewed in prototype/ (its six files, joined), reading from and
// writing to the server through client.js (window.FEASIBILITY_CLIENT). Every "Prototype: …" stub became a server
// operation followed by a reload; the changes are listed in docs/PRODUCTION.md › The web client.
// Every count, status, indicator, attention item and log line is computed from the server's records, as in the
// prototype. Assistants may create records (a suggested site, a draft rating) but never write these summaries. A CDA
// becomes final only when someone marks it: a person here, or an assistant when the user asks. Nothing is kept in the browser beyond the current
// page, except whether the sidebar is hidden.
(async () => {
const C = window.FEASIBILITY_CLIENT;
let D = null;              // sponsor: workspace, team, settings and projects (client.js load)
let VX = null, TOKEN = ''; // site page: the questionnaire as respond.mjs `open` returns it, and its link token
const FAIL = Symbol('failed');
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const E = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = d => d ? (+d.slice(8, 10)) + ' ' + MON[+d.slice(5, 7) - 1] : '—';
const dayY = d => d ? day(d) + ' ' + d.slice(0, 4) : '—';
const when = d => d && d.slice(0, 4) !== '2026' ? dayY(d) : day(d);
const addDays = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const money = n => n == null ? '—' : '€' + Math.round(n).toLocaleString('en-GB');
const num = n => n == null || n === '' ? '—' : (Math.round(n * 10) / 10).toLocaleString('en-GB');
const plural = (n, w, ws) => n + ' ' + (n === 1 ? w : (ws || w + 's'));
const icon = (d, sw) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 1.7) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"></path></svg>';
const i15 = d => '<svg aria-hidden="true" fill="none" height="15" viewBox="0 0 24 24" width="15" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="' + d + '"></path></svg>';
const I = {
  projects: 'M3 6h6l2 2h10v11H3z', overview: 'M3 4h7v16H3z M14 4h7v6h-7z M14 14h7v6h-7z', scope: 'M6 3h9l4 4v14H6z M14 3v5h5 M9 13h7m-7 4h5',
  mail: 'M3 5h18v14H3z M3 6l9 7 9-7',
  sites: 'M3 21h18 M5 21V7l7-4 7 4v14 M10 10h4 M12 8v4 M10 21v-4h4v4', questionnaires: 'M8 4h8v3H8z M6 5H4v16h16V5h-2 M8 11h8 M8 15h8 M8 19h5',
  responses: 'M3 13h5l2 3h4l2-3h5 M5 5h14l2 8v6H3v-6z', assessment: 'M4 20V10m6 10V4m6 16v-7m4 7H2',
  settings: 'M4 6h7m4 0h5M4 12h2m4 0h10M4 18h10m4 0h2 M11 3v6M7 9v6m8 0v6',
  lock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4', unlock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 7.5-2',
  select: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M8 12l3 3 5-6', sign: 'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4 M14 20h6',
  people: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21a7 7 0 0 1 14 0 M16 3.5a4 4 0 0 1 0 7.5 M22 21a7 7 0 0 0-4-6.3',
  copy: 'M8 8h12v12H8z M4 16V4h12', link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7 M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  download: 'M12 3v12m0 0-4-4m4 4 4-4M4 21h16', upload: 'M12 21V9m0 0-4 4m4-4 4 4M4 3h16', file: 'M6 3h9l4 4v14H6z M14 3v5h5',
  spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
  question: 'M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z M9.5 9.5a2.5 2.5 0 0 1 4.8 1c0 1.7-2.3 1.9-2.3 3.5 M12 17h.01',
  followup: 'M9 14 4 9l5-5 M4 9h11a5 5 0 0 1 0 10h-3', note: 'M4 4h16v12H8l-4 4z',
  shield: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z M9 12l2 2 4-4', decline: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M15 9l-6 6M9 9l6 6',
  flag: 'M5 21V4 M5 4h12l-2 4 2 4H5', calendar: 'M4 5h16v16H4z M4 10h16 M9 3v4 M15 3v4',
  comment: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  clip: 'm21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', back: 'M19 12H5 M11 6l-6 6 6 6',
  check: 'M5 12l5 5L20 7', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', external: 'M14 4h6v6 M20 4l-9 9 M18 14v6H4V6h6',
};
// One colour and icon per kind of event, used on Overview, Sites and the site panel.
const KIND = {questionnaire: ['#3354ac', 'questionnaires'], response: ['#14644e', 'responses'], question: ['#8538a4', 'question'], followup: ['#cd6835', 'followup'],
  assessment: ['#1f7a8c', 'assessment'], qualification: ['#5f7d2a', 'shield'], decline: ['#c8553f', 'decline'], note: ['#536478', 'note'], cda: ['#8a5a2b', 'sign'],
  colleague: ['#536478', 'people'], selection: ['#14644e', 'select'], milestone: ['#536478', 'flag'], meeting: ['#536478', 'calendar'], site: ['#536478', 'sites'], deadline: ['#b5532f', 'calendar']};
const SEG_COLOR = {Longlist: '#a3b1bf', Shortlist: '#6f95c9', 'FQ sent': '#5b7bd0', 'CDA pending': '#8a5a2b', 'FQ received': '#1f7a8c', Declined: '#b0695a', 'No response': '#8b97a3',
  'Pre-selected': '#3354ac', Selected: '#2f8a64', Backup: '#7fb89c', 'On hold': '#e0a72e', 'Not selected': '#c8553f'};
// The assistants this page offers, set by scripts/build.mjs: both on the website, only the host's own inside an
// assistant's panel, so a panel never names another assistant. Their marks, and each published listing
// (app/web/listings.json; until one is set, the website prepares a request to copy instead).
const ASSISTANTS = window.FEASIBILITY_ASSISTANTS || [];
const A = window.FEASIBILITY_MARKS || {};
const LISTINGS = window.FEASIBILITY_LISTINGS || {};
// Inside an assistant's panel (app/web/claude.js or chatgpt.js sets this): one Open app link instead of the assistant
// links, Ask <assistant> sends a message into the chat, and the billing portal and other workspaces open through the host.
const HOST = window.feasibilityHost || null;
const whoAssists = () => HOST ? HOST.assistant : ASSISTANTS.join(' or ');
const PAGES = [['overview', 'Overview'], ['scope', 'Scope'], ['sites', 'Sites'], ['questionnaires', 'Questionnaires'], ['assessment', 'Assessment']];
// Stages. The team sets the stages before sending and the decisions; the ones in between follow the records.
// The lists and the rule live in app/shared/stages.js, which the production app and server use too.
const ST = window.FEASIBILITY_STAGES;
const {STAGE_BEFORE, STAGE_AUTO, STAGE_DECISION} = ST, SEGMENTS = ST.STAGES;
const RATINGS = ['Strong', 'Viable', 'Weak', 'Needs clarification'];
const FIT = ['Meets', 'Partly meets', 'Does not meet', 'Unknown'];
const TYPE_NAMES = {short_text: 'Short text', long_text: 'Long text', number: 'Number', scale: 'Scale', date: 'Date', single_choice: 'Choose one', multi_choice: 'Choose several', yes_no: 'Yes / No', file: 'File upload', eligibility: 'Patients per criterion', grid: 'Grid', budget: 'Budget'};
const COL_TYPES = {choice: 'Choose one', yes_no: 'Yes / No', number: 'Number', percent: 'Percentage', date: 'Date', text: 'Text'};
const BASIS = {one_off: 'One-off', per_patient: 'Per patient', per_visit: 'Per visit', per_procedure: 'Per procedure', per_month: 'Per month', other: 'Other'};
const METRICS = {enrolment_rate: 'Realistic enrolment per month', screen_failure: 'Expected screen failure', startup_weeks: 'Weeks to activation'};
const CDA_STEPS = ['Sent', 'Downloaded', 'Returned', 'Final'];
const CDA_CLS = {Sent: '', Downloaded: 'info', Returned: 'warn', Final: 'good'};
const HOLD_PARTS = [['overview', 'Study overview', 'The scope shown to sites: summary, design, criteria, facilities, variables and milestones'], ['documents', 'Documents', 'The questionnaire’s files. Each file also has its own lock'], ['questions', 'Questions', 'The sections and questions: the site cannot read, answer or submit them']];
const PRESETS = [['In parallel', {overview: false, documents: false, questions: false}], ['Documents wait', {overview: false, documents: true, questions: false}], ['Questions wait', {overview: false, documents: false, questions: true}], ['Everything waits', {overview: true, documents: true, questions: true}]];
const S = {
  surface: 'sponsor', preview: false, busy: false, view: 'overview', projectId: null, returnTo: null, archivedList: false, logs: null, account: null, supportSent: false, teamLoaded: false, logF: {q: '', project: '', member: '', source: '', action: '', from: '', to: ''}, logPage: 1,
  qId: null, qTab: 'overview', building: null, draft: null,
  respId: null, atab: 'Table', atQ: null, atHighlight: null, agroups: {assess: true}, ahide: [], viewId: null,
  sf: {q: '', segment: '', cda: '', fq: '', response: '', assessment: ''}, af: {segment: '', show: '', verdict: ''}, settingsTab: 'Personal',
  sup: {tab: 'overview', pending: {}},
};

/* ---------- Model helpers ---------- */
const P = () => D?.projects.find(p => p.id === S.projectId) || D?.projects.find(p => !p.archived) || D?.projects[0] || null;
const V = (p, id) => p.sites.find(v => v.id === id);
const contact = (p, cid) => { for (const v of p.sites) { const c = v.contacts.find(x => x.id === cid); if (c) return {...c, site: v}; } return {name: '—', email: ''}; };
const Q = (p, id) => p.questionnaires.find(r => r.id === id);
const recipientOf = (p, sid) => { for (const fq of p.questionnaires) { const rec = fq.recipients.find(x => x.siteId === sid); if (rec) return {fq, rec}; } return null; };
const respOf = (p, sid) => p.responses.find(x => x.siteId === sid);
const respById = (p, id) => p.responses.find(x => x.id === id);
const allQs = fq => fq.sections.flatMap(s => s.questions);
const member = key => D.team.find(m => m.id === key || m.name === key);
const paid = () => D.plan !== 'Free';
const teamPlan = paid, canSend = paid;
const org = () => (D.sponsor || '').trim() || D.user.name;
const daysTo = d => Math.round((Date.parse(d) - Date.parse(D.today)) / 864e5);
const reqs = p => [...p.scope.facilities, ...p.scope.qualifications];

/* ---------- CDA ---------- */
// Sent, Downloaded and Returned follow the records; Final is set only by a person on the sponsor's team.
const cdaStatus = (fq, rec) => ST.cdaStatus(!!fq?.cda, rec && (rec.cda || {}));
const waits = (fq, rec, part) => !!fq.cda?.hold?.[part] && cdaStatus(fq, rec) !== 'Final';
const docWaits = (fq, rec, a) => waits(fq, rec, 'documents') && a.cda !== false;
function holdText(fq) {
  if (!fq.cda) return 'No CDA';
  const h = fq.cda.hold || {}, parts = HOLD_PARTS.filter(([k]) => h[k]).map(([, l]) => l.toLowerCase());
  if (!parts.length) return 'CDA in parallel: nothing waits';
  if (parts.length === 3) return 'Everything waits for the CDA';
  const t = parts.join(' and ');
  return t[0].toUpperCase() + t.slice(1) + (parts.length === 1 && parts[0] === 'study overview' ? ' waits' : ' wait') + ' for the CDA';
}
// holdText inside a sentence: 'documents and questions wait for the CDA' (keeps CDA in capitals).
const holdLower = fq => holdText(fq).replace(/^(?!CDA)./, ch => ch.toLowerCase());
// What waits, as a noun phrase for sentences: 'the documents and questions', 'everything' or ''.
const heldParts = fq => { const h = fq.cda?.hold || {}, parts = HOLD_PARTS.filter(([k]) => h[k]).map(([, l]) => l.toLowerCase()); return !parts.length ? '' : parts.length === 3 ? 'everything' : 'the ' + parts.join(' and '); };
// Deadline: one date per questionnaire; a site can have a later one when the team extends it for that site only.
// Sites without an answer are reminded 7 days and 1 day before. After the deadline, late answers are still
// accepted until the team closes the questionnaire or extends the deadline.
const REMINDER_DAYS = [7, 1];
const expiry = (fq, rec) => rec?.deadline && rec.deadline > fq.deadline ? rec.deadline : fq.deadline;
const pastDeadline = (fq, rec) => !fq.closed && !!fq.deadline && expiry(fq, rec) < D.today;
const isLate = (fq, rec, resp) => !!resp?.submitted && resp.submitted > expiry(fq, rec);
const defaultDeadline = () => addDays(D.today, (D.settings?.weeks || 3) * 7);
// Sites still expected to answer: sent, not submitted, not declined or deactivated.
const outstanding = (p, fq) => fq.recipients.filter(rec => !rec.declined && !rec.deactivated && !respOf(p, rec.siteId)?.submitted);
// Draft, Open, Past deadline (the questionnaire's deadline has passed and nobody has closed or extended it) or Closed.
// Sites given a later deadline of their own stay open for that site until it passes.
function fqState(p, fq) {
  if (!fq.recipients.length) return 'Draft';
  if (fq.closed) return 'Closed';
  return fq.deadline < D.today ? 'Past deadline' : 'Open';
}
const FQ_STATE_CLS = {Draft: '', Open: 'info', 'Past deadline': 'warn', Closed: ''};
function reqStatus(p, sid) {
  const x = recipientOf(p, sid);
  if (!x) return {label: 'No questionnaire', cls: 'warn'};
  const {fq, rec} = x, resp = respOf(p, sid);
  if (resp?.submitted) return {label: 'Response received', cls: 'good', date: resp.submitted, fq, rec};
  if (rec.declined) return {label: 'Site declined', cls: 'risk', date: rec.declined[0], note: rec.declined[1], fq, rec};
  if (rec.deactivated) return {label: 'Deactivated', cls: '', date: rec.deactivated[0], fq, rec};
  if (fq.closed) return {label: 'Closed', cls: '', date: fq.closed.date, fq, rec};
  if (pastDeadline(fq, rec)) return {label: 'Past deadline', cls: 'warn', date: expiry(fq, rec), fq, rec};
  if (waits(fq, rec, 'questions')) return {label: 'Waiting for CDA', cls: 'warn', date: rec.sent, fq, rec};
  if (resp) return {label: 'In progress', cls: 'info', date: resp.started, fq, rec};
  if (rec.opened) return {label: 'Opened', cls: 'info', date: rec.opened, fq, rec};
  return {label: 'Sent', cls: 'info', date: rec.sent, fq, rec};
}
// A decision the team made wins; otherwise the questionnaire's records set the stage once one is sent.
function stageOf(p, v) {
  const x = recipientOf(p, v.id); if (!x) return ST.stage({stored: v.segment});
  const s = reqStatus(p, v.id);
  return ST.stage({stored: v.segment, sent: true, submitted: s.label === 'Response received', declined: s.label === 'Site declined',
    noResponse: s.label === 'Closed' || s.label === 'Deactivated', cda: cdaStatus(x.fq, x.rec)});
}
const isOpen = s => ['Sent', 'Opened', 'In progress', 'Waiting for CDA', 'Past deadline'].includes(s.label);
const crits = p => p.scope.criteria;
const assessOf = (p, resp) => p.assessments[resp.id] || (p.assessments[resp.id] = {});
const verdictOf = (p, resp) => p.verdicts[resp.id];
const unassessed = (p, resp) => crits(p).filter(c => !assessOf(p, resp)[c.id]?.[0]);
const needsAssessing = (p, resp) => unassessed(p, resp).length || !verdictOf(p, resp)?.[0];
const openSQ = p => p.responses.flatMap(r => r.siteQuestions.filter(c => !c.a).map(c => [r, c]));
const openFollow = p => p.responses.flatMap(r => r.followups.filter(f => !f.a).map(f => [r, f]));
const submitted = (p, qid) => p.responses.filter(r => r.submitted && (!qid || r.questionnaireId === qid));
const cdaToFinalise = p => p.questionnaires.flatMap(fq => fq.recipients.filter(rec => cdaStatus(fq, rec) === 'Returned' && !rec.declined).map(rec => [fq, rec]));

/* ---------- Questionnaire content ---------- */
const periodText = sc => sc.period?.kind === 'lookback' ? 'Look-back from ' + dayY(sc.period.from) + ' to ' + dayY(sc.period.to) : sc.period?.kind === 'month' ? 'Per month' : 'Per year (the last 12 months)';
const periodShort = sc => sc.period?.kind === 'lookback' ? 'in the look-back' : sc.period?.kind === 'month' ? 'a month' : 'a year';
const critCode = c => c.id.toUpperCase();
const critLabel = c => (c.kind === 'Exclusion' ? 'Not excluded: ' : '') + c.text;
function eligRows(p, q) {
  const crit = p.scope.eligibility.filter(c => !q.criteria || q.criteria.includes(c.id));
  return [...(q.lead_rows || []).map(r => ({id: r.id, text: r.text, lead: true})), ...crit.map(c => ({id: c.id, code: critCode(c), text: critLabel(c), kind: c.kind})), ...(q.final_row ? [{id: 'all', text: q.final_row, final: true}] : [])];
}
function gridRows(p, q) {
  const src = q.rows_from === 'facilities' ? p.scope.facilities : q.rows_from === 'variables' ? p.scope.variables : [];
  return [...src.map(x => ({id: x.id, text: x.text, level: x.level, def: x.def})), ...(q.rows || [])];
}
function isAnswered(q, resp) {
  const v = resp.answers?.[q.id];
  if (q.type === 'file') return !!resp.files?.[q.id]?.length;
  if (q.type === 'eligibility') return !!v?.rows && Object.values(v.rows).some(r => r.n != null);
  if (q.type === 'grid') return !!v?.rows && Object.keys(v.rows).length > 0;
  if (q.type === 'budget') return !!v?.lines && Object.values(v.lines).some(l => l.amount != null);
  return Array.isArray(v) ? v.length > 0 : v != null && v !== '';
}
function completion(p, resp) {
  const qs = allQs(Q(p, resp.questionnaireId)).filter(q => q.required);
  return {done: qs.filter(q => isAnswered(q, resp)).length, total: qs.length, missing: qs.filter(q => !isAnswered(q, resp))};
}
function budgetTotals(bq, ans) {
  const t = {}, add = (basis, v) => { if (v != null) t[basis] = (t[basis] || 0) + v; };
  for (const l of bq.lines) add(l.basis === 'other' ? 'other' : l.basis, ans?.lines?.[l.id]?.amount);
  for (const l of ans?.added || []) add(l.basis, l.amount);
  return t;
}
// Indicators from one response: the eligibility question's final row, questions with a metric, a facilities grid
// and the budget. Calculated, never typed in by a person or an assistant.
function indicators(p, resp) {
  const fq = Q(p, resp.questionnaireId), qs = allQs(fq), a = resp.answers || {}, out = {};
  const el = qs.find(x => x.type === 'eligibility');
  if (el && a[el.id]?.rows?.all?.n != null) out.eligible = a[el.id].rows.all.n;
  for (const x of qs) if (x.metric && a[x.id] != null && a[x.id] !== '') out[x.metric] = a[x.id];
  const grid = qs.find(x => x.type === 'grid' && x.rows_from === 'facilities');
  if (grid && a[grid.id]) {
    const col = grid.columns.find(c => c.type === 'choice'), req = p.scope.facilities.filter(f => f.level === 'Required'), rows = a[grid.id].rows || {};
    if (col) out.facilities = {met: req.filter(f => rows[f.id]?.[col.id] === col.options[0]).length, partner: req.filter(f => rows[f.id]?.[col.id] === col.options[1]).length, total: req.length};
  }
  const bq = qs.find(x => x.type === 'budget');
  if (bq && a[bq.id]) out.budget = budgetTotals(bq, a[bq.id]);
  return out;
}
// Projected patients for a group of sites, against the target in the scope.
function projection(p, segs) {
  const subs = submitted(p).filter(r => !segs || segs.includes(V(p, r.siteId).segment));
  // Only sums of answers: the eligibility question's final row and the enrolment question. Months to the target
  // are shown only when every site in the group gave an enrolment rate; nothing is scaled or assumed.
  let eligible = 0, rate = 0, withRate = 0, withElig = 0;
  for (const r of subs) { const i = indicators(p, r); if (i.eligible != null) { eligible += i.eligible; withElig++; } if (i.enrolment_rate != null) { rate += +i.enrolment_rate; withRate++; } }
  return {n: subs.length, eligible, withElig, rate, withRate, months: rate && withRate === subs.length ? Math.ceil(p.scope.design.target / rate) : null};
}
const fitOf = (v, q) => v.fit?.[q.id]?.[0] || 'Unknown';
function qualSummary(p, v) {
  const req = reqs(p).filter(q => q.level === 'Required'), c = k => req.filter(q => fitOf(v, q) === k).length;
  return {met: c('Meets'), total: req.length, part: c('Partly meets'), not: c('Does not meet'), all: c('Meets') === req.length};
}
function assessSummary(p, resp) {
  if (!resp?.submitted) return null;
  const a = assessOf(p, resp), rated = crits(p).filter(c => a[c.id]?.[0]).length;
  return {rated, total: crits(p).length, verdict: verdictOf(p, resp)?.[0] || '', state: !rated && !verdictOf(p, resp)?.[0] ? 'Not started' : needsAssessing(p, resp) ? 'In progress' : 'Complete'};
}

/* ---------- Activity, derived from records ---------- */
// Each event: [date, kind, text, siteId, siteName].
// Reminders the app sent on its own: 7 and 1 days before the site's deadline, if it had not answered, declined or been deactivated by then.
function autoReminders(p, fq, rec) {
  const resp = respOf(p, rec.siteId), dl = expiry(fq, rec);
  return dl ? REMINDER_DAYS.map(n => [addDays(dl, -n), n]).filter(([d]) => d > rec.sent && d <= D.today && !(fq.closed && fq.closed.date <= d) && !(resp?.submitted && resp.submitted <= d) && !(rec.declined && rec.declined[0] <= d) && !(rec.deactivated && rec.deactivated[0] <= d)) : [];
}
const nextReminder = (p, fq, rec) => { const dl = expiry(fq, rec); return dl && !fq.closed && !respOf(p, rec.siteId)?.submitted && !rec.declined && !rec.deactivated ? REMINDER_DAYS.map(n => addDays(dl, -n)).find(d => d > D.today) : ''; };
function events(p, onlySite) {
  const ev = [], vn = id => V(p, id)?.name || 'A site', want = id => !onlySite || id === onlySite;
  for (const fq of p.questionnaires) for (const rec of fq.recipients) {
    if (!want(rec.siteId)) continue;
    const c = rec.cda || {};
    ev.push([rec.sent, 'questionnaire', (rec.resent ? 'Questionnaire resent: ' : 'Questionnaire sent: ') + fq.title + (fq.cda ? ', with CDA' : ''), rec.siteId]);
    if (rec.opened && rec.opened !== rec.sent) ev.push([rec.opened, 'questionnaire', 'Questionnaire opened', rec.siteId]);
    if (c.downloaded) ev.push([c.downloaded, 'cda', 'CDA downloaded', rec.siteId]);
    if (c.returned) ev.push([c.returned.date, 'cda', c.returned.side === 'sponsor' ? c.returned.by + ' uploaded the signed CDA' : 'Signed CDA uploaded by ' + c.returned.by, rec.siteId]);
    if (c.final) ev.push([c.final.date, 'cda', c.final.by + ' marked the CDA final' + (c.final.note ? ': ' + c.final.note : ''), rec.siteId]);
    if (rec.reminded) ev.push([rec.reminded, 'questionnaire', 'Reminder sent', rec.siteId]);
    for (const [d, n] of autoReminders(p, fq, rec)) ev.push([d, 'deadline', 'Automatic reminder: ' + (n === 1 ? '1 day' : n === 7 ? '1 week' : n + ' days') + ' before the deadline', rec.siteId]);
    if (rec.deadline && rec.deadline > fq.deadline) ev.push([rec.extended || rec.sent, 'deadline', 'Deadline extended for this site to ' + dayY(rec.deadline), rec.siteId]);
    if (rec.declined) ev.push([rec.declined[0], 'decline', 'Declined: “' + rec.declined[1] + '”', rec.siteId]);
    if (rec.deactivated) ev.push([rec.deactivated[0], 'questionnaire', 'Questionnaire deactivated', rec.siteId]);
  }
  for (const s of p.responses) {
    if (!want(s.siteId)) continue;
    for (const c of s.siteQuestions) { ev.push([c.date, 'question', 'Site question: ' + c.q, s.siteId]); if (c.a) ev.push([c.aDate, 'question', 'Answer to site question sent', s.siteId]); }
    if (s.submitted) ev.push([s.submitted, 'response', 'Response received', s.siteId]);
    for (const f of s.followups) { ev.push([f.date, 'followup', 'Follow-up sent: ' + f.q, s.siteId]); if (f.a) ev.push([f.aDate, 'followup', 'Follow-up reply received', s.siteId]); }
    if (!onlySite) {
      const byDay = {};
      for (const a of Object.values(p.assessments[s.id] || {})) if (a[0]) { const k = a[3] + '|' + a[2] + '|' + (a[4] ? 1 : ''); byDay[k] = (byDay[k] || 0) + 1; }
      for (const [k, n] of Object.entries(byDay)) { const [d, by, drafted] = k.split('|'); ev.push([d, 'assessment', by + (drafted ? ' drafted ratings for ' : ' rated ') + plural(n, 'criterion', 'criteria'), s.siteId]); }
      const vd = p.verdicts[s.id]; if (vd?.[0]) ev.push([vd[3], 'assessment', vd[2] + ' gave an overall verdict: ' + vd[0], s.siteId]);
    }
  }
  for (const v of p.sites) if (want(v.id)) for (const c of v.colleagues || []) ev.push([c.date, 'colleague', c.by + ' added ' + c.name + ' as a colleague', v.id]);
  if (!onlySite) {
    for (const n of p.scope.notes) ev.push([n.date, 'note', n.by + ' added an internal note', '']);
    for (const v of p.sites) if (v.suggested) ev.push([v.suggested.date, 'site', v.suggested.by + ' suggested the site', v.id]);
    if (p.selection) ev.push([p.selection.date, 'selection', 'Selection recorded', '']);
    for (const fq of p.questionnaires) {
      for (const x of fq.extensions || []) if (!x.sites) ev.push([x.date, 'deadline', x.by + ' extended the deadline of ' + fq.title + ' to ' + dayY(x.to), '']);
      if (fq.closed) ev.push([fq.closed.date, 'deadline', fq.closed.by + ' closed ' + fq.title, '']);
      else if (fqState(p, fq) === 'Past deadline') ev.push([fq.deadline, 'deadline', 'Deadline passed: ' + fq.title, '']);
    }
  }
  if (p.selection) for (const [o, [k, d]] of Object.entries(p.selection.notices)) if (d && want(o)) ev.push([d, 'selection', k + ' notice sent', o]);
  return ev.filter(e => e[0]).sort((a, b) => b[0].localeCompare(a[0])).map(e => [...e, e[3] ? vn(e[3]) : '']);
}
// Actionable updates for one site, newest first: [date, kind, text, by]. Opening a questionnaire, downloading
// the CDA and segment changes are not actionable and are left out.
function siteEvents(p, sid) {
  const ev = [], x = recipientOf(p, sid), resp = respOf(p, sid), v = V(p, sid);
  if (v.qualDone) ev.push([v.qualDone.date, 'qualification', 'Requirements checked', v.qualDone.by]);
  if (x) {
    const {rec} = x, c = rec.cda || {};
    ev.push([rec.sent, 'questionnaire', rec.resent ? 'Questionnaire resent' : 'Questionnaire sent', D.user.name]);
    if (c.returned) ev.push([c.returned.date, 'cda', 'Signed CDA returned', c.returned.by]);
    if (c.final) ev.push([c.final.date, 'cda', 'CDA marked final', c.final.by]);
    if (rec.reminded) ev.push([rec.reminded, 'questionnaire', 'Reminder sent', D.user.name]);
    if (rec.declined) ev.push([rec.declined[0], 'decline', 'Site declined', contact(p, rec.to[0]).name]);
    if (rec.deactivated) ev.push([rec.deactivated[0], 'questionnaire', 'Questionnaire deactivated', D.user.name]);
  }
  for (const c of v.colleagues || []) ev.push([c.date, 'colleague', 'Colleague added: ' + c.name, c.by]);
  if (resp) {
    for (const c of resp.siteQuestions) { ev.push([c.date, 'question', 'Site question received', c.by]); if (c.a) ev.push([c.aDate, 'question', 'Site question answered', c.aBy]); }
    if (resp.submitted) ev.push([resp.submitted, 'response', 'Response received', resp.by]);
    for (const f of resp.followups) { ev.push([f.date, 'followup', 'Follow-up sent', f.by]); if (f.a) ev.push([f.aDate, 'followup', 'Follow-up reply received', f.aBy]); }
    if (assessSummary(p, resp)?.state === 'Complete') {
      const last = [...Object.values(assessOf(p, resp)), verdictOf(p, resp)].filter(a => a?.[3]).sort((a, b) => b[3].localeCompare(a[3]))[0];
      ev.push([last[3], 'assessment', 'Assessment completed', last[2]]);
    }
  }
  const n = p.selection?.notices[sid]; if (n?.[1]) ev.push([n[1], 'selection', n[0] + ' notice sent', D.user.name]);
  return ev.map((e, i) => [...e, i]).filter(e => e[0]).sort((a, b) => b[0].localeCompare(a[0]) || b[4] - a[4]);
}

/* ---------- Small UI pieces ---------- */
const tag = (t, cls = '') => '<span class="tag ' + cls + '">' + E(t) + '</span>';
const ratingCls = {Strong: 'good', Viable: 'info', Weak: 'risk', 'Needs clarification': 'warn'};
const ratingTag = r => r ? tag(r, ratingCls[r]) : '<span class="tag muted-tag">Not assessed</span>';
const levelTag = l => l ? tag(l, l === 'Required' ? 'good' : '') : '';
const kindTag = k => tag(k, k === 'Inclusion' ? 'info' : 'warn');
const projCls = {Scoping: '', Collecting: 'info', Evaluating: 'warn', 'Sites selected': 'good'};
const hue = n => Math.abs([...n].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)) % 360;
const initials = n => n.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
// One label for who and when, used everywhere.
const meta = (name, date, extra) => '<span class="meta">' + (A[name] ? '<i class="av ai">' + A[name] + '</i>' : '<i class="av" style="--h:' + hue(name || '?') + '">' + E(initials(name || '?')) + '</i>') + '<span>' + E(name) + (date ? ' · ' + when(date) : '') + (extra ? ' · ' + E(extra) : '') + '</span></span>';
const fileChips = (files, locked) => (files || []).length ? '<div class="files">' + files.map(f => (locked?.(f) ? '<span class="file-chip locked" title="Available once the CDA is final">' + i15(I.lock) + '<span>' + E(f.name) + '</span><small>After CDA</small></span>' : '<a class="file-chip" href="#" data-file="' + E(f.id || '') + '">' + i15(I.file) + '<span>' + E(f.name) + '</span><small>' + E(f.size || '') + '</small></a>')).join('') + '</div>' : '';
const stack = (parts, titleText) => '<span class="stack" title="' + E(titleText) + '">' + parts.filter(([n]) => n).map(([n, c]) => '<i class="' + c + '" style="flex:' + n + '"></i>').join('') + '</span>';
const kindIcon = (k, cls) => '<span class="kind' + (cls ? ' ' + cls : '') + '" style="--k:' + KIND[k][0] + '">' + icon(I[KIND[k][1]], 1.9) + '</span>';
const segDot = sg => '<i class="seg-dot" style="--s:' + SEG_COLOR[sg] + '"></i>';
// Stage picker: Longlist and Shortlist until a questionnaire is sent, the automatic stage (choosing it clears a decision), and the decisions.
function segSelect(p, v, attr) {
  const st = stageOf(p, v), sent = !!recipientOf(p, v.id), o = (val, label, on, dis) => '<option value="' + E(val) + '"' + (on ? ' selected' : '') + (dis ? ' disabled' : '') + '>' + E(label) + '</option>';
  const auto = sent ? stageOf(p, {...v, segment: ''}) : '';
  return '<select class="stage-select seg" style="--s:' + SEG_COLOR[st] + '" ' + attr + '="' + v.id + '" aria-label="Stage for ' + E(v.name) + '">' +
    '<optgroup label="Before sending">' + STAGE_BEFORE.map(sg => o(sg, sg, st === sg, sent)).join('') + '</optgroup>' +
    '<optgroup label="Follows the questionnaire">' + STAGE_AUTO.map(sg => o(sg === auto ? '__auto' : sg, sg, st === sg, sg !== auto)).join('') + '</optgroup>' +
    '<optgroup label="Decision">' + STAGE_DECISION.map(sg => o(sg, sg, st === sg, false)).join('') + '</optgroup></select>';
}
const meter = (pct, color) => '<span class="meter"><i style="width:' + Math.min(100, Math.round(pct)) + '%' + (color ? ';background:' + color : '') + '"></i></span>';
function notify(msg) { const n = $('#notice'); n.textContent = msg; clearTimeout(notify.t); notify.t = setTimeout(() => n.textContent = '', 2800); }
// Inside a panel only the host's own assistant: "Ask <assistant>", which sends the request into the chat.
const assistantButton = (name, verb, kind, hostVerb) => HOST ? '<button type="button" class="assistant-link" data-handoff="' + HOST.assistant + '" data-kind="' + E(kind || '') + '">' + (A[HOST.assistant] || '') + '<span>' + E(hostVerb || 'Ask') + ' ' + HOST.assistant + '</span></button>' : '<button type="button" class="assistant-link" data-handoff="' + name + '" data-kind="' + E(kind || '') + '">' + (A[name] || '') + '<span>' + E(verb) + ' ' + name + '</span></button>';
const assistantInline = (verb, kind) => HOST ? assistantButton(HOST.assistant, verb, kind) : ASSISTANTS.map(n => assistantButton(n, verb, kind)).join('');
const assistants = (verb, kind) => '<div class="assistant-actions">' + assistantInline(verb, kind) + '</div>';
const panel = (heading, body, cls = '') => '<section class="panel' + (cls ? ' ' + cls : '') + '">' + (heading ? '<h2>' + heading + '</h2>' : '') + body + '</section>';
const table = (heads, rows, cls = '') => '<div class="scroll"><table' + (cls ? ' class="' + cls + '"' : '') + '><thead><tr>' + heads.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
const intel = html => '<div class="intel-app root combined-workspace combined-extension-surface project-scope">' + html + '</div>';
const list = (cols, heads, rows, min, cls) => intel('<div class="SiteAgentWorkspace_tableViewport combined-entity-viewport' + (cls ? ' ' + cls : '') + '" tabindex="0" style="margin-top:0"><div class="SiteAgentWorkspace_tableCanvas combined-entity-canvas" style="min-width:' + min + 'px;--combined-table-width:' + min + 'px"><div class="SiteAgentWorkspace_listHeader combined-entity-header" style="' + cols + '">' + heads.map(h => '<span>' + h + '</span>').join('') + '</div><div class="SiteAgentWorkspace_resultList">' + (rows.join('') || '<p class="pad">Nothing matches.</p>') + '</div></div></div>');
const row = (cols, cells, cls = '') => '<article class="SiteAgentWorkspace_resultRow combined-entity-row ' + cls + '" style="' + cols + '">' + cells.map(c => '<div class="cell">' + c + '</div>').join('') + '</article>';
const siteName = (p, id) => '<button type="button" class="site-link" data-site="' + id + '">' + E(V(p, id).name) + '</button>';
const title = (h, actions = '', sub = '', crumb = '') => '<div class="title"><div>' + (crumb || '<small class="title-project">' + E(P().name) + '</small>') + '<h1>' + h + (P().example ? '<small class="example-label">Example data</small>' : '') + (P().archived ? '<small class="example-label archived-label">Archived</small>' : '') + '</h1>' + (sub ? '<small class="title-sub">' + sub + '</small>' : '') + '</div><div class="title-actions">' + actions + '</div></div>';
// The owner is a team member who can edit (the site contact on questionnaires); a picker replaces free text.
const editors = () => D.team.filter(m => m.key !== 'reader');
const ownerSelect = (attrs, id) => '<select ' + attrs + '>' + editors().map(m => '<option value="' + E(m.id) + '"' + (m.id === id ? ' selected' : '') + '>' + E(m.name) + '</option>').join('') + (editors().some(m => m.id === id) ? '' : '<option value="" selected>' + E(P()?.owner || 'Choose') + '</option>') + '</select>';
const tabStrip = (tabs, current, attr) => '<div class="workspace-table-bar"><nav class="SiteAgentWorkspace_resultTabs" aria-label="Sections">' + tabs.map(([k, label, n, locked]) => '<button type="button" ' + attr + '="' + E(k) + '"' + (current === k ? ' aria-current="page"' : '') + '>' + (locked ? i15(I.lock) + ' ' : '') + E(label) + (n ? ' <span>' + n + '</span>' : '') + '</button>').join('') + '</nav></div>';
const link = (label, attrs) => '<button type="button" class="text-link" ' + attrs + '>' + label + '</button>';

/* ---------- Status cells shared by Sites and the site panel ---------- */
function qualCell(p, v) {
  const qs = reqs(p), c = k => qs.filter(q => fitOf(v, q) === k).length, s = qualSummary(p, v);
  return stack([[c('Meets'), 'm'], [c('Partly meets'), 'p'], [c('Does not meet'), 'n'], [c('Unknown'), 'u']], qs.map(q => q.text + ': ' + fitOf(v, q)).join('\n')) +
    '<small class="row-sub">Required ' + s.met + ' of ' + s.total + ' met' + (s.part ? ' · ' + s.part + ' partly' : '') + (s.not ? ' · ' + s.not + ' not met' : '') + (c('Unknown') ? ' · ' + c('Unknown') + ' unknown' : '') + '</small>';
}
// Contextual actions for one site, most useful first. Each is a visible button or link.
function siteActions(p, v) {
  const s = reqStatus(p, v.id), resp = respOf(p, v.id), out = [], msg = k => 'data-message="' + k + '|' + s.fq.id + '|' + v.id + '"';
  if (resp?.siteQuestions.some(c => !c.a)) out.push(['Answer question', 'data-open-resp="' + v.id + '" data-focus="site-questions"']);
  if (s.fq && cdaStatus(s.fq, s.rec) === 'Returned' && !s.rec.declined) out.push(['Mark CDA final', 'data-cda-final="' + v.id + '"']);
  if (!s.fq) {
    if (reqs(p).some(q => fitOf(v, q) === 'Unknown')) out.push(['Check requirements', 'data-site="' + v.id + '"']);
    if (!p.selection && p.questionnaires.length) out.push(['Send questionnaire', 'data-send-site="' + v.id + '"']);
  } else if (s.label === 'Past deadline') out.push(['Extend deadline', 'data-extend="' + s.fq.id + '|' + v.id + '"'], ['Deactivate', msg('deactivate')]);
  else if (isOpen(s)) out.push(['Remind', msg('remind')], ['Deactivate', msg('deactivate')]);
  else if (s.label === 'Response received') {
    if (needsAssessing(p, resp)) out.push(['Assess', 'data-open-assess="' + v.id + '"']);
    out.push(['Send follow-up', 'data-open-resp="' + v.id + '" data-focus="followups"']);
  } else if (!p.selection) out.push(['Resend', msg('resend')]);
  return out;
}
function actionsCell(p, v) {
  const a = siteActions(p, v);
  return a.length ? '<span class="actions">' + a.map(([l, attrs], i) => '<button type="button" class="' + (i ? 'text-link' : 'act') + '" ' + attrs + '>' + E(l) + '</button>').join('') + '</span>' : '<small class="muted">Nothing to do</small>';
}
function latestCell(p, v) {
  const e = siteEvents(p, v.id)[0];
  return e ? '<span class="latest">' + kindIcon(e[1], 'sm') + '<span>' + E(e[2]) + '<span class="meta-line">' + meta(e[3], e[0]) + '</span></span></span>' : '<small class="muted">Nothing yet</small>';
}
// A site that answered: a Response received tag that opens its response.
const doneTag = (sid, label = 'Response received') => '<button type="button" class="tag good tag-link" data-open-resp="' + sid + '" title="Open the response">' + label + '</button>';
const carriedLine = c => 'From ' + E(c.project) + ' · final ' + day(c.date);
function cdaCell(p, v) {
  const x = recipientOf(p, v.id);
  if (!x) return v.cdaCarried ? '<span class="cell-line wrap">' + tag('Final elsewhere', 'good') + '</span><small class="row-sub">' + carriedLine(v.cdaCarried) + '</small>' : '<span class="cell-line wrap"><small class="muted">No questionnaire yet</small>' + (!p.selection && p.questionnaires.length ? link('Send', 'data-send-site="' + v.id + '"') : '') + '</span>';
  const st = cdaStatus(x.fq, x.rec), c = x.rec.cda || {};
  if (!st) return '<small class="muted">No CDA</small>';
  const sub = st === 'Final' ? day(c.final.date) + ' · ' + E(c.final.by) + (c.final.note ? ' · ' + E(c.final.note) : c.returned ? '' : ' · no document') : st === 'Returned' ? day(c.returned.date) + ' · ' + E(c.returned.by) : st === 'Downloaded' ? day(c.downloaded) : 'Sent ' + day(x.rec.sent);
  // Every status has its next step: remind or mark final (a person can confirm a CDA signed outside the app at any time), undo once final.
  const live = !x.rec.declined && !x.rec.deactivated && !x.fq.closed, acts = !live ? [] : st === 'Final' ? (c.carried ? [] : [['Undo final', 'data-cda-undo="' + v.id + '"']]) : st === 'Returned' ? [['Mark final', 'data-cda-final="' + v.id + '"']] : [['Remind', 'data-message="cdaRemind|' + x.fq.id + '|' + v.id + '"'], ['Mark final', 'data-cda-final="' + v.id + '"']];
  return '<span class="cell-line wrap">' + tag(st, CDA_CLS[st]) + acts.map(([l, a]) => link(l, a)).join('') + '</span><small class="row-sub">' + sub + (c.reminded && st !== 'Final' ? ' · reminded ' + day(c.reminded) : '') + (x.rec.declined ? ' · site declined' : x.rec.deactivated ? ' · deactivated' : '') + '</small>';
}
function fqCell(p, v) {
  const s = reqStatus(p, v.id);
  if (!s.fq) return '<small class="muted">No questionnaire</small>';
  const state = {Closed: ['Closed ' + day(s.date), ''], Deactivated: ['Deactivated ' + day(s.date), ''], 'Past deadline': ['Past deadline', 'warn']}[s.label];
  const own = s.rec.deadline && s.rec.deadline > s.fq.deadline;
  return '<span class="cell-line wrap"><span class="item-name">' + E(s.fq.title) + '</span>' + link('View questionnaire', 'data-open-questionnaire="' + s.fq.id + '"') + '</span>' +
    '<small class="row-sub">Sent ' + day(s.rec.sent) + (['Closed', 'Deactivated'].includes(s.label) ? '' : (s.rec.opened ? ' · opened ' + day(s.rec.opened) : ' · not opened') + ' · deadline ' + day(expiry(s.fq, s.rec)) + (own ? ' (extended)' : '')) + '</small>' + (state ? tag(state[0], state[1]) : '');
}
function responseCell(p, v) {
  const resp = respOf(p, v.id), s = reqStatus(p, v.id);
  if (s.label === 'Site declined') return tag('Declined', 'risk') + '<small class="row-sub">' + dayY(s.date) + (s.note ? ' · “' + E(s.note) + '”' : '') + '</small>';
  if (s.label === 'Waiting for CDA') return tag('Waiting for CDA', 'warn') + '<small class="row-sub">Questions open once the CDA is final</small>';
  if (!resp) return s.fq && isOpen(s) ? tag(s.label === 'Past deadline' ? 'Late' : 'Awaiting', s.label === 'Past deadline' ? 'warn' : '') + '<small class="row-sub">' + (s.label === 'Past deadline' ? 'Deadline was ' : 'Due ') + day(expiry(s.fq, s.rec)) + '</small>' : '<small class="muted">—</small>';
  const lk = link('View response', 'data-open-resp="' + v.id + '"');
  if (!resp.submitted) return '<span class="cell-line wrap">' + tag('In progress', 'info') + lk + '</span><small class="row-sub">Started ' + day(resp.started) + (s.fq ? (s.label === 'Past deadline' ? ' · deadline was ' : ' · due ') + day(expiry(s.fq, s.rec)) : '') + '</small>';
  const of = resp.followups.filter(f => !f.a).length;
  return '<span class="cell-line wrap">' + doneTag(v.id) + (s.fq && isLate(s.fq, s.rec, resp) ? tag('Late', 'warn') : '') + '</span><small class="row-sub">' + dayY(resp.submitted) + (of ? ' · ' + plural(of, 'follow-up') + ' awaiting reply' : '') + '</small>';
}
function assessCell(p, v) {
  const resp = respOf(p, v.id), a = assessSummary(p, resp);
  if (!a) return '<small class="muted">—</small>';
  const as = assessOf(p, resp), c = k => crits(p).filter(cr => as[cr.id]?.[0] === k).length;
  return stack([[c('Strong'), 'm'], [c('Viable'), 'v'], [c('Needs clarification'), 'p'], [c('Weak'), 'n'], [a.total - a.rated, 'u']], crits(p).map(cr => cr.text + ': ' + (as[cr.id]?.[0] || 'Not assessed')).join('\n')) +
    '<span class="score-line"><small>' + a.rated + ' of ' + a.total + ' rated' + (a.verdict ? ' · ' + E(a.verdict) : '') + '</small>' + link('View assessment', 'data-open-assessment="' + v.id + '"') + '</span>';
}

/* ---------- Header and rail ---------- */
// Sidebar toggle in the header: hides the rail for more room; remembered in this browser.
const railHidden = () => document.body.classList.contains('rail-hidden') || (S.railInit !== true && (() => { try { return localStorage.getItem('feasibility.rail') === 'hidden'; } catch (e) { return false; } })());
function setRail(hide, save) {
  S.railInit = true; document.body.classList.toggle('rail-hidden', hide);
  const tg = $('#pipeline-header').shadowRoot?.querySelector('.rail-toggle'), l = hide ? 'Show sidebar' : 'Hide sidebar';
  if (tg) { tg.setAttribute('aria-label', l); tg.title = l; tg.setAttribute('aria-expanded', String(!hide)); }
  if (save) try { localStorage.setItem('feasibility.rail', hide ? 'hidden' : 'shown'); } catch (e) {}
}
function renderHeader() {
  const root = $('#pipeline-header')?.shadowRoot; if (!root) return;
  const nav = root.querySelector('.assistant-actions'), tg = root.querySelector('.rail-toggle');
  if (tg) { tg.hidden = S.surface === 'supplier'; setRail(railHidden()); tg.onclick = () => setRail(!railHidden(), true); }
  // Site page: who is signed in, Add a colleague and Sign out. Inside an assistant's panel: Open app only. On the website:
  // each assistant this page offers.
  nav.innerHTML = S.surface === 'supplier'
    ? (S.preview ? '' : (VX ? '<span style="color:#d8e6dd;font-size:14px">' + E(VX.contact.name) + ' · ' + E(VX.site) + '</span>' + (['open', 'submitted'].includes(VX.state) ? '<button type="button" class="assistant-link" data-sup-colleague>Add a colleague</button>' : '') : '') + '<button type="button" class="assistant-link" data-sup-signout>Sign out</button>')
    : HOST ? '<a class="assistant-link" href="#" data-open-app style="white-space:nowrap">' + icon(I.external, 2).replace('<svg ', '<svg class="assistant-mark" width="18" height="18" ') + '<span>Open app</span></a>'
    : ASSISTANTS.map(n => '<a class="assistant-link" href="#" data-handoff="' + n + '">' + (A[n] || '') + '<span>Open in ' + n + '</span></a>').join('');
  nav.onclick = e => {
    const b = e.target.closest('[data-handoff],[data-sup-signout],[data-sup-colleague],[data-open-app]'); if (!b) return; e.preventDefault();
    if (b.dataset.openApp != null) HOST.openLink(appUrl()); else if (b.dataset.supSignout != null) C.signOut(); else if (b.dataset.supColleague != null) colleagueDrawer(); else handoff(b.dataset.handoff, '');
  };
}
// The screen as an in-app link (see fromHash), so Open app lands where the user is.
function currentHash() {
  if (S.view === 'settings') return 'settings/' + S.settingsTab;
  if (S.view === 'projects' || !S.projectId) return 'projects';
  const tail = S.view === 'questionnaires' ? S.qId || (S.building && S.building !== 'new' && !S.building.startsWith('edit') ? S.building : '') : S.view === 'responses' ? S.respId : S.view === 'assessment' && S.atab === 'Custom views' ? 'views' + (S.viewId ? '/' + S.viewId : '') : '';
  return [S.projectId, S.view, tail].filter(Boolean).join('/');
}
function appUrl() { return webUrl(currentHash()); }
function webUrl(hash) { return 'https://feasibility.trialagents.com/?workspace=' + encodeURIComponent(D.workspace) + '#' + hash; }
function renderRail() {
  const on = k => S.view === k || (k === 'sites' && S.view === 'responses');
  const btn = (k, t) => '<button data-tab="' + t + '" data-nav="' + k + '" class="' + (on(k) ? 'active' : '') + '" aria-label="' + t + '" title="' + t + '">' + icon(I[k]) + '<span>' + (k === 'questionnaires' ? 'FQs' : t) + '</span></button>';
  $('#rail').innerHTML = '<nav class="rail-nav" aria-label="Workspace tabs">' + btn('projects', 'Projects') + '<div class="rail-sep"></div>' + PAGES.map(([k, t]) => btn(k, t)).join('') + '</nav>' +
    btn('settings', 'Settings') + '<div class="sidebar-identity" title="' + E(D.user.email) + '"><span class="account-initials" aria-hidden="true">' + D.user.initials + '</span><small>' + E(D.user.email) + '</small></div>';
}

/* ---------- Projects ---------- */
function renderProjects() {
  const cols = 'grid-template-columns: minmax(280px, 2.4fr) 130px 90px minmax(150px, 1fr) minmax(140px, 1fr);';
  const shown = D.projects.filter(p => Boolean(p.archived) === S.archivedList), nArch = D.projects.filter(p => p.archived).length;
  const rows = shown.map(p => { const recs = p.questionnaires.reduce((n, r) => n + r.recipients.length, 0); return row(cols, ['<button type="button" class="item-link" data-open-project="' + p.id + '">' + E(p.name) + '</button>' + (p.example ? ' <small class="example-label">Example data</small>' : '') + '<small class="row-sub">' + E(p.description) + (p.archived ? ' · archived ' + dayY(p.archived) + (p.archivedBy ? ' by ' + E(p.archivedBy) : '') : '') + '</small>', tag(p.status, projCls[p.status]), String(p.sites.length || '—'), recs ? submitted(p).length + ' of ' + recs + ' received' : '—', meta(p.owner)], p.id === S.projectId ? 'current' : ''); });
  const toggle = nArch || S.archivedList ? '<div class="view-toggle"><div class="segmented" role="group" aria-label="Projects"><button type="button" data-show-archived="0" aria-pressed="' + !S.archivedList + '">Active</button><button type="button" data-show-archived="1" aria-pressed="' + S.archivedList + '">Archived · ' + nArch + '</button></div></div>' : '';
  return '<div class="title"><div><h1>Projects</h1><small class="title-sub">One project for each feasibility: a pre-screen or a full feasibility for one study.</small></div><div class="title-actions">' + (D.role === 'reader' ? '' : '<button class="primary" data-new-project>＋ New project</button>') + '</div></div>' + toggle +
    (shown.length ? list(cols, ['Project', 'Status', 'Sites', 'Responses', 'Owner'], rows, 900) : '<section class="panel empty-panel"><div><h2>' + (S.archivedList ? 'No archived projects' : 'No projects yet') + '</h2><p>' + (S.archivedList ? 'Archived projects are listed here, read-only, until you restore them.' : 'Create a project for each feasibility: a pre-screen or a full feasibility for one study.') + '</p></div></section>');
}
// Archive, restore and the example project's delete button: the project owner or the workspace owner.
const canArchive = p => D.role === 'owner' || p.ownerId === D.user.id;
const openQuestionnaires = p => p.questionnaires.filter(fq => fq.recipients.length && !fq.closed && fq.recipients.some(r => r.state === 'open'));
const firstActive = () => D.projects.find(p => !p.archived)?.id || null;
const projectButtons = p => (p.example && canArchive(p) ? '<button data-delete-example="' + p.id + '">Delete example project</button>' : '') + (canArchive(p) && D.role !== 'reader' ? (p.archived ? '<button class="primary" data-restore-project="' + p.id + '">Restore project</button>' : '<button data-archive-project="' + p.id + '">Archive</button>') : '');

/* ---------- Overview: assembled from records only ---------- */
function fqBar(p, fq) {
  const n = k => fq.recipients.filter(rec => reqStatus(p, rec.siteId).label === k).length;
  return stack([[n('Response received'), 'm'], [n('In progress'), 'v'], [n('Opened'), 'o'], [n('Waiting for CDA'), 'p'], [n('Sent'), 'u'], [n('Past deadline'), 'p'], [n('Site declined'), 'n'], [n('Closed') + n('Deactivated'), 'x']], '');
}
// Every figure is a sum of the sites' answers (or the scope's target); anything assumed lives in Custom views.
function projectionPanel(p) {
  const d = p.scope.design, retro = p.scope.period?.kind === 'lookback';
  if (!submitted(p).length) return '<p class="pad">Appears once sites respond.</p>';
  const qs = p.questionnaires.flatMap(allQs), el = qs.find(q => q.type === 'eligibility'), en = qs.find(q => q.metric === 'enrolment_rate');
  const groups = [['Selected and pre-selected', ['Selected', 'Pre-selected']], ['With backup sites', ['Selected', 'Pre-selected', 'Backup']], ['All responding sites', null]].map(([l, segs]) => [l, projection(p, segs)]).filter(([, x]) => x.n);
  const part = (k, x) => x[k] < x.n ? ' <small class="muted">(' + x[k] + ' of ' + x.n + ' sites answered)</small>' : '';
  const scen = p.views.find(v => v.kind === 'Scenario');
  return '<div class="pad proj" style="padding-top:18px;padding-bottom:18px"><p class="muted panel-lead" style="padding:0 0 12px">Target: ' + E(d.target) + ' patients at ' + E(d.sites) + ' sites. Sums of the sites’ answers' + (el ? ' to “' + E(el.final_row || el.text) + '”' : '') + (en && !retro ? ' and “' + E(en.text) + '”' : '') + '; nothing is scaled or assumed.</p>' +
    groups.map(([l, x]) => '<div class="proj-row"><span class="proj-label">' + l + '<small>' + plural(x.n, 'site') + '</small></span><span class="proj-val">' + (retro
      ? '<span class="proj-line"><span><strong>' + num(x.eligible) + '</strong> eligible in the look-back' + part('withElig', x) + '</span><small>' + Math.round(x.eligible / d.target * 100) + '% of the target</small></span>' + meter(x.eligible / d.target * 100, '#2f8a64')
      : '<span class="proj-line"><span><strong>' + num(x.eligible) + '</strong> eligible a year' + part('withElig', x) + ' · <strong>' + num(x.rate) + '</strong> a month' + part('withRate', x) + '</span><small>' + (x.months ? 'About ' + plural(x.months, 'month') + ' to randomise ' + d.target : x.withRate ? 'Months to target once every site gives a rate' : 'No enrolment answers yet') + '</small></span>' + meter(x.rate ? Math.min(100, x.rate * 12 / d.target * 100) : 0, '#2f8a64')) + '</span></div>').join('') +
    '<p class="muted" style="font-size:13px;margin:4px 0 0">' + (retro ? 'The bar is the share of the target.' : 'The bar is the share of the target randomised in 12 months at the stated rates.') + (scen ? ' Scenarios with the scope’s assumptions, such as consent and screen failure: ' + link(E(scen.title), 'data-open-view="' + scen.id + '"') + '.' : '') + '</p></div>';
}
function renderOverview(p) {
  const subs = submitted(p), toAssess = subs.filter(r => needsAssessing(p, r)), oc = openSQ(p), of = openFollow(p), cf = cdaToFinalise(p);
  const statuses = p.sites.map(v => [v, reqStatus(p, v.id)]), withReq = statuses.filter(([, s]) => s.fq);
  const open = statuses.filter(([, s]) => isOpen(s)), nextExp = open.map(([, s]) => expiry(s.fq, s.rec)).filter(d => d && d >= D.today).sort()[0], late = p.questionnaires.filter(fq => fqState(p, fq) === 'Past deadline');
  const withCda = withReq.filter(([, s]) => s.fq.cda && !s.rec.declined), finals = withCda.filter(([, s]) => cdaStatus(s.fq, s.rec) === 'Final').length;
  const assessed = subs.length - toAssess.length, nextMs = p.scope.milestones.find(m => m.date >= D.today);
  const kpi = (k, label, value, sub, pct) => '<div class="kpi" style="--k:' + KIND[k][0] + '"><div class="kpi-head">' + kindIcon(k) + '<small>' + label + '</small></div><strong>' + value + '</strong>' + (pct != null ? meter(pct, KIND[k][0]) : '') + '<small class="kpi-sub">' + sub + '</small></div>';
  const kpis = '<div class="kpis">' +
    kpi('response', 'Responses received', subs.length + '<span> of ' + withReq.length + '</span>', open.length ? plural(open.length, 'site') + ' still answering' + (late.length ? ' · deadline passed' : nextExp ? ' · next deadline ' + day(nextExp) : '') : 'No questionnaires open', withReq.length ? subs.length / withReq.length * 100 : 0) +
    kpi('cda', 'CDAs final', withCda.length ? finals + '<span> of ' + withCda.length + '</span>' : '—', cf.length ? plural(cf.length, 'signed CDA') + ' waiting for you' : withCda.length ? 'None waiting for you' : 'No questionnaire with a CDA', withCda.length ? finals / withCda.length * 100 : null) +
    kpi('assessment', 'Responses assessed', assessed + '<span> of ' + subs.length + '</span>', toAssess.length ? toAssess.length + ' to assess' : subs.length ? 'All assessed' : 'Nothing to assess yet', subs.length ? assessed / subs.length * 100 : 0) +
    kpi('milestone', 'Next milestone', nextMs ? daysTo(nextMs.date) + '<span> days</span>' : '—', nextMs ? E(nextMs.text) + ' · ' + dayY(nextMs.date) : 'No upcoming milestones') + '</div>';
  const attention = [
    ...late.map(fq => { const o = outstanding(p, fq); return ['deadline', fq.deadline, '', 'Deadline passed: ' + fq.title, submitted(p, fq.id).length + ' of ' + fq.recipients.length + ' sites answered' + (o.length ? ' · no answer yet from ' + o.map(r => V(p, r.siteId).name + (pastDeadline(fq, r) ? '' : ' (until ' + day(expiry(fq, r)) + ')')).join(', ') : '') + ' · close it or extend the deadline', link('Extend', 'data-extend="' + fq.id + '"') + link('Close', 'data-close-fq="' + fq.id + '"')]; }),
    ...oc.map(([r, c]) => ['question', c.date, r.siteId, 'Site question', c.q, link('Answer', 'data-open-resp="' + r.siteId + '" data-focus="site-questions"')]),
    ...cf.map(([fq, rec]) => ['cda', rec.cda.returned.date, rec.siteId, 'Signed CDA returned', (rec.cda.returned.side === 'sponsor' ? 'Uploaded by ' : 'Uploaded by the site · ') + rec.cda.returned.by + ' · ' + holdLower(fq), link('Mark final', 'data-cda-final="' + rec.siteId + '"')]),
    ...toAssess.map(r => { const u = unassessed(p, r).length; return ['assessment', r.submitted, r.siteId, 'Response to assess', (u ? u + ' of ' + crits(p).length + ' criteria not rated' : 'All criteria rated') + (verdictOf(p, r)?.[0] ? '' : ' · no overall verdict'), link('Assess', 'data-open-assess="' + r.siteId + '"')]; }),
    ...of.map(([r, f]) => ['followup', f.date, r.siteId, 'Follow-up awaiting reply', f.q, link('View', 'data-open-resp="' + r.siteId + '" data-focus="followups"')]),
    ...open.filter(([v, s]) => s.label !== 'Past deadline' && !respOf(p, v.id)?.submitted && cdaStatus(s.fq, s.rec) !== 'Returned').map(([v, s]) => s.label === 'Waiting for CDA'
      ? ['cda', s.rec.cda?.downloaded || s.rec.sent, v.id, 'CDA not returned', 'Sent ' + day(s.rec.sent) + (s.rec.cda?.downloaded ? ' · downloaded ' + day(s.rec.cda.downloaded) : ' · not downloaded'), link('Remind', 'data-message="remind|' + s.fq.id + '|' + v.id + '"')]
      : ['questionnaire', s.date, v.id, 'No response yet', s.fq.title + ' · ' + s.label.toLowerCase() + ' · due ' + day(expiry(s.fq, s.rec)), link('Remind', 'data-message="remind|' + s.fq.id + '|' + v.id + '"')]),
    ...statuses.filter(([v, s]) => !s.fq && ['Shortlist', 'Pre-selected'].includes(v.segment) && !p.selection).map(([v]) => ['questionnaire', '', v.id, 'No questionnaire sent', 'Stage: ' + v.segment, link('Send questionnaire', 'data-send-site="' + v.id + '"')]),
  ];
  const attRows = attention.map(([k, d, vid, w, t, b]) => '<div class="feed-row">' + kindIcon(k) + '<div><span class="feed-title">' + (vid ? siteName(p, vid) + ' <span class="muted">·</span> ' + E(w) : '<span class="item-name">' + E(w) + '</span>') + '</span><small class="row-sub">' + E(t) + '</small></div><div class="feed-end">' + (d ? '<small class="muted">' + day(d) + '</small>' : '') + b + '</div></div>').join('');
  const segs = SEGMENTS.map(sg => [sg, p.sites.filter(v => stageOf(p, v) === sg)]).filter(([, vs]) => vs.length);
  const segPanel = segs.length ? '<div class="pad" style="padding-top:0"><span class="seg-bar">' + segs.map(([sg, vs]) => '<i style="flex:' + vs.length + ';background:' + SEG_COLOR[sg] + '" title="' + sg + ': ' + vs.length + '"></i>').join('') + '</span>' +
    segs.map(([sg, vs]) => '<div class="seg-row">' + segDot(sg) + '<span class="seg-name">' + E(sg) + '</span><span class="seg-n">' + vs.length + '</span><span class="seg-sites">' + vs.map(v => siteName(p, v.id)).join(', ') + '</span></div>').join('') + '</div>' : '<p class="pad">No sites yet.</p>';
  const fqPanel = p.questionnaires.length ? p.questionnaires.map(fq => '<div class="req-row"><div class="req-row-head"><button class="item-link" data-open-questionnaire="' + fq.id + '">' + E(fq.title) + '</button><small class="muted">' + (fq.recipients.length ? submitted(p, fq.id).length + ' of ' + fq.recipients.length + ' received' : 'Draft') + '</small></div>' + (fq.recipients.length ? fqBar(p, fq) : '') + statChips(p, fq) + '</div>').join('') : '<p class="pad">No questionnaires yet.</p>';
  const ms = p.scope.milestones, msPanel = ms.length ? '<ol class="ms-track">' + ms.map(m => { const st = m.date < D.today ? 'done' : m === nextMs ? 'next' : ''; return '<li class="' + st + '"><i></i><span>' + E(m.text) + '</span><small>' + dayY(m.date) + (st === 'next' ? ' · in ' + plural(daysTo(m.date), 'day') : '') + '</small></li>'; }).join('') + '</ol>' : '<p class="pad">No milestones yet. Add them in Scope.</p>';
  const ev = events(p).slice(0, 8).map(([d, k, t, , vn]) => '<div class="feed-row compact">' + kindIcon(k, 'sm') + '<div>' + (vn ? '<span class="item-name">' + E(vn) + '</span> <span class="muted">·</span> ' : '') + E(t) + '</div><div class="feed-end"><small class="muted">' + day(d) + '</small></div></div>').join('');
  return title(E(p.name), tag(p.status, projCls[p.status]) + projectButtons(p) + (p.selection || p.archived || D.role === 'reader' ? '' : '<button class="primary" data-new-questionnaire>＋ New questionnaire</button>'), E(p.description) + (p.archived ? ' · Archived ' + dayY(p.archived) + ': read-only until restored.' : ''), ' ') +
    (p.selection ? selectionPanel(p) : '') + kpis +
    '<div class="split"><div>' + panel('Needs your attention' + (attention.length ? ' <span class="count">' + attention.length + '</span>' : ''), attention.length ? '<div class="feed">' + attRows + '</div>' : '<p class="pad">Nothing needs your attention.</p>') +
    panel('Recent activity', ev ? '<div class="feed">' + ev + '</div>' : '<p class="pad">No activity yet.</p>') + '<p class="muted small-note">Everything on this page is calculated from what happens in the project: questionnaires, CDAs, responses, questions, ratings and notes.</p></div><div>' +
    panel('Sites by stage', segPanel) + panel('Questionnaires', '<div class="pad" style="padding-top:0">' + fqPanel + '</div>') + panel('Timeline', '<div class="pad" style="padding-top:0">' + msPanel + '</div>') + '</div></div>';
}

/* ---------- Scope ---------- */
const dl = (k, v) => '<dt>' + k + '</dt><dd>' + v + '</dd>';
const designLine = d => [d.type, d.collection, d.phase].filter(Boolean).join(' · ');
function renderScope(p) {
  const b = p.scope, d = b.design || {};
  if (!b.summary) return title('Scope') + '<section class="panel empty-panel"><div><h2>Describe the study</h2><p>The design, population, eligibility criteria, counting period, facilities, site qualifications and variables. Questionnaires take their overview from here, and the eligibility and grid questions take their rows from it. Paste a synopsis to an assistant and it drafts all of this for you.</p></div><div class="example-actions"><button class="primary" data-edit-scope>Write scope</button></div>' + assistants('Draft from a synopsis in', 'scope') + '</section>';
  const sitesMeeting = q => p.sites.filter(v => fitOf(v, q) === 'Meets').length + ' of ' + p.sites.length;
  const left = panel('Study', '<dl class="details">' + dl('Summary', E(b.summary)) + dl('Design', E(designLine(d))) + dl('Indication', E(d.indication)) + dl('Population', E(d.population)) + dl('Target', E(d.target) + ' patients at ' + E(d.sites) + ' sites') + dl('Countries', E(d.countries)) + dl('Counting period', E(periodText(b))) + '</dl>') +
    panel('Eligibility criteria', b.eligibility.length ? table(['', 'Criterion', ''], b.eligibility.map(c => '<tr><td class="code">' + critCode(c) + '</td><td class="note">' + E(c.text) + '</td><td>' + kindTag(c.kind) + '</td></tr>')) : '<p class="pad">No criteria yet.</p>') +
    panel('Timeline', b.milestones.length ? table(['Milestone', 'Date'], b.milestones.map(m => '<tr><td>' + E(m.text) + '</td><td>' + dayY(m.date) + '</td></tr>')) : '<p class="pad">No milestones yet.</p>') +
    panel('Facilities and equipment', b.facilities.length ? table(['Facility or equipment', '', 'Sites that meet it'], b.facilities.map(q => '<tr><td class="note">' + E(q.text) + '</td><td>' + levelTag(q.level) + '</td><td>' + sitesMeeting(q) + '</td></tr>')) : '<p class="pad">None.</p>') +
    panel('Site qualifications', b.qualifications.length ? table(['Qualification', '', 'Sites that meet it'], b.qualifications.map(q => '<tr><td class="note">' + E(q.text) + '</td><td>' + levelTag(q.level) + '</td><td>' + sitesMeeting(q) + '</td></tr>')) : '<p class="pad">None.</p>') +
    panel('Variables to capture', b.variables.length ? table(['Variable', 'Definition'], b.variables.map(x => '<tr><td>' + E(x.text) + '</td><td class="note">' + E(x.def || '—') + '</td></tr>')) : '<p class="pad muted" style="font-size:14px">None. Variables are mostly for non-interventional and real-world studies; a grid question can take its rows from them.</p>');
  const notes = b.notes.map(n => '<div class="note-entry">' + meta(n.by, n.date) + '<p>' + E(n.text) + '</p></div>').join('') || '<p class="muted" style="font-size:14px">No notes yet.</p>';
  const right = '<section class="panel internal"><h2><span class="lock-chip">' + icon(I.lock) + '</span>Internal only<small>Never shown to sites</small></h2><div class="pad" style="padding-top:0">' +
    '<h3 class="sub-h">Assumptions</h3><p class="body-text">' + E(b.assumptions || '—') + '</p>' +
    '<h3 class="sub-h">Assessment criteria</h3><ol class="criteria">' + b.criteria.map(c => '<li>' + E(c.text) + '</li>').join('') + '</ol>' +
    '<h3 class="sub-h">Internal notes</h3>' + notes + '<textarea class="note-input" rows="2" placeholder="Add a note" id="new-note"></textarea><div style="margin-top:8px"><button type="button" data-add-note>Add note</button></div></div></section>' +
    panel('Project', '<div class="pad" style="padding-top:0"><label class="field">Owner and contact for sites' + ownerSelect('data-owner', p.ownerId) + '</label><small class="muted">Sites see the owner’s name and email in questionnaires. Changing the owner emails the new owner.' + (teamPlan() ? '' : ' Invite team members with Premium.') + '</small><dl class="details" style="padding:12px 0 0!important"><dt>Status</dt><dd>' + tag(p.status, projCls[p.status]) + '</dd><dt>Created</dt><dd>' + dayY(p.created) + '</dd></dl></div>');
  return title('Scope', '<button class="primary" data-edit-scope>Edit scope</button>') + '<div class="split"><div>' + left + '</div><div>' + right + '</div></div>';
}

/* ---------- Sites: the one place to manage sites and their responses ---------- */
function renderSites(p) {
  const head = title('Sites', '<button class="primary" data-add-site>＋ Add site</button>');
  if (!p.sites.length) return head + '<section class="panel empty-panel"><div><h2>Build a longlist</h2><p>Add sites yourself, or ask an assistant: it can rank sites and investigators with TrialAgents Intel (EU/EEA trials), search the web, or read your own list or spreadsheet. Each check it makes cites a source; gaps stay Unknown.</p></div><div class="example-actions"><button class="primary" data-add-site>Add site</button></div>' + assistants('Find sites with', 'sites') + '</section>';
  const f = S.sf, opt = (k, label, vals) => '<label style="--control-width: 150px;">' + label + '<select data-sf="' + k + '"><option value="">All</option>' + vals.map(v => '<option' + (f[k] === v ? ' selected' : '') + '>' + E(v) + '</option>').join('') + '</select></label>';
  const filters = '<div class="filters adaptive-bar"><div class="filter-line"><label style="--control-width: 170px;">Search<input type="search" data-sf="q" placeholder="Search sites" value="' + E(f.q) + '"></label>' + opt('segment', 'Stage', SEGMENTS.filter(sg => p.sites.some(v => stageOf(p, v) === sg))) + opt('cda', 'CDA', ['Sent', 'Downloaded', 'Returned', 'Final', 'No CDA']) + opt('fq', 'Questionnaire', ['No questionnaire', 'Waiting for CDA', 'Sent', 'Opened', 'In progress', 'Response received', 'Past deadline', 'Site declined', 'Closed', 'Deactivated']) + opt('assessment', 'Assessment', ['Complete', 'In progress', 'Not started']) + '<button type="button" data-sf-reset>Reset</button></div></div>';
  const match = v => {
    const s = reqStatus(p, v.id), a = assessSummary(p, respOf(p, v.id)), cda = s.fq ? cdaStatus(s.fq, s.rec) || 'No CDA' : '';
    return (!f.q || (v.name + ' ' + v.loc + ' ' + v.pi).toLowerCase().includes(f.q.toLowerCase())) && (!f.segment || stageOf(p, v) === f.segment) && (!f.cda || cda === f.cda) && (!f.fq || s.label === f.fq) && (!f.assessment || a?.state === f.assessment);
  };
  const cols = 'grid-template-columns: 48px 240px 150px 240px 220px 170px 200px 230px 210px 250px;';
  const rows = p.sites.filter(match).sort((a, b) => a.rank - b.rank).map(v => row(cols, ['<span class="combined-rank">' + v.rank + '</span>', siteName(p, v.id) + '<small class="row-sub">' + E(v.loc) + ' · ' + E(v.pi) + '</small>' + (v.suggested ? '<small class="row-sub"><span class="tag ai">Suggested by ' + E(v.suggested.by) + '</span></small>' : ''),
    segSelect(p, v, 'data-segment'), latestCell(p, v), actionsCell(p, v), cdaCell(p, v), qualCell(p, v), fqCell(p, v), responseCell(p, v), assessCell(p, v)]));
  return head + filters + list(cols, ['Rank', 'Site', 'Stage', 'Latest update', 'Actions', 'CDA', 'Requirements', 'Questionnaire', 'Response', 'Assessment'], rows, 2010, 'site-table') +
    '<p class="muted small-note">Scroll sideways for CDA, requirements, questionnaire, response and assessment; rank and site stay in view. Requirements are the scope’s facilities and site qualifications.</p>';
}
function cdaSteps(fq, rec) {
  const c = rec.cda || {}, st = cdaStatus(fq, rec), at = CDA_STEPS.indexOf(st);
  const info = {Sent: [rec.sent, ''], Downloaded: [c.downloaded, ''], Returned: [c.returned?.date, c.returned ? (c.returned.side === 'sponsor' ? 'Uploaded by ' : 'By ') + c.returned.by : ''], Final: [c.final?.date, c.final ? 'Marked by ' + c.final.by : '']};
  return '<ol class="cda-steps">' + CDA_STEPS.map((k, i) => { const [d, by] = info[k]; return '<li class="' + (d ? 'done' : i === at + 1 ? 'next' : '') + (k === 'Final' ? ' final' : '') + '"><i>' + (d ? icon(I.check, 2.4) : '') + '</i><span>' + k + '</span><small>' + (d ? day(d) : k === 'Returned' && c.final ? 'Skipped' : '—') + (by ? '<br>' + E(by) : '') + '</small></li>'; }).join('') + '</ol>';
}
function cdaSection(p, v) {
  const x = recipientOf(p, v.id);
  const carried = v.cdaCarried ? '<div class="banner good"><span>' + i15(I.check) + ' <strong>Final CDA from ' + E(v.cdaCarried.project) + '</strong>, marked final ' + dayY(v.cdaCarried.date) + ' by ' + E(v.cdaCarried.by) + '.' + (x ? '' : ' When you send a questionnaire with a CDA, you can start this site’s CDA as final.') + '</span>' + (v.cdaCarried.file ? fileChips([v.cdaCarried.file]) : '') + '</div>' : '';
  if (!x) return carried || '<p class="muted" style="font-size:14px">No questionnaire sent yet. A CDA travels with a questionnaire.</p>';
  if (!x.fq.cda) return '<p class="muted" style="font-size:14px">' + E(x.fq.title) + ' has no CDA.</p>';
  const c = x.rec.cda || {}, st = cdaStatus(x.fq, x.rec);
  return (x.rec.cda?.carried ? '' : carried) + cdaSteps(x.fq, x.rec) + '<p class="muted" style="font-size:13px;margin:8px 0">' + E(holdText(x.fq)) + '. Downloading and uploading update the status; you decide when it is final.</p>' +
    (c.returned?.file ? fileChips([c.returned.file]) : '') + (c.final?.note ? '<p style="font-size:14px;margin:6px 0">' + i15(I.note) + ' ' + E(c.final.note) + '</p>' : '') +
    '<div class="inline-add cda-actions">' + (st === 'Final' ? '<button type="button" data-cda-undo="' + v.id + '">Undo final</button>' : '<button type="button" class="primary" data-cda-final="' + v.id + '">Mark final</button>') +
    '<label class="file-btn">' + i15(I.upload) + ' Upload a signed copy<input type="file" hidden data-cda-upload="' + v.id + '"></label></div><small class="muted">A CDA becomes final only when someone marks it: a person here, or an assistant when asked.</small>';
}
function siteDrawer(sid) {
  const p = P(), v = V(p, sid), s = reqStatus(p, sid);
  const fitRows = reqs(p).map(q => { const [val, src] = v.fit?.[q.id] || ['Unknown', '']; return '<div class="assess-row"><span>' + E(q.text) + ' ' + levelTag(q.level) + '<small class="row-sub">' + (src ? E(src) : 'No source yet') + '</small></span><select class="mark mark-' + val.split(' ')[0] + '" data-fit="' + sid + ':' + q.id + '" aria-label="Requirement">' + FIT.map(x => '<option' + (x === val ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></div>'; }).join('');
  const progress = '<div class="progress-grid"><span class="label">Latest update</span><span>' + latestCell(p, v) + '</span><span class="label">Actions</span><span>' + actionsCell(p, v) + '</span>' +
    '<span class="label">Questionnaire</span><span>' + fqCell(p, v) + (isOpen(s) ? '<small class="row-sub">' + (nextReminder(p, s.fq, s.rec) ? 'Next automatic reminder ' + day(nextReminder(p, s.fq, s.rec)) + ' · ' : '') + link(s.label === 'Past deadline' ? 'Extend deadline' : 'Change deadline for this site', 'data-extend="' + s.fq.id + '|' + v.id + '"') + '</small>' : '') + '</span><span class="label">Response</span><span>' + responseCell(p, v) + '</span><span class="label">Assessment</span><span>' + assessCell(p, v) + '</span></div>';
  const comments = (v.comments || []).map(c => '<div class="note-entry">' + meta(c.by, c.date) + '<p>' + E(c.text) + '</p></div>').join('') || '<p class="muted" style="font-size:14px">No comments yet.</p>';
  const logKind = k => ({Scheduled: 'meeting', Meeting: 'meeting', Sent: 'questionnaire', Received: 'response'}[k] || (KIND[String(k).toLowerCase()] ? String(k).toLowerCase() : 'note'));
  const log = [...events(p, sid).map(([d, k, t]) => [d, k, t, '']), ...(v.log || []).map(l => [l.date, logKind(l.kind), l.text, l.by])].sort((a, b) => b[0].localeCompare(a[0]));
  const logRows = log.map(([d, k, t, by]) => '<div class="log-row' + (d > D.today ? ' future' : '') + '"><span class="log-date">' + dayY(d) + '</span><span class="latest">' + kindIcon(k, 'sm') + '<span>' + (d > D.today ? tag('Scheduled', 'info') + ' ' : '') + E(t) + (by ? ' ' + meta(by) : '') + '</span></span></div>').join('');
  const done = (v.checklist || []).filter(c => c[1]).length;
  const material = '<p class="muted" style="font-size:13px;margin:0 0 8px">Kept on the site for anything before or after selection: visit reports, budgets, contract drafts. Never shown to the site.</p>' +
    ((v.files || []).length ? '<div class="site-files">' + v.files.map(f => '<div class="site-file">' + fileChips([f]) + meta(f.by, f.date) + '</div>').join('') + '</div>' : '') +
    '<label class="file-btn">' + i15(I.upload) + ' Add files<input type="file" multiple hidden data-site-file="' + sid + '"></label>' +
    '<h3 class="sub-h" style="margin-top:14px">Checklist' + ((v.checklist || []).length ? ' · ' + done + ' of ' + v.checklist.length + ' done' : '') + '</h3>' +
    '<p class="muted" style="font-size:13px;margin:0 0 10px">Your own steps for this site, typically after selection (budget, contract, ethics, initiation visit). Add a step below, tick it when done, remove it with ✕. Never shown to the site.</p>' +
    '<div class="checklist">' + (v.checklist || []).map(([t, dn, dt], i) => '<div class="check-row"><label><input type="checkbox" data-check="' + sid + ':' + i + '"' + (dn ? ' checked' : '') + '>' + E(t) + '<small>' + (dt ? day(dt) : '') + '</small></label><button type="button" class="check-del" data-check-del="' + sid + ':' + i + '" title="Remove this step" aria-label="Remove ' + E(t) + '">✕</button></div>').join('') + '</div><div class="inline-add"><input placeholder="e.g. Site initiation visit" id="new-check"><button type="button" data-check-add="' + sid + '">Add</button></div>';
  // Assistants add only the sites the user approves, with their sources; the panel shows where a site came from.
  drawer(E(v.name), (v.suggested ? '<div class="banner info"><span>' + E(v.suggested.by) + ' added this site on ' + day(v.suggested.date) + (v.suggested.sources.length ? '. Sources: ' + v.suggested.sources.map(E).join('; ') : '') + '.</span></div>' : v.sources?.length ? '<p class="muted" style="font-size:13px;margin:0 0 8px">Sources: ' + v.sources.map(E).join('; ') + '</p>' : '') +
    '<p class="muted" style="margin:0 0 14px">' + E(v.dept) + ' · ' + E(v.loc) + ' · Investigator ' + E(v.pi) + '</p><div class="risk-summary">' + progress + '</div>' +
    '<label class="field">Stage' + segSelect(p, v, 'data-segment') + '</label>' +
    '<details open><summary>CDA</summary>' + cdaSection(p, v) + '</details>' +
    '<details open><summary>Requirements</summary><p class="muted" style="font-size:13px;margin:0 0 6px">The scope’s facilities and site qualifications, checked from answers, visits or sources.' + (v.qualDone ? ' All checked by ' + E(v.qualDone.by) + ' on ' + day(v.qualDone.date) + '.' : '') + '</p>' + fitRows + '</details>' +
    '<details open><summary>Contacts · ' + v.contacts.length + '</summary>' + (v.contacts.map(c => '<div class="contact-line"><span>' + E(c.name) + '<small>' + E(c.title) + (c.addedBy ? ' · added by ' + E(c.addedBy) : '') + (c.source === 'CTIS record' ? ' · recorded on a CTIS trial application' + (c.trial ? ' (' + E(c.trial) + ')' : '') + '; not verified' : '') + '</small></span><span>' + E(c.email) + '</span></div>').join('') || '<p class="muted" style="font-size:14px">No contacts yet.</p>') + '<div class="inline-add"><button type="button" data-add-contact="' + sid + '">＋ Add contact</button></div><small class="muted">Site contacts can also add colleagues from the site page; you are told when they do.</small></details>' +
    '<details open><summary>Files and checklist</summary>' + material + '</details>' +
    '<details open><summary>Comments</summary>' + comments + '<div class="inline-add"><input placeholder="Add a comment" id="new-comment"><button type="button" data-comment="' + sid + '">Add</button></div></details>' +
    '<details open><summary>Communication log</summary>' + (logRows || '<p class="muted">Nothing yet.</p>') + '<div class="inline-add log-add"><input type="date" id="log-date" value="' + D.today + '" aria-label="Date"><select id="log-kind" aria-label="Kind"><option>Scheduled</option><option>Meeting</option><option>Call</option><option>Sent</option><option>Received</option><option>Note</option></select><input id="log-text" placeholder="e.g. Site qualification visit"><button type="button" data-log="' + sid + '">Add</button></div></details>' +
    (s.fq || p.archived ? '' : '<p style="margin:16px 0 0">' + link('Remove this site from the project', 'data-remove-site="' + sid + '"') + '</p>'), '', {site: sid});
}

/* ---------- Questionnaires: a list of questionnaires (sites are managed on Sites) ---------- */
function statChips(p, fq) {
  if (!fq.recipients.length) return tag('Draft, not sent');
  const n = k => fq.recipients.filter(rec => reqStatus(p, rec.siteId).label === k).length;
  const parts = [['Response received', 'received', 'good'], ['In progress', 'in progress', 'info'], ['Opened', 'opened', 'info'], ['Waiting for CDA', 'waiting for CDA', 'warn'], ['Sent', 'not opened', ''], ['Past deadline', 'past deadline', 'warn'], ['Site declined', 'declined', 'risk'], ['Closed', 'closed without an answer', ''], ['Deactivated', 'deactivated', '']].filter(([k]) => n(k));
  return '<span class="chips"><span class="chip-stat total">' + plural(fq.recipients.length, 'site') + '</span>' + parts.map(([k, l, c]) => k === 'Response received' ? '<button type="button" class="chip-stat chip-link ' + c + '" data-open-resp="' + submitted(p, fq.id)[0].siteId + '" title="Open the responses; Next moves through them"><i></i>' + plural(n(k), 'response') + ' received</button>' : '<span class="chip-stat ' + c + '"><i></i>' + n(k) + ' ' + l + '</span>').join('') + '</span>';
}
const fqSub = fq => plural(fq.sections.length, 'section') + ' · ' + plural(allQs(fq).length, 'question') + ' · deadline ' + dayY(fq.deadline) + ' · ' + holdText(fq);
const deadlineActions = (p, fq, asLinks) => { const st = fqState(p, fq), b = asLinks ? (l, a) => link(l, a) : (l, a) => '<button type="button" ' + a + '>' + l + '</button>';
  return st === 'Closed' ? b('Reopen', 'data-extend="' + fq.id + '"') : st === 'Draft' ? '' : b('Extend deadline', 'data-extend="' + fq.id + '"') + b('Close', 'data-close-fq="' + fq.id + '"'); };
function deadlineBanner(p, fq) {
  const st = fqState(p, fq), o = outstanding(p, fq), n = submitted(p, fq.id).length;
  if (st === 'Past deadline') return '<div class="banner warn"><span><strong>The deadline passed on ' + dayY(fq.deadline) + '.</strong> ' + n + ' of ' + plural(fq.recipients.length, 'site') + ' answered' + (o.length ? '; ' + o.length + ' have not. Sites can still submit late until you close the questionnaire or extend the deadline.' : '. Close the questionnaire to finish collecting.') + '</span><span class="example-actions"><button type="button" data-extend="' + fq.id + '">Extend deadline</button><button type="button" class="primary" data-close-fq="' + fq.id + '">Close questionnaire</button></span></div>';
  if (st === 'Closed') return '<div class="banner info"><span><strong>Closed ' + dayY(fq.closed.date) + '</strong> by ' + E(fq.closed.by) + '. ' + n + ' of ' + plural(fq.recipients.length, 'site') + ' answered. Sites without an answer can no longer open it.</span><button type="button" data-extend="' + fq.id + '">Reopen with a new deadline</button></div>';
  if (st === 'Open') { const ext = fq.recipients.filter(r => r.deadline && r.deadline > fq.deadline).length;
    return '<div class="banner info"><span>Deadline <strong>' + dayY(fq.deadline) + '</strong>, in ' + plural(daysTo(fq.deadline), 'day') + (ext ? ' · ' + plural(ext, 'site') + ' with a later deadline' : '') + '. Sites without an answer are reminded 1 week and 1 day before.</span></div>'; }
  return '';
}
function renderQuestionnaires(p) {
  if (S.building) return renderBuilder(p);
  if (S.qId) return renderQuestionnaire(p, Q(p, S.qId));
  const head = title('Questionnaires', '<button class="primary" data-new-questionnaire>＋ New questionnaire</button>');
  if (!p.questionnaires.length) return head + '<section class="panel empty-panel"><div><h2>Prepare your first questionnaire</h2><p>A questionnaire has an overview taken from the scope, optional instructions, an optional CDA and sections of questions: patients per eligibility criterion, grids for facilities or variables, a budget and any other question. Send it to a group of sites; each site receives one questionnaire in a project.</p></div><div class="example-actions"><button class="primary" data-new-questionnaire>New questionnaire</button></div>' + assistants('Draft in', 'questionnaire') + '</section>';
  const cols = 'grid-template-columns: minmax(200px, 1.6fr) minmax(220px, 2fr) 120px 200px;';
  const rows = p.questionnaires.map(fq => row(cols, ['<button type="button" class="item-link" data-open-questionnaire="' + fq.id + '">' + E(fq.title) + '</button><small class="row-sub">' + fqSub(fq) + (fq.from ? ' · copy of ' + E(fq.from) : '') + '</small>', statChips(p, fq), (fq.deadline ? dayY(fq.deadline) : '—') + (fqState(p, fq) !== 'Draft' ? '<small class="row-sub">' + tag(fqState(p, fq), FQ_STATE_CLS[fqState(p, fq)]) + '</small>' : ''), '<span class="inline-actions">' + (fq.recipients.length ? (fqState(p, fq) === 'Open' ? '' : deadlineActions(p, fq, true)) + link('Duplicate', 'data-duplicate="' + fq.id + '"') + (fq.closed ? '' : link('Send to more sites', 'data-send="' + fq.id + '"')) : link('Edit', 'data-build="' + fq.id + '"') + link('Send', 'data-send="' + fq.id + '"')) + '</span>']));
  return head + list(cols, ['Questionnaire', 'Sites', 'Deadline', ''], rows, 840) + '<p class="muted small-note">Remind, resend or deactivate a questionnaire for one site, mark CDAs final and open responses from Sites.</p>';
}
// The overview every site sees, built from the scope and contact. lockedDocs hides files that wait for the CDA.
function overviewSection(p, fq, lockedDoc) {
  const b = p.scope, d = b.design || {}, m = p.ownerEmail ? {email: p.ownerEmail} : member(p.ownerId);
  const crit = b.eligibility.map(c => '<span class="crit-line"><span class="code">' + critCode(c) + '</span> ' + E(c.text) + '</span>').join('');
  return '<dl class="details">' + dl('From', E(p.org || org()) + ' · ' + E(p.owner) + (m ? ' · <a href="mailto:' + E(m.email) + '">' + E(m.email) + '</a>' : '')) + dl('Study', E(p.name) + '<br><span class="muted">' + E(b.summary) + '</span>') +
    dl('Design', E(designLine(d))) + dl('Indication', E(d.indication) + '<br><span class="muted">' + E(d.population) + '</span>') + dl('Target', E(d.target) + ' patients at ' + E(d.sites) + ' sites · ' + E(d.countries)) +
    dl('Timeline', b.milestones.map(x => E(x.text) + ' · ' + dayY(x.date)).join('<br>') + (b.milestones.length ? '<br>' : '') + '<span class="muted">Answers are due by ' + dayY(fq.deadline) + '.</span>') +
    dl('Eligibility', crit || '—') + dl('Counting period', E(periodText(b))) +
    dl('Facilities', b.facilities.map(q => E(q.text) + ' ' + levelTag(q.level)).join('<br>') || '—') + dl('Qualifications', b.qualifications.map(q => E(q.text) + ' ' + levelTag(q.level)).join('<br>') || '—') +
    (b.variables.length ? dl('Variables', b.variables.map(x => E(x.text)).join('<br>')) : '') + dl('Files', fileChips(fq.attachments, lockedDoc) || '—') + '</dl>';
}
function typeLine(p, q) {
  switch (q.type) {
    case 'number': return 'Number from ' + (q.min ?? '') + ' to ' + (q.max ?? '') + (q.unit ? ' ' + q.unit : '') + (q.metric ? ' · indicator: ' + METRICS[q.metric].toLowerCase() : '');
    case 'scale': return 'Scale ' + q.min + '–' + q.max;
    case 'single_choice': return 'Choose one (' + (q.display === 'radio' ? 'list' : 'drop-down') + '): ' + q.options.join(' · ');
    case 'multi_choice': return 'Choose several: ' + q.options.join(' · ');
    case 'file': return q.multiple ? 'Upload one or more files' : 'Upload a file';
    case 'eligibility': return (q.mode === 'funnel' ? 'Funnel: each row counts patients meeting it and every row above' : 'Each criterion counted on its own') + ' · ' + plural(eligRows(p, q).length, 'row') + ' · ' + periodText(p.scope).toLowerCase();
    case 'grid': return plural(gridRows(p, q).length, 'row') + (q.rows_from ? ' from the scope’s ' + q.rows_from : '') + ' × ' + q.columns.map(c => c.text).join(' · ');
    case 'budget': return q.lines.map(l => l.text + ' (' + (l.basis === 'other' ? l.basis_text || 'other' : BASIS[l.basis].toLowerCase()) + ')').join(' · ') + (q.site_lines ? ' · sites may add lines' : '');
    default: return TYPE_NAMES[q.type];
  }
}
function cdaOverview(fq) {
  if (!fq.cda) return '<p class="pad">No CDA. Everything is shown to sites when the questionnaire is sent.</p>';
  return '<div class="pad" style="padding-top:0"><h3 class="sub-h">CDA</h3>' + fileChips(fq.cda.files) + '<h3 class="sub-h">What the site sees before the CDA is final</h3>' +
    HOLD_PARTS.map(([k, l, d]) => '<div class="hold-row view"><span><span class="item-name">' + l + '</span><small class="row-sub">' + d + '</small></span>' + (fq.cda.hold[k] ? tag('Waits for CDA', 'warn') : tag('Shown at once', 'good')) + '</div>').join('') +
    (fq.cda.hold.documents ? '<p class="muted" style="font-size:13px;margin:10px 0 4px">Files that wait</p>' + fileChips(fq.attachments.filter(a => a.cda !== false)) + (fq.attachments.some(a => a.cda === false) ? '<p class="muted" style="font-size:13px;margin:10px 0 4px">Files shown at once</p>' + fileChips(fq.attachments.filter(a => a.cda === false)) : '') : '') +
    '<p class="muted" style="font-size:13px;margin-top:12px">The site always sees the invitation, the title, the instructions and the CDA itself. Status for each site, and <em>Mark final</em>, are on Sites.</p></div>';
}
function renderQuestionnaire(p, fq) {
  const tabs = [['overview', 'Overview'], ...(fq.instructions ? [['instructions', 'Instructions']] : []), ['cda', 'CDA'], ...fq.sections.map(s => [s.id, s.name, s.questions.length])];
  if (!tabs.some(t => t[0] === S.qTab)) S.qTab = 'overview';
  const idx = fq.sections.findIndex(s => s.id === S.qTab), offset = fq.sections.slice(0, Math.max(idx, 0)).reduce((n, s) => n + s.questions.length, 0);
  const body = S.qTab === 'overview' ? panel('', '<p class="pad muted" style="padding-bottom:0;font-size:14px">Filled in from the project scope and contact.</p>' + overviewSection(p, fq)) : S.qTab === 'instructions' ? panel('', '<p class="pad">' + E(fq.instructions) + '</p>') : S.qTab === 'cda' ? panel('', cdaOverview(fq))
    : panel('', fq.sections[idx].questions.map((q, i) => '<div class="qa"><div class="q"><span class="qn">' + (offset + i + 1) + '</span><span>' + E(q.text) + (q.required ? '' : ' <small class="muted">(optional)</small>') + '<small class="type-line">' + E(typeLine(p, q)) + '</small>' + (q.type === 'eligibility' || q.type === 'grid' ? rowsPreview(p, q) : '') + '</span></div></div>').join(''));
  const sent = fq.recipients.length;
  const actions = '<button data-preview-supplier>Preview as site</button>' + (sent ? (fqState(p, fq) === 'Open' ? deadlineActions(p, fq) : '') + '<button data-duplicate="' + fq.id + '">Duplicate</button>' + (fq.closed ? '' : '<button class="primary" data-send="' + fq.id + '">Send to more sites</button>') : '<button data-remove-questionnaire="' + fq.id + '">Delete draft</button><button data-build="' + fq.id + '">Edit</button><button class="primary" data-send="' + fq.id + '">Send</button>');
  return title(E(fq.title), actions, fqSub(fq), '<button class="link crumb" data-back-questionnaires>Questionnaires</button>') + '<div class="sub-chips">' + statChips(p, fq) + '</div>' + deadlineBanner(p, fq) + intel(tabStrip(tabs, S.qTab, 'data-q-tab') + '<div style="margin-top:16px">' + body + '</div>') + (sent ? '<p class="muted small-note">A sent questionnaire is not changed. Ask sites further questions with follow-ups on their response.</p>' : '');
}
const rowsPreview = (p, q) => '<span class="rows-preview">' + (q.type === 'eligibility' ? eligRows(p, q) : gridRows(p, q)).map(r => '<span>' + (r.code ? '<b>' + r.code + '</b> ' : '') + E(r.text) + '</span>').join('') + '</span>';

/* ---------- Questionnaire editor ---------- */
function questionEditor(p, q, si, qi) {
  const k = si + ':' + qi, qc = (key, extra = '') => 'data-qc="' + k + '" data-k="' + key + '"' + extra;
  let cfg = '';
  if (q.type === 'number') cfg = '<label>From<input type="number" value="' + E(q.min ?? '') + '" ' + qc('min') + '></label><label>To<input type="number" value="' + E(q.max ?? '') + '" ' + qc('max') + '></label><label>Unit<input value="' + E(q.unit || '') + '" ' + qc('unit') + ' placeholder="e.g. patients / month"></label><label>Indicator<select ' + qc('metric') + '><option value="">None</option>' + Object.entries(METRICS).map(([m, l]) => '<option value="' + m + '"' + (q.metric === m ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>';
  if (q.type === 'scale') cfg = '<label>From<input type="number" value="' + E(q.min ?? 1) + '" ' + qc('min') + '></label><label>To<input type="number" value="' + E(q.max ?? 5) + '" ' + qc('max') + '></label>';
  if (q.type === 'single_choice' || q.type === 'multi_choice') cfg = '<label class="wide">Options, one per line<textarea rows="3" ' + qc('options') + '>' + E((q.options || []).join('\n')) + '</textarea></label>' + (q.type === 'single_choice' ? '<label>Show as<select ' + qc('display') + '><option value="dropdown"' + (q.display !== 'radio' ? ' selected' : '') + '>Drop-down</option><option value="radio"' + (q.display === 'radio' ? ' selected' : '') + '>List</option></select></label>' : '');
  if (q.type === 'file') cfg = '<label class="check"><input type="checkbox" ' + qc('multiple') + (q.multiple ? ' checked' : '') + '> Allow several files</label>';
  if (q.type === 'eligibility') cfg = '<label>Count<select ' + qc('mode') + '><option value="funnel"' + (q.mode === 'funnel' ? ' selected' : '') + '>As a funnel</option><option value="per_criterion"' + (q.mode !== 'funnel' ? ' selected' : '') + '>Each criterion on its own</option></select></label>' +
    '<label class="wide">Rows before the criteria, one per line<textarea rows="2" ' + qc('lead_rows') + ' placeholder="e.g. Patients with IPF seen at your site">' + E((q.lead_rows || []).map(r => r.text).join('\n')) + '</textarea></label><label class="wide">Last row<input value="' + E(q.final_row || '') + '" ' + qc('final_row') + ' placeholder="e.g. Patients meeting all criteria"></label>' +
    '<p class="cfg-note">Rows: the scope’s ' + plural(p.scope.eligibility.length, 'eligibility criterion', 'eligibility criteria') + ' (' + p.scope.eligibility.map(critCode).join(', ') + '). Period: ' + E(periodText(p.scope).toLowerCase()) + ', set in Scope. Sites can comment on any row. The last row feeds the <em>eligible patients</em> indicator.</p>';
  if (q.type === 'grid') cfg = '<label>Rows from Scope<select ' + qc('rows_from') + '><option value="">None</option><option value="facilities"' + (q.rows_from === 'facilities' ? ' selected' : '') + '>Facilities and equipment (' + p.scope.facilities.length + ')</option><option value="variables"' + (q.rows_from === 'variables' ? ' selected' : '') + '>Variables (' + p.scope.variables.length + ')</option></select></label>' +
    '<label class="wide">More rows, one per line<textarea rows="2" ' + qc('rows') + ' placeholder="e.g. Dry ice for shipments">' + E((q.rows || []).map(r => r.text).join('\n')) + '</textarea></label>' +
    '<div class="wide sub-editor"><span class="label">Columns</span>' + q.columns.map((c, ci) => '<div class="col-edit"><input value="' + E(c.text) + '" data-gc="' + k + ':' + ci + '" data-k="text" aria-label="Column name" placeholder="Column name"><select data-gc="' + k + ':' + ci + '" data-k="type" aria-label="Column type">' + Object.entries(COL_TYPES).map(([t, l]) => '<option value="' + t + '"' + (c.type === t ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>' + (c.type === 'choice' ? '<input value="' + E((c.options || []).join(' / ')) + '" data-gc="' + k + ':' + ci + '" data-k="options" aria-label="Options" placeholder="Options separated by /">' : '<span></span>') + '<button type="button" data-gc-del="' + k + ':' + ci + '" aria-label="Remove column">✕</button></div>').join('') + '<button type="button" data-gc-add="' + k + '">＋ Add column</button></div>' +
    '<p class="cfg-note">A grid on facilities whose first column is a choice feeds the <em>required facilities met</em> indicator (first option = available).</p>';
  if (q.type === 'budget') cfg = '<div class="wide sub-editor"><span class="label">Lines</span>' + q.lines.map((l, li) => '<div class="col-edit"><input value="' + E(l.text) + '" data-bl="' + k + ':' + li + '" data-k="text" aria-label="Line" placeholder="e.g. Start-up fee"><select data-bl="' + k + ':' + li + '" data-k="basis" aria-label="Basis">' + Object.entries(BASIS).map(([b, lb]) => '<option value="' + b + '"' + (l.basis === b ? ' selected' : '') + '>' + lb + '</option>').join('') + '</select>' + (l.basis === 'other' ? '<input value="' + E(l.basis_text || '') + '" data-bl="' + k + ':' + li + '" data-k="basis_text" placeholder="e.g. per screen failure" aria-label="Basis">' : '<label class="check"><input type="checkbox" data-bl="' + k + ':' + li + '" data-k="required"' + (l.required !== false ? ' checked' : '') + '> Required</label>') + '<button type="button" data-bl-del="' + k + ':' + li + '" aria-label="Remove line">✕</button></div>').join('') + '<button type="button" data-bl-add="' + k + '">＋ Add line</button></div>' +
    '<label class="check"><input type="checkbox" ' + qc('site_lines') + (q.site_lines ? ' checked' : '') + '> Sites may add their own lines</label>';
  return '<div class="q-edit"><div class="q-edit-main"><input value="' + E(q.text) + '" ' + qc('text') + ' aria-label="Question" placeholder="Question"><select ' + qc('type') + ' aria-label="Answer type">' + Object.entries(TYPE_NAMES).map(([t, n]) => '<option value="' + t + '"' + (q.type === t ? ' selected' : '') + '>' + n + '</option>').join('') + '</select><label class="check"><input type="checkbox" ' + qc('required') + (q.required ? ' checked' : '') + '> Required</label><span class="move"><button type="button" data-qmove="' + k + ':-1" aria-label="Move up">↑</button><button type="button" data-qmove="' + k + ':1" aria-label="Move down">↓</button><button type="button" data-qdel="' + k + '" aria-label="Remove question">✕</button></span></div>' + (cfg ? '<div class="q-cfg">' + cfg + '</div>' : '') + '</div>';
}
// Defaults when a question changes type, so every type starts valid.
function typeDefaults(p, q) {
  if (/choice/.test(q.type) && !q.options) q.options = ['Option 1', 'Option 2'];
  if (q.type === 'number' && q.min == null) Object.assign(q, {min: 0, max: 100});
  if (q.type === 'scale') Object.assign(q, {min: 1, max: 5});
  if (q.type === 'eligibility') Object.assign(q, {mode: q.mode || 'funnel', lead_rows: q.lead_rows || [], final_row: q.final_row ?? 'Patients meeting all criteria'});
  if (q.type === 'grid') Object.assign(q, {rows_from: q.rows_from ?? (p.scope.facilities.length ? 'facilities' : p.scope.variables.length ? 'variables' : ''), columns: q.columns || [{id: 'av', text: 'Availability', type: 'choice', options: ['On site', 'Through a partner', 'Not available']}, {id: 'dt', text: 'Details', type: 'text', required: false}]});
  if (q.type === 'budget') Object.assign(q, {currency: 'EUR', site_lines: q.site_lines ?? true, lines: q.lines || [{id: 'b1', text: 'Start-up fee', basis: 'one_off'}, {id: 'b2', text: 'Per completed patient', basis: 'per_patient'}]});
}
function cdaEditor(d) {
  if (!d.cda) return '<div class="add-row"><button type="button" data-add-cda>＋ Add a CDA</button><small class="muted">Optional: attach your CDA and choose what waits until you mark each site’s CDA final.</small></div>';
  const h = d.cda.hold, preset = PRESETS.find(([, x]) => HOLD_PARTS.every(([k]) => !!x[k] === !!h[k]))?.[0];
  return panel('CDA <span class="tag">Optional</span>', '<div class="pad" style="padding-top:0"><h3 class="sub-h">CDA document</h3>' + fileChips(d.cda.files) + '<label class="field">Add the CDA<input type="file" data-cda-file></label>' +
    '<h3 class="sub-h">What the site sees before the CDA is final</h3><div class="segmented presets" role="group" aria-label="Presets">' + PRESETS.map(([l]) => '<button type="button" data-cda-preset="' + l + '" aria-pressed="' + (preset === l) + '">' + l + '</button>').join('') + '</div>' +
    HOLD_PARTS.map(([k, l, desc]) => '<label class="hold-row"><span><span class="item-name">' + l + '</span><small class="row-sub">' + desc + '</small></span><span class="switch-label">' + (h[k] ? i15(I.lock) + ' Waits for CDA' : 'Shown at once') + '<input type="checkbox" role="switch" data-cda-hold="' + k + '"' + (h[k] ? ' checked' : '') + '></span></label>' +
      (k === 'documents' && h.documents ? '<div class="doc-locks">' + (d.attachments.length ? d.attachments.map((a, i) => '<label class="doc-lock"><input type="checkbox" data-doc-lock="' + i + '"' + (a.cda !== false ? ' checked' : '') + '>' + i15(a.cda !== false ? I.lock : I.unlock) + '<span>' + E(a.name) + '</span><small>' + (a.cda !== false ? 'Waits' : 'Shown at once') + '</small></label>').join('') : '<small class="muted">Add files above; each can wait or be shown at once.</small>') + '</div>' : '')).join('') +
    '<p class="muted" style="font-size:13px;margin:10px 0 0">The site always sees the invitation, title, instructions and the CDA. It downloads the CDA and uploads the signed copy on the site page; you mark it final on Sites, with or without a document.' + (h.questions ? ' The open period starts when the CDA is final.' : '') + '</p><div style="margin-top:8px">' + link('Remove CDA', 'data-remove-cda') + '</div></div>');
}
function renderBuilder(p) {
  const [mode, rid] = S.building.split(':');
  if (!S.draft) {
    const src = rid ? Q(p, rid) : null;
    const start = [];
    if (p.scope.eligibility.length) start.push({id: 's1', name: 'Patient population', questions: [{id: 'n1', type: 'eligibility', text: 'How many patients would meet each criterion?', mode: 'funnel', lead_rows: [], final_row: 'Patients meeting all criteria', required: true}]});
    if (p.scope.facilities.length) start.push({id: 's2', name: 'Facilities and equipment', questions: [{id: 'n2', type: 'grid', text: 'Which of these do you have?', rows_from: 'facilities', columns: [{id: 'av', text: 'Availability', type: 'choice', options: ['On site', 'Through a partner', 'Not available']}, {id: 'dt', text: 'Details', type: 'text', required: false}], required: true}]});
    S.draft = mode === 'edit' ? structuredClone(src) : {id: 'draft', title: src ? src.title + ' (copy)' : 'New questionnaire', deadline: src && src.deadline > D.today ? src.deadline : defaultDeadline(), instructions: src ? src.instructions : '', attachments: src ? structuredClone(src.attachments) : [], cda: src?.cda ? structuredClone(src.cda) : null, from: src?.title, recipients: [],
      sections: src ? structuredClone(src.sections) : start.length ? start : [{id: 's1', name: 'Section 1', questions: [{id: 'n1', type: 'long_text', text: '', required: true}]}]};
  }
  const d = S.draft;
  return title(mode === 'edit' ? 'Edit draft questionnaire' : mode === 'dup' ? 'Duplicate questionnaire' : 'New questionnaire', '', mode === 'dup' ? 'A new questionnaire based on ' + E(d.from) + ', for sites that do not have one in this project yet.' : 'Nothing is sent until you choose sites.', '<button class="link crumb" data-cancel-build>Questionnaires</button>') +
    panel('Questionnaire', '<div class="pad" style="padding-top:0"><div class="grid"><label class="field">Name<input data-d="title" value="' + E(d.title) + '"></label><label class="field">Deadline<input type="date" data-d="deadline" min="' + D.today + '" value="' + E(d.deadline) + '"><small class="muted">Sites without an answer are reminded 1 week and 1 day before. You can extend it, for everyone or one site.</small></label></div></div>') +
    panel('Overview <span class="tag">Filled in automatically</span>', '<div class="pad" style="padding-top:0"><p style="margin:0 0 10px;font-size:14px">Built from Scope: the study, contact (' + E(p.owner) + '), design, ' + plural(p.scope.eligibility.length, 'eligibility criterion', 'eligibility criteria') + ', the counting period, ' + plural(p.scope.facilities.length, 'facility', 'facilities') + ', ' + plural(p.scope.qualifications.length, 'qualification') + (p.scope.variables.length ? ', ' + plural(p.scope.variables.length, 'variable') : '') + ' and ' + plural(p.scope.milestones.length, 'milestone') + '. ' + link('Edit in Scope', 'data-nav="scope"') + '</p><h3 class="sub-h">Files for sites</h3>' + fileChips(d.attachments, a => d.cda?.hold?.documents && a.cda !== false) + '<label class="field">Add files<input type="file" multiple data-attach-file></label></div>') +
    cdaEditor(d) +
    (d.instructions || S.showInstructions ? panel('Instructions <span class="tag">Optional</span>', '<div class="pad" style="padding-top:0"><textarea class="note-input" rows="3" data-d="instructions" placeholder="How to respond, who should fill it in, deadline for questions, counts only">' + E(d.instructions) + '</textarea><div style="margin-top:8px">' + link('Remove instructions', 'data-remove-instructions') + '</div></div>') : '<div class="add-row"><button type="button" data-add-instructions>＋ Add instructions</button><small class="muted">Optional: how to respond, who should fill it in, question deadline.</small></div>') +
    d.sections.map((s, si) => '<section class="panel section-edit"><div class="section-head"><span class="muted">Section ' + (si + 1) + '</span><input value="' + E(s.name) + '" data-sec="' + si + '" aria-label="Section name">' + link('Remove section', 'data-sec-del="' + si + '"') + '</div><div class="pad" style="padding-top:0">' + s.questions.map((q, qi) => questionEditor(p, q, si, qi)).join('') + '<button type="button" data-qadd="' + si + '">＋ Add question</button></div></section>').join('') +
    '<div class="add-row"><button type="button" data-sec-add>＋ Add section</button>' + assistantInline('Draft sections with', 'questionnaire') + '</div>' +
    '<div class="save" style="position:sticky;bottom:0"><button type="button" class="cancel" data-cancel-build>Cancel</button><button type="button" data-preview-supplier>Preview as site</button><button type="button" data-save-draft>Save as draft</button><button type="button" class="primary" data-send="draft">Choose sites and send</button></div>';
}

/* ---------- Answer inputs (site page) ---------- */
const countsOnly = '<p class="counts-only">' + i15(I.shield) + '<span>Enter counts only. Never enter or upload patient-level data.</span></p>';
const rowComment = (qid, rid, val, dis) => '<button type="button" class="icon-btn' + (val ? ' on' : '') + '" title="Comment on this row" data-row-comment="' + qid + '-' + rid + '"' + dis + '>' + icon(I.comment) + '<span class="sr">Comment on this row</span></button>';
const rowCommentBox = (qid, rid, cols, val, dis) => '<tr class="row-comment" id="rc-' + qid + '-' + rid + '"' + (val ? '' : ' hidden') + '><td colspan="' + cols + '"><textarea rows="2" placeholder="Comment on this row, for example how you counted or why the criterion does not fit"' + dis + '>' + E(val || '') + '</textarea></td></tr>';
function cellInput(c, val, dis) {
  if (c.type === 'choice') return '<select' + dis + '><option value="">Choose…</option>' + c.options.map(o => '<option' + (val === o ? ' selected' : '') + '>' + E(o) + '</option>').join('') + '</select>';
  if (c.type === 'yes_no') return '<select' + dis + '><option value="">—</option><option' + (val === 'Yes' ? ' selected' : '') + '>Yes</option><option' + (val === 'No' ? ' selected' : '') + '>No</option></select>';
  if (c.type === 'number' || c.type === 'percent') return '<span class="unit-input"><input type="number" min="0"' + (c.type === 'percent' ? ' max="100"' : '') + ' value="' + E(val ?? '') + '"' + dis + '>' + (c.type === 'percent' ? '<span>%</span>' : c.unit ? '<span>' + E(c.unit) + '</span>' : '') + '</span>';
  if (c.type === 'date') return '<input type="date" value="' + E(val || '') + '"' + dis + '>';
  return '<input value="' + E(val || '') + '"' + dis + '>';
}
function inputFor(p, q, val, ro) {
  const dis = ro ? ' disabled' : '', name = 'v-' + q.id, a = ' data-ans="' + q.id + '"';
  switch (q.type) {
    case 'short_text': return '<input value="' + E(val || '') + '"' + a + dis + '>';
    case 'long_text': return '<textarea rows="3"' + a + dis + '>' + E(val || '') + '</textarea>';
    case 'number': return '<span class="unit-input"><input type="number"' + (q.min != null ? ' min="' + q.min + '"' : '') + (q.max != null ? ' max="' + q.max + '"' : '') + ' step="' + (q.step || 'any') + '" value="' + E(val ?? '') + '"' + a + dis + '>' + (q.unit ? '<span>' + E(q.unit) + '</span>' : '') + '</span>' + (q.min != null && q.max != null ? '<small class="hint">Between ' + q.min + ' and ' + q.max + '</small>' : '');
    case 'date': return '<input type="date" value="' + E(val || '') + '"' + a + dis + '>';
    case 'yes_no': return '<div class="choice-row">' + ['Yes', 'No'].map(o => '<label><input type="radio" name="' + name + '" value="' + o + '"' + (val === o ? ' checked' : '') + a + dis + '> ' + o + '</label>').join('') + '</div>';
    case 'scale': { const out = []; for (let i = q.min; i <= q.max; i++) out.push('<label><input type="radio" name="' + name + '" value="' + i + '"' + (val === i ? ' checked' : '') + a + dis + '> ' + i + '</label>'); return '<div class="choice-row">' + out.join('') + '</div>'; }
    case 'single_choice': return q.display === 'radio' ? '<div class="choice-col">' + q.options.map(o => '<label><input type="radio" name="' + name + '" value="' + E(o) + '"' + (val === o ? ' checked' : '') + a + dis + '> ' + E(o) + '</label>').join('') + '</div>' : '<select' + a + dis + '><option value="">Choose…</option>' + q.options.map(o => '<option' + (val === o ? ' selected' : '') + '>' + E(o) + '</option>').join('') + '</select>';
    case 'multi_choice': return '<div class="choice-col">' + q.options.map(o => '<label><input type="checkbox" value="' + E(o) + '"' + ((val || []).includes(o) ? ' checked' : '') + a + dis + '> ' + E(o) + '</label>').join('') + '</div>';
    case 'file': return '<input type="file"' + (q.multiple ? ' multiple' : '') + ' data-q-attach="' + q.id + '"' + dis + '>';
    case 'eligibility': {
      const rows = eligRows(p, q), v = val?.rows || {};
      return countsOnly + '<p class="period-line">' + i15(I.calendar) + ' ' + E(periodText(p.scope)) + (q.mode === 'funnel' ? ' · each row counts patients who meet it and every row above it' : ' · count each criterion on its own') + '</p><table class="answer-table elig"><thead><tr><th></th><th>Criterion</th><th class="num">Patients</th><th></th></tr></thead><tbody>' +
        rows.map(r => '<tr class="' + (r.final ? 'final' : r.lead ? 'lead' : '') + '"><td class="code">' + (r.code || '') + '</td><td>' + E(r.text) + (r.kind === 'Exclusion' ? '<small class="row-sub">Count the patients who are not excluded</small>' : '') + '</td><td class="num"><input type="number" min="0" step="1" aria-label="Patients" data-row="' + q.id + '|' + r.id + '" value="' + E(v[r.id]?.n ?? '') + '"' + dis + '></td><td>' + rowComment(q.id, r.id, v[r.id]?.comment, dis) + '</td></tr>' + rowCommentBox(q.id, r.id, 4, v[r.id]?.comment, dis)).join('') + '</tbody></table>';
    }
    case 'grid': {
      const rows = gridRows(p, q), v = val?.rows || {};
      return (q.rows_from === 'variables' ? countsOnly : '') + '<div class="scroll"><table class="answer-table grid-q"><thead><tr><th>' + (q.rows_from === 'variables' ? 'Variable' : 'Item') + '</th>' + q.columns.map(c => '<th>' + E(c.text) + (c.required === false ? ' <small class="muted">(optional)</small>' : '') + '</th>').join('') + '<th></th></tr></thead><tbody>' +
        rows.map(r => '<tr><td>' + E(r.text) + ' ' + levelTag(r.level) + (r.def ? '<small class="row-sub">' + E(r.def) + '</small>' : '') + '</td>' + q.columns.map(c => '<td data-cell="' + q.id + '|' + r.id + '|' + c.id + '" data-type="' + c.type + '">' + cellInput(c, v[r.id]?.[c.id], dis) + '</td>').join('') + '<td>' + rowComment(q.id, r.id, v[r.id]?.comment, dis) + '</td></tr>' + rowCommentBox(q.id, r.id, q.columns.length + 2, v[r.id]?.comment, dis)).join('') + '</tbody></table></div>';
    }
    case 'budget': {
      const v = val?.lines || {};
      return '<table class="answer-table budget"><thead><tr><th>Line</th><th>Basis</th><th class="num">Amount (' + E(q.currency || 'EUR') + ')</th><th></th></tr></thead><tbody>' +
        q.lines.map(l => '<tr><td>' + E(l.text) + (l.required === false ? ' <small class="muted">(optional)</small>' : '') + '</td><td>' + E(l.basis === 'other' ? l.basis_text || 'Other' : BASIS[l.basis]) + '</td><td class="num"><input type="number" min="0" step="any" inputmode="decimal" aria-label="Amount" data-line="' + q.id + '|' + l.id + '" value="' + E(v[l.id]?.amount ?? '') + '"' + dis + '></td><td>' + rowComment(q.id, l.id, v[l.id]?.comment, dis) + '</td></tr>' + rowCommentBox(q.id, l.id, 4, v[l.id]?.comment, dis)).join('') +
        '</tbody></table>' + (q.site_lines ? '<div class="budget-add" data-budget-lines="' + q.id + '">' + (val?.added || []).map(l => addedLine(l, dis)).join('') + '</div>' + (ro ? '' : '<button type="button" data-budget-add="' + q.id + '">＋ Add a line</button>') : '');
    }
  }
  return '';
}
// A line the site adds to a budget question: text, basis and amount.
const addedLine = (l = {}, dis = '') => '<div class="col-edit"><input placeholder="e.g. Pharmacy set-up" aria-label="Line" value="' + E(l.text || '') + '"' + dis + '><select aria-label="Basis"' + dis + '>' + Object.entries(BASIS).filter(([k]) => k !== 'other').map(([k, lb]) => '<option value="' + k + '"' + (l.basis === k ? ' selected' : '') + '>' + lb + '</option>').join('') + '</select><span class="unit-input"><input type="number" min="0" step="any" aria-label="Amount" value="' + E(l.amount ?? '') + '"' + dis + '><span>EUR</span></span>' + (dis ? '' : '<button type="button" data-row-remove-line aria-label="Remove line">✕</button>') + '</div>';

/* ---------- Answer views (response page) ---------- */
const commentLine = (text, by) => text ? '<small class="row-comment-view">' + i15(I.comment) + '<span>' + E(text) + (by ? ' <span class="muted">· ' + E(by) + '</span>' : '') + '</span></small>' : '';
function answerView(p, q, val, files, by) {
  let out;
  if (q.type === 'eligibility') {
    const rows = eligRows(p, q), v = val?.rows || {}, top = Math.max(...rows.map(r => v[r.id]?.n || 0), 1);
    if (!Object.keys(v).length) out = '<p class="notasked">No answer</p>';
    else {
      let prev = null;
      out = '<p class="period-line">' + i15(I.calendar) + ' ' + E(periodText(p.scope)) + ' · ' + (q.mode === 'funnel' ? 'funnel' : 'each criterion on its own') + '</p><table class="answer-table elig view"><tbody>' + rows.map(r => {
        const n = v[r.id]?.n, drop = q.mode === 'funnel' && prev != null && n != null && prev > 0 ? Math.round((1 - n / prev) * 100) : null, up = q.mode === 'funnel' && prev != null && n != null && n > prev;
        if (n != null && !r.final) prev = n;
        return '<tr class="' + (r.final ? 'final' : r.lead ? 'lead' : '') + '"><td class="code">' + (r.code || '') + '</td><td>' + E(r.text) + commentLine(v[r.id]?.comment, by) + '</td><td class="bar-cell"><span class="hbar-mini"><i style="width:' + ((n || 0) / top * 100) + '%"></i></span></td><td class="num"><span class="num">' + num(n) + '</span>' + (drop != null && drop > 0 ? '<small class="drop">−' + drop + '%</small>' : '') + (up ? ' ' + tag('More than the row above', 'warn') : '') + '</td></tr>';
      }).join('') + '</tbody></table>';
    }
  } else if (q.type === 'grid') {
    const rows = gridRows(p, q), v = val?.rows || {};
    const cell = (c, x) => x == null || x === '' ? '<span class="muted">—</span>' : c.type === 'choice' ? tag(x, x === c.options[0] ? 'good' : x === c.options[c.options.length - 1] ? 'risk' : 'warn') : c.type === 'yes_no' ? tag(x, x === 'Yes' ? 'good' : 'risk') : c.type === 'percent' ? E(x) + '%' : E(x);
    out = !Object.keys(v).length ? '<p class="notasked">No answer</p>' : '<div class="scroll"><table class="answer-table grid-q view"><thead><tr><th></th>' + q.columns.map(c => '<th>' + E(c.text) + '</th>').join('') + '</tr></thead><tbody>' +
      rows.map(r => '<tr><td>' + E(r.text) + ' ' + levelTag(r.level) + commentLine(v[r.id]?.comment, by) + '</td>' + q.columns.map(c => '<td>' + cell(c, v[r.id]?.[c.id]) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  } else if (q.type === 'budget') {
    const v = val?.lines || {}, t = budgetTotals(q, val);
    out = !val ? '<p class="notasked">No answer</p>' : '<table class="answer-table budget view"><tbody>' + q.lines.map(l => '<tr><td>' + E(l.text) + commentLine(v[l.id]?.comment, by) + '</td><td class="muted">' + E(l.basis === 'other' ? l.basis_text || 'Other' : BASIS[l.basis]) + '</td><td class="money">' + (v[l.id]?.amount == null ? tag(l.required === false ? 'Not priced' : 'Missing', l.required === false ? '' : 'warn') : money(v[l.id].amount)) + '</td></tr>').join('') +
      (val.added || []).map(l => '<tr><td>' + E(l.text) + ' ' + tag('Added by the site', 'info') + '</td><td class="muted">' + E(BASIS[l.basis] || l.basis) + '</td><td class="money">' + money(l.amount) + '</td></tr>').join('') +
      Object.entries(t).map(([b, n]) => '<tr class="total"><td>Total ' + E((BASIS[b] || b).toLowerCase()) + '</td><td></td><td class="money">' + money(n) + '</td></tr>').join('') + '</tbody></table>';
  } else if (q.type === 'file') out = files?.length ? '' : '<p class="notasked">No file</p>';
  else if (val == null || val === '' || (Array.isArray(val) && !val.length)) out = '<p class="notasked">No answer</p>';
  else if (q.type === 'number') out = '<p class="answer"><span class="num">' + E(val) + '</span> ' + E(q.unit || '') + (q.metric ? ' ' + tag('Indicator', 'info') : '') + '</p>';
  else if (q.type === 'date') out = '<p class="answer"><span class="num">' + dayY(val) + '</span></p>';
  else if (q.type === 'multi_choice') out = '<p class="answer">' + val.map(x => '<span class="tag">' + E(x) + '</span>').join(' ') + '</p>';
  else if (['yes_no', 'single_choice', 'scale'].includes(q.type)) out = '<p class="answer"><span class="num">' + E(val) + '</span></p>';
  else out = '<p class="answer">' + E(val) + '</p>';
  return out + fileChips(files);
}
const siteComment = (text, by) => text ? '<div class="vcomment">' + i15(I.comment) + '<span><span class="label">Comment from ' + E(by) + '</span>' + E(text) + '</span></div>' : '';
function qaBlock(label, q, by, date, files, a, aBy, aDate, aFiles, composer) {
  return '<div class="qa"><div class="q"><span class="qn">' + label + '</span><span>' + E(q) + '<span class="meta-line">' + meta(by, date) + '</span>' + fileChips(files) + '</span></div><div class="a">' + (a ? '<p class="answer">' + E(a) + '</p><span class="meta-line">' + meta(aBy, aDate) + '</span>' + fileChips(aFiles) : composer || '<p class="notasked">Awaiting reply</p>') + '</div></div>';
}
function renderResponse(p, sid) {
  const v = V(p, sid), resp = respOf(p, sid), s = reqStatus(p, sid), fq = Q(p, resp.questionnaireId);
  const ids = p.responses.map(x => x.siteId), i = ids.indexOf(sid);
  const nav = '<button data-site="' + sid + '">Site details</button>' + (i > 0 ? '<button data-open-resp="' + ids[i - 1] + '">← Previous</button>' : '') + (i < ids.length - 1 ? '<button data-open-resp="' + ids[i + 1] + '">Next →</button>' : '');
  const crumb = '<button class="link crumb" data-nav="sites">Sites</button>';
  const fqLink = link(E(fq.title), 'data-open-questionnaire="' + fq.id + '"');
  const sqComposer = c => '<textarea class="note-input" rows="2" placeholder="Your answer" id="ans-' + c.id + '"></textarea><div class="composer-row"><input type="file" multiple aria-label="Attach files">' + emailPreviewLink('siteAnswer', ' data-email-site="' + sid + '"') + '<button type="button" class="primary" data-answer="' + sid + '|' + c.id + '">Send answer</button></div>';
  const sq = '<div id="site-questions">' + panel('Site questions' + (resp.siteQuestions.length ? ' · ' + resp.siteQuestions.length : ''), resp.siteQuestions.length ? resp.siteQuestions.map((c, k) => qaBlock('S' + (k + 1), c.q, c.by, c.date, c.files, c.a, c.aBy, c.aDate, [], sqComposer(c))).join('') : '<p class="pad" style="padding-top:0">The site asked no questions.</p>') + '</div>';
  if (!resp.submitted) return title('Response from ' + E(v.name), nav, fqLink + ' · in progress', crumb) + '<div class="banner info"><span><strong>Not submitted yet.</strong> Opened ' + day(s.rec.opened) + ', started ' + day(resp.started) + ', open until ' + dayY(expiry(fq, s.rec)) + '. Answers appear here once ' + E(v.name) + ' submits.</span></div>' + sq;
  let n = 0;
  const sections = fq.sections.map(sec => panel(E(sec.name), sec.questions.map(q => '<div class="qa' + (['eligibility', 'grid', 'budget'].includes(q.type) ? ' wide-a' : '') + '"><div class="q"><span class="qn">' + (++n) + '</span><span>' + E(q.text) + '</span></div><div class="a">' + answerView(p, q, resp.answers[q.id], resp.files?.[q.id], v.name) + siteComment(resp.comments?.[q.id], v.name) + '</div></div>').join(''))).join('');
  const fu = '<div id="followups">' + panel('Follow-ups' + (resp.followups.length ? ' · ' + resp.followups.length : ''), resp.followups.map((f, k) => qaBlock('F' + (k + 1), f.q, f.by, f.date, f.files, f.a, f.aBy, f.aDate, f.aFiles)).join('') +
    '<div class="pad"><label class="field">Send ' + E(v.name) + ' a follow-up<textarea id="new-followup" placeholder="A question, clarification or request for more information"></textarea></label><div class="composer-row"><input type="file" multiple aria-label="Attach files">' + emailPreviewLink('siteFollowUp', ' data-email-site="' + sid + '"') + '<button type="button" class="primary" data-followup="' + sid + '">Send follow-up</button></div></div>') + '</div>';
  const allFiles = [...allQs(fq).flatMap(q => (resp.files?.[q.id] || []).map(f => [f, 'Answer'])), ...(resp.files?.extra || []).map(f => [f, 'Additional file']), ...resp.followups.flatMap((f, k) => (f.aFiles || []).map(x => [x, 'Follow-up F' + (k + 1)])), ...resp.siteQuestions.flatMap((c, k) => (c.files || []).map(x => [x, 'Site question S' + (k + 1)]))];
  const files = panel('Files · ' + allFiles.length, allFiles.length ? table(['File', 'From', ''], allFiles.map(([f, src]) => '<tr><td><a href="#" class="file-chip plain" data-file="' + E(f.id || '') + '">' + i15(I.file) + '<span>' + E(f.name) + '</span></a></td><td>' + E(src) + '</td><td>' + E(f.size || '') + '</td></tr>')) + '<div class="subhead"><button type="button" data-file="all">' + i15(I.download) + ' Download all</button></div>' : '<p class="pad" style="padding-top:0">No files.</p>');
  return title('Response from ' + E(v.name), nav, fqLink + ' · received ' + dayY(resp.submitted) + ' from ' + E(resp.by), crumb) + '<div class="resp-layout"><div class="resp-main">' + sections + sq + fu + files + '</div><div class="resp-side" id="assessment">' + indicatorPanel(p, resp) + assessmentSide(p, resp) + '</div></div>';
}
function indicatorRows(p, resp) {
  const i = indicators(p, resp), b = i.budget || {}, out = [];
  out.push(['Eligible patients', i.eligible != null ? num(i.eligible) + ' ' + periodShort(p.scope) : '—']);
  if (i.enrolment_rate != null) out.push(['Enrolment', num(i.enrolment_rate) + ' a month']);
  if (i.screen_failure != null) out.push(['Screen failure', i.screen_failure + '%']);
  if (i.startup_weeks != null) out.push(['Weeks to start', String(i.startup_weeks)]);
  if (i.facilities) out.push(['Required facilities', i.facilities.met + ' of ' + i.facilities.total + ' on site' + (i.facilities.partner ? ' · ' + i.facilities.partner + ' through a partner' : '')]);
  if (i.budget) out.push(['Budget', [b.one_off != null ? money(b.one_off) + ' one-off' : '', b.per_patient != null ? money(b.per_patient) + ' per patient' : ''].filter(Boolean).join(' · ') || '—']);
  return out;
}
const indicatorPanel = (p, resp) => panel('Indicators <span class="tag">Calculated</span>', '<dl class="details ind">' + indicatorRows(p, resp).map(([k, v]) => dl(k, v)).join('') + '</dl><p class="pad muted" style="padding-top:0;font-size:12px">From the site’s answers: the eligibility question’s last row, questions marked as indicators, the facilities grid and the budget.</p>', 'indicators');
function assessmentSide(p, resp) {
  const a = assessOf(p, resp), c = completion(p, resp), vd = verdictOf(p, resp) || ['', '', '', ''];
  const sel = (attr, val) => '<select class="mark ' + (val ? 'mark-' + val.split(' ')[0] : 'mark-none') + '" ' + attr + '><option value="">Not assessed</option>' + RATINGS.map(x => '<option' + (x === val ? ' selected' : '') + '>' + x + '</option>').join('') + '</select>';
  // As in the assessment table: the rating with a small comment icon beside it (filled when there is a comment), the
  // comment shown as a short line, and its field hidden until the icon is clicked. Changing the field saves it.
  const noted = (select, attr, note) => '<div class="rate-cell">' + select + '<button type="button" class="icon-btn' + (note ? ' on' : '') + '" title="' + (note ? 'Edit comment' : 'Add a comment') + '" aria-label="' + (note ? 'Edit comment' : 'Add a comment') + '" aria-expanded="false" data-note-toggle>' + icon(I.comment) + '</button></div>' +
    (note ? '<p class="cell-note clamp2" title="' + E(note) + '">' + E(note) + '</p>' : '') + '<textarea class="note-input" rows="2" placeholder="Comment" hidden ' + attr + '>' + E(note) + '</textarea>';
  return panel('Assessment', '<div class="pad" style="padding-top:0">' +
    '<div class="verdict"><div class="crit-name">Overall verdict</div><p class="muted" style="margin:0 0 6px;font-size:13px">' + c.done + ' of ' + c.total + ' required questions answered' + (c.missing.length ? ' · missing: ' + c.missing.map(q => E(q.text)).join('; ') : '') + '</p>' + noted(sel('data-verdict="' + resp.id + '" aria-label="Overall verdict"', vd[0]), 'data-verdict-note="' + resp.id + '"', vd[1]) + (vd[2] ? meta(vd[2], vd[3]) : '') + '</div>' +
    (crits(p).length ? crits(p).map(cr => { const [rt, note, by, d] = a[cr.id] || ['', '', '', '']; return '<div class="crit"><div class="crit-name">' + E(cr.text) + '</div>' + noted(sel('data-rate="' + resp.id + '|' + cr.id + '" aria-label="Rating for ' + E(cr.text) + '"', rt), 'data-rate-note="' + resp.id + '|' + cr.id + '"', note) + (by ? meta(by, d, a[cr.id]?.[4] ? 'draft' : '') : '') + '</div>'; }).join('') : '<p class="muted">Add assessment criteria in Scope.</p>') +
    '<p style="margin:14px 0 0"><button type="button" class="text-link" data-handoff-kind="assess">' + i15(I.spark) + ' Ask an assistant to draft ratings</button></p></div>');
}

/* ---------- Assessment ---------- */
function renderAssessment(p) {
  const decided = p.sites.some(v => ['Selected', 'Backup'].includes(stageOf(p, v)));
  const head = title('Assessment', decided && !p.archived && D.role !== 'reader' ? '<button' + (p.selection ? '' : ' class="primary"') + ' data-record-selection>' + (p.selection ? 'Edit selection' : 'Record selection') + '</button>' : '', 'Rate each site against the assessment criteria and set its stage here. Several sites can be Selected, Pre-selected or kept as Backup.');
  if (!submitted(p).length) return head + '<section class="panel empty-panel"><div><h2>Nothing to assess yet</h2><p>Once sites respond, their indicators appear here and you rate them against the scope’s assessment criteria from the response page.</p></div></section>';
  if (!Q(p, S.atQ)) S.atQ = p.questionnaires.find(fq => submitted(p, fq.id).length).id;
  const toggle = '<div class="view-toggle"><div class="segmented" role="group" aria-label="View"><button type="button" data-atab="Table" aria-pressed="' + (S.atab === 'Table') + '">Table</button><button type="button" data-atab="Custom views" aria-pressed="' + (S.atab === 'Custom views') + '">Custom views · ' + (p.views.length + 1) + '</button></div></div>';
  const f = S.af, opt = (k, label, vals, attr = 'data-af') => '<label style="--control-width: 160px;">' + label + '<select ' + attr + '="' + k + '">' + (k === 'fq' ? '' : '<option value="">All</option>') + vals.map(([v, l]) => '<option value="' + E(v) + '"' + ((k === 'fq' ? S.atQ : f[k]) === v ? ' selected' : '') + '>' + E(l) + '</option>').join('') + '</select></label>';
  const pair = a => a.map(x => [x, x]);
  const filters = '<div class="filters adaptive-bar"><div class="filter-line">' + (p.questionnaires.length > 1 ? opt('fq', 'Questionnaire', p.questionnaires.filter(r => r.recipients.length).map(r => [r.id, r.title])) : '') +
    opt('segment', 'Stage', pair(SEGMENTS.filter(sg => submitted(p).some(r => stageOf(p, V(p, r.siteId)) === sg)))) + opt('show', 'Assessment', [['complete', 'Fully assessed'], ['open', 'Not fully assessed']]) + opt('verdict', 'Overall verdict', pair([...RATINGS, 'Not assessed'])) + '<button type="button" data-af-reset>Reset</button><button type="button" data-acols>' + i15(I.settings) + ' Columns · ' + shownCount(p) + '</button></div></div>';
  return head + toggle + (S.atab === 'Table' ? filters + assessmentTable(p) : renderViews(p));
}
// Position of a value among the sites that gave one: Highest, Highest 25%, Highest 50%, Median, Lowest 50%, Lowest 25%, Lowest.
// dir says which end is better ('max' or 'min'), to colour the tag; without it the tag is neutral.
function rankTag(vals, i, dir) {
  const v = vals[i], known = vals.filter(x => x != null && !isNaN(x));
  if (v == null || isNaN(v) || known.length < 2) return '';
  const max = Math.max(...known), min = Math.min(...known);
  if (max === min) return '';
  const pos = known.filter(x => x < v).length / (known.length - 1);
  const label = v === max ? 'Highest' : v === min ? 'Lowest' : pos >= .75 ? 'Highest 25%' : pos <= .25 ? 'Lowest 25%' : pos > .5 ? 'Highest 50%' : pos < .5 ? 'Lowest 50%' : 'Median';
  const high = /^Highest/.test(label), low = /^Lowest/.test(label);
  const cls = !dir || label === 'Median' ? '' : (dir === 'max' ? high : low) ? 'good' : 'warn';
  return ' ' + tag(label, cls);
}
const METRIC_DIR = {enrolment_rate: 'max', screen_failure: 'min', startup_weeks: 'min'};
// One column per questionnaire question: a short cell and, where the answer is a quantity, a number to rank.
function questionColumn(p, q, n, subs) {
  const a = i => subs[i].answers?.[q.id], cm = i => subs[i].comments?.[q.id];
  const note = i => cm(i) ? ' <span class="cell-comment" title="' + E(cm(i)) + '">' + i15(I.comment) + '</span>' : '';
  let val = () => null, cell, sub = TYPE_LABEL[q.type] || '', dir = METRIC_DIR[q.metric] || null;
  if (q.type === 'number' || q.type === 'scale') { val = i => a(i) == null || a(i) === '' ? null : +a(i); cell = i => val(i) == null ? '' : '<span class="num">' + num(val(i)) + '</span>' + (q.unit ? ' <small class="muted">' + E(q.unit) + '</small>' : ''); }
  else if (q.type === 'eligibility') { const fin = eligRows(p, q).find(r => r.final) || eligRows(p, q).at(-1); dir = 'max'; sub = 'Final row: ' + (fin?.text || ''); val = i => a(i)?.rows?.[fin?.id]?.n ?? null; cell = i => val(i) == null ? '' : '<span class="num">' + num(val(i)) + '</span> <small class="muted">' + periodShort(p.scope) + '</small>'; }
  else if (q.type === 'grid') { const col = q.columns.find(c => c.type === 'choice'), rows = gridRows(p, q); sub = col ? 'Rows marked “' + col.options[0] + '”' : 'Rows answered';
    if (col) { dir = 'max'; val = i => a(i)?.rows ? rows.filter(r => a(i).rows[r.id]?.[col.id] === col.options[0]).length : null; cell = i => val(i) == null ? '' : '<span class="num">' + val(i) + '</span> of ' + rows.length + ' <small class="muted">' + E(col.options[0].toLowerCase()) + '</small>'; }
    else cell = i => a(i)?.rows ? Object.keys(a(i).rows).length + ' of ' + rows.length + ' rows' : ''; }
  else if (q.type === 'budget') { dir = 'min'; sub = 'Ranked on per patient'; val = i => a(i) ? budgetTotals(q, a(i)).per_patient ?? null : null; cell = i => { if (!a(i)) return ''; const t = budgetTotals(q, a(i)); return Object.entries(t).map(([b, m]) => '<span class="cell-line">' + E(BASIS[b] || b) + ' <span class="num">' + money(m) + '</span></span>').join(''); }; }
  else if (q.type === 'file') cell = i => { const f = subs[i].files?.[q.id] || []; return f.length ? plural(f.length, 'file') : ''; };
  else if (q.type === 'date') cell = i => a(i) ? dayY(a(i)) : '';
  else if (q.type === 'multi_choice') cell = i => (a(i) || []).map(x => '<span class="tag">' + E(x) + '</span>').join(' ');
  else if (q.type === 'yes_no') cell = i => a(i) ? tag(a(i), a(i) === 'Yes' ? 'good' : '') : '';
  else cell = i => a(i) ? '<span class="clamp" title="' + E(a(i)) + '">' + E(a(i)) + '</span>' : '';
  const vals = subs.map((s, i) => val(i));
  return {id: 'q:' + q.id, label: 'Q' + n + ' · ' + E(q.text), tip: 'Q' + n + ' · ' + q.text, sub, cell: i => { const c = cell(i); return (c ? c + rankTag(vals, i, dir) : '<small class="muted">No answer</small>') + note(i); }};
}
const TYPE_LABEL = {short_text: 'Text', long_text: 'Text', number: 'Number', scale: 'Scale', date: 'Date', single_choice: 'Choice', multi_choice: 'Choices', yes_no: 'Yes or no', file: 'Files', eligibility: 'Patients per criterion', grid: 'Grid', budget: 'Budget'};
// Columns start hidden except the assessment; S.ahide is filled the first time for the questionnaire shown.
function hiddenFor(p, fq) {
  if (S.ahideFor !== fq.id) { S.ahideFor = fq.id; S.ahide = assessGroups(p, fq, submitted(p, fq.id)).filter(g => g.id !== 'assess').flatMap(g => g.cols.map(c => c.id)); }
  return S.ahide;
}
function shownCount(p) {
  const fq = Q(p, S.atQ), all = assessGroups(p, fq, submitted(p, fq.id)).flatMap(g => g.cols), hid = hiddenFor(p, fq);
  return all.filter(c => !hid.includes(c.id)).length + ' of ' + all.length;
}
// Sites as rows, with the stage (and a comment on it) beside the name; columns in groups that open and close.
function assessmentTable(p) {
  const fq = Q(p, S.atQ), f = S.af;
  const subs = submitted(p, fq.id).filter(s => (!f.segment || stageOf(p, V(p, s.siteId)) === f.segment) && (!f.show || (f.show === 'complete') === !needsAssessing(p, s)) && (!f.verdict || (verdictOf(p, s)?.[0] || 'Not assessed') === f.verdict));
  if (!subs.length) return '<section class="panel"><p class="pad">' + (submitted(p, fq.id).length ? 'No responses match these filters.' : 'No responses to this questionnaire yet.') + '</p></section>';
  const hidden = hiddenFor(p, fq), groups = assessGroups(p, fq, subs);
  const shown = groups.map(g => ({...g, cols: g.cols.filter(c => !hidden.includes(c.id)), open: S.agroups[g.id] !== false})).filter(g => g.cols.length);
  const span = g => g.open ? g.cols.length : 1;
  const gh = shown.map(g => '<th class="ghead gstart" colspan="' + span(g) + '"><button type="button" class="group-toggle" data-agroup="' + g.id + '" aria-expanded="' + g.open + '" title="' + (g.open ? 'Close ' : 'Open ') + E(g.name) + '">' + i15(g.open ? I.minus : I.plus) + '<span>' + E(g.name) + '</span><small>' + g.cols.length + '</small></button></th>').join('');
  const ch = shown.map(g => g.open ? g.cols.map((c, k) => '<th class="' + (k ? '' : 'gstart') + (c.edit ? ' ecol' : ' qcol') + '" title="' + E(c.tip || '') + '"><span class="qlab">' + c.label + '</span></th>').join('') : '<th class="gstart shut"><small class="row-sub">' + E(g.shutLabel) + '</small></th>').join('');
  const rows = subs.map((s, i) => { const v = V(p, s.siteId), sn = v.stageNote;
    return '<tr' + (s.siteId === S.atHighlight ? ' class="hl"' : '') + '><th scope="row" class="c-site">' + siteName(p, s.siteId) + '<small class="row-sub">' + E(v.loc) + '</small><span class="site-links">' + link('View response', 'data-open-resp="' + s.siteId + '"') + link('Edit assessment', 'data-open-assess="' + s.siteId + '"') + '</span></th>' +
      '<td class="c-stage"><div class="rate-cell">' + segSelect(p, v, 'data-segment') + '<button type="button" class="icon-btn' + (sn ? ' on' : '') + '" data-stage-comment="' + v.id + '" title="' + (sn ? 'Change the stage comment' : 'Comment on the stage') + '">' + icon(I.comment) + '<span class="sr">Comment on the stage of ' + E(v.name) + '</span></button></div>' + (sn ? '<p class="stage-note" title="' + E(sn.text) + '">' + E(sn.text) + '</p>' + meta(sn.by, sn.date) : '') + '</td>' +
      shown.map(g => g.open ? g.cols.map((c, k) => '<td class="' + (k ? '' : 'gstart') + (c.edit ? ' ecol' : ' qcol') + '">' + c.cell(i) + '</td>').join('') : '<td class="gstart shut">' + g.shut(i) + '</td>').join('') + '</tr>'; }).join('');
  return '<section class="panel asm-panel" style="margin-top:0"><div class="scroll" data-keep-scroll="asm"><table class="asm"><thead><tr><th rowspan="2" class="corner c-site">Site</th><th rowspan="2" class="corner c-stage">Stage</th>' + gh + '</tr><tr>' + ch + '</tr></thead><tbody>' + rows + '</tbody></table></div></section>';
}
// Column groups: the assessment, one group per questionnaire section (every question), then the follow-ups.
function assessGroups(p, fq, subs) {
  const sel = (attr, val, lab) => '<select class="mark ' + (val ? 'mark-' + val.split(' ')[0] : 'mark-none') + '" ' + attr + ' aria-label="' + E(lab) + '"><option value="">Not assessed</option>' + RATINGS.map(x => '<option' + (x === val ? ' selected' : '') + '>' + x + '</option>').join('') + '</select>';
  const rateCell = (sid, attr, lab, [rt, note, by, d], draft) => '<div class="rate-cell">' + sel(attr, rt, lab) + '<button type="button" class="icon-btn' + (note ? ' on' : '') + '" data-open-assess="' + sid + '" title="' + (note ? 'Comment: ' + E(note) + ' · open' : 'Comment in') + ' the full assessment">' + icon(I.comment) + '<span class="sr">Comments and the full assessment</span></button></div>' +
    (note ? '<p class="cell-note clamp2" title="' + E(note) + '">' + E(note) + '</p>' : '') + (by ? meta(by, d, draft) : '');
  const assess = [...crits(p).map(c => ({id: 'c:' + c.id, label: E(c.text), tip: c.text, edit: true, cell: i => { const r = assessOf(p, subs[i])[c.id] || []; return rateCell(subs[i].siteId, 'data-rate="' + subs[i].id + '|' + c.id + '"', c.text, r, r[4] ? 'draft' : ''); }})),
    {id: 'verdict', label: 'Overall verdict', tip: 'Overall verdict', edit: true, cell: i => rateCell(subs[i].siteId, 'data-verdict="' + subs[i].id + '"', 'Overall verdict', verdictOf(p, subs[i]) || [])}];
  let n = 0;
  const sections = fq.sections.map(sec => ({id: 's:' + sec.id, name: sec.name, cols: sec.questions.map(q => questionColumn(p, q, ++n, subs)), shutLabel: 'Answered', shut: i => { const qs = sec.questions, d = qs.filter(q => isAnswered(q, subs[i])).length; return d + ' of ' + qs.length; }}));
  // Follow-ups differ per site: one column for each, answered or not asked.
  const fus = []; subs.forEach(s => (s.followups || []).forEach(f => { if (!fus.some(x => x.q === f.q)) fus.push(f); }));
  const fuCols = fus.map((f, k) => ({id: 'f:' + (f.id || k), label: 'Follow-up ' + (k + 1) + ' · ' + E(f.q), tip: f.q, cell: i => { const x = (subs[i].followups || []).find(y => y.q === f.q); return !x ? '<small class="muted">Not asked</small>' : x.a ? '<span class="clamp" title="' + E(x.a) + '">' + E(x.a) + '</span>' : tag('Awaiting reply', 'warn'); }}));
  return [{id: 'assess', name: 'Assessment', cols: assess, shutLabel: 'Overall verdict', shut: i => ratingTag((verdictOf(p, subs[i]) || [])[0])},
    ...sections, ...(fuCols.length ? [{id: 'fu', name: 'Follow-ups', cols: fuCols, shutLabel: 'Answered', shut: i => { const x = subs[i].followups || []; return x.filter(y => y.a).length + ' of ' + x.length; }}] : [])];
}
// Choose the columns: whole groups or single questions.
function columnsDrawer() {
  const p = P(); if (!Q(p, S.atQ)) S.atQ = p.questionnaires.find(x => submitted(p, x.id).length).id;
  const fq = Q(p, S.atQ), groups = assessGroups(p, fq, submitted(p, fq.id)), hid = hiddenFor(p, fq);
  drawer('Columns', '<p class="drawer-lead">Tick the questions to show as columns. Tick a group’s name to show or remove all of it.</p>' +
    groups.map(g => { const on = g.cols.filter(c => !hid.includes(c.id)).length; return '<fieldset class="col-group"><legend><label class="toggle"><input type="checkbox" data-acolgroup="' + g.id + '"' + (on === g.cols.length ? ' checked' : '') + '> ' + E(g.name) + ' <small class="muted">' + on + ' of ' + g.cols.length + '</small></label></legend>' + g.cols.map(c => '<label class="toggle"><input type="checkbox" data-acol="' + E(c.id) + '"' + (hid.includes(c.id) ? '' : ' checked') + '> <span title="' + E(c.tip || '') + '">' + c.label + '</span></label>').join('') + '</fieldset>'; }).join(''),
    '<button type="button" data-acols-reset>Assessment only</button><button type="button" data-acols-all>Show all</button><button type="button" class="primary" data-close>Done</button>');
}
function selectionPanel(p) {
  const s = p.selection, group = sg => p.sites.filter(v => v.segment === sg);
  const siteLine = v => { const cl = v.checklist || [], dn = cl.filter(c => c[1]).length, n = s.notices[v.id]; return '<div class="sel-site">' + segDot(v.segment) + siteName(p, v.id) + '<small class="muted">' + E(v.loc) + (cl.length ? ' · checklist ' + dn + ' of ' + cl.length : '') + '</small><span class="sel-notice">' + (n ? (n[1] ? tag(n[0] + ' notice sent ' + day(n[1]), 'good') : link('Send ' + n[0].toLowerCase() + ' notice', 'data-send-notice="' + v.id + '"')) : '') + '</span></div>'; };
  return '<section class="panel award"><div class="pad"><div class="line"><h2>' + icon(I.select) + ' ' + plural(group('Selected').length, 'site') + ' selected' + (group('Backup').length ? ', ' + group('Backup').length + ' backup' : '') + '</h2>' + tag('Sites selected', 'good') + '</div><dl class="grid3"><div><dt>Decided</dt><dd>' + dayY(s.date) + ' · ' + E(s.approver) + '</dd></div><div><dt>Projection</dt><dd>' + (() => { const x = projection(p, ['Selected']); return num(x.eligible) + ' eligible ' + periodShort(p.scope) + ' against a target of ' + p.scope.design.target; })() + '</dd></div><div><dt>Not selected</dt><dd>' + (group('Not selected').map(v => E(v.name) + (s.notices[v.id] && !s.notices[v.id][1] ? ' · ' + link('Send notice', 'data-send-notice="' + v.id + '"') : '')).join('<br>') || '—') + '</dd></div></dl><p style="margin-top:12px"><strong>Rationale.</strong> ' + E(s.rationale) + '</p></div>' +
    '<h2 style="border-top:1px solid #e1e6ec">Selected and backup sites</h2><div class="pad" style="padding-top:0">' + [...group('Selected'), ...group('Backup')].map(siteLine).join('') + '<p class="muted" style="font-size:13px;margin:10px 0 0">Feasibility ends here. Files and a checklist for each site, such as contracts and approvals, are kept in its site panel.</p></div></section>';
}
const PROJECTION_VIEW = {id: 'proj', title: 'Projection', summary: 'Eligible patients and enrolment a month, summed from the sites’ answers, against the target. Calculated, never edited.', kind: 'Calculated'};
function renderViews(p) {
  if (S.viewId === 'proj') return '<div style="margin:0 0 12px"><button class="link crumb" data-view-back>All custom views</button><h2 style="font-size:20px;margin:0">Projection</h2><small class="muted">Built in · calculated from the answers</small></div>' + panel('', projectionPanel(p));
  if (S.viewId) {
    const v = p.views.find(x => x.id === S.viewId);
    if (!v) { S.viewId = null; return renderViews(p); }
    const mine = D.role === 'owner' || v.authorId === D.user.id || p.ownerId === D.user.id;
    return '<div class="view-head"><div><button class="link crumb" data-view-back>All custom views</button><h2 style="font-size:20px;margin:0">' + E(v.title) + '</h2>' + meta(v.by, v.date, v.renderer === 'live' ? 'live data' : 'data as of ' + dayY(v.date)) + '</div><div class="title-actions">' +
      (v.renderer === 'interactive' && D.role !== 'reader' ? '<button class="primary" data-view-state="' + v.id + '">Save values</button>' : '') + (mine && D.role !== 'reader' && !p.archived ? '<button data-view-remove="' + v.id + '">Delete view</button>' : '') + '</div></div>' +
      (v.summary ? '<p class="muted" style="margin:0 0 12px;font-size:14px">' + E(v.summary) + '</p>' : '') + panel('', '<div class="view-frame">' + viewBody(p, v) + '</div>');
  }
  const cols = 'grid-template-columns: minmax(240px, 2fr) 110px minmax(160px, 1fr);';
  return list(cols, ['View', 'Type', 'Created'], [PROJECTION_VIEW, ...p.views].map(v => row(cols, ['<button type="button" class="item-link" data-open-view="' + v.id + '">' + E(v.title) + '</button><small class="row-sub">' + E(v.summary) + '</small>', E(v.kind), v.by ? meta(v.by, v.date) : '<small class="muted">Built in</small>'])), 600) +
    '<section class="panel" style="margin-top:16px"><div class="pad"><p style="margin:0 0 10px;font-size:14px">Ask an assistant for any view of this project, such as an enrolment projection, a CDA tracker, a variable completeness heat map or a budget comparison, and save it here.</p>' + assistants('Create with', 'view') + '</div></section>';
}
// Live views render their query as a table, or as bars when grouped. Authored views (static and interactive) are
// sanitised and mounted in a shadow root by mountView() after each render (app/shared/views.js).
const VIEWS = () => window.FEASIBILITY_VIEWS;
const cell = (k, x) => typeof x === 'number' ? (/amount|total|sum/.test(k) ? money(x) : x.toLocaleString('en-GB')) : typeof x === 'boolean' ? (x ? 'Yes' : '') : E(x ?? '');
function viewBody(p, v) {
  if (v.renderer !== 'live') return '<div class="view-host" data-view-host="' + v.id + '"></div>';
  let out;
  try { out = VIEWS().run(p.raw, v.query); } catch (e) { return '<p class="pad">This view’s query no longer works: ' + E(e.message) + '</p>'; }
  const label = k => E(k.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()));
  if (out.groups) {
    const val = g => out.sum ? g.sum : g.count, max = Math.max(1, ...out.groups.map(val));
    return out.groups.length ? '<div class="pad view-bars">' + out.groups.map(g => '<div class="view-bar"><span>' + E(g.key === '' || g.key == null ? '—' : String(g.key)) + '</span>' + meter(val(g) / max * 100) + '<strong>' + cell(out.sum ? out.sum : 'count', val(g)) + '</strong></div>').join('') + '</div>' : '<p class="pad muted">No data yet.</p>';
  }
  return out.rows.length ? '<div class="scroll"><table class="cmp view-table"><thead><tr>' + out.fields.map(f => '<th>' + label(f) + '</th>').join('') + '</tr></thead><tbody>' +
    out.rows.map(r => '<tr>' + out.fields.map(f => '<td' + (typeof r[f] === 'number' ? ' class="num"' : '') + '>' + cell(f, r[f]) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' : '<p class="pad muted">No data yet.</p>';
}
function mountView() {
  const host = $('[data-view-host]'); if (!host || host.shadowRoot) return;
  const v = P().views.find(x => x.id === host.dataset.viewHost); if (!v) return;
  const root = host.attachShadow({mode: 'open'});
  const style = document.createElement('style');
  style.textContent = ':host{display:block;font:14px/1.5 Inter,system-ui,sans-serif;color:#172638;padding:16px;overflow:auto}table{border-collapse:collapse}';
  root.append(style, VIEWS().sanitize(v.presentation, document));
  for (const el of root.querySelectorAll('input[id],select[id],textarea[id]')) {
    const x = v.state[el.id]; if (x === undefined) continue;
    if (el.type === 'checkbox' || el.type === 'radio') el.checked = Boolean(x); else el.value = x;
  }
  if (v.renderer !== 'interactive' || D.role === 'reader') root.querySelectorAll('input,select,textarea').forEach(el => { el.disabled = v.renderer === 'interactive'; });
}
function viewValues() {
  const root = $('[data-view-host]')?.shadowRoot, out = {};
  for (const el of root ? root.querySelectorAll('input[id],select[id],textarea[id]') : []) out[el.id] = el.type === 'checkbox' || el.type === 'radio' ? el.checked : el.type === 'number' && el.value !== '' ? Number(el.value) : el.value;
  return out;
}

// Stage comment from the Assessment table: why a site is at its stage. Shown below the stage and kept in the site log.
function stageNoteDrawer(sid) {
  const p = P(), v = V(p, sid), sn = v.stageNote;
  drawer('Stage comment · ' + E(v.name), '<p class="drawer-lead">Stage: <strong>' + E(stageOf(p, v)) + '</strong>. The comment shows below the stage on the Assessment table and is kept in the site log.</p>' +
    '<label class="field">Comment<textarea id="stage-note-text" rows="4" placeholder="e.g. Strong PI and the fastest start-up; keep as backup if budget is too high">' + E(sn?.text || '') + '</textarea></label>' +
    (sn ? '<small class="muted">Last changed by ' + E(sn.by) + ' · ' + dayY(sn.date) + '</small>' : ''),
    '<button type="button" class="primary" data-save-stage-note="' + sid + '">Save comment</button>');
  later(() => $('#stage-note-text')?.focus());
}

/* ---------- Settings: the same sections, markup and icons as TrialAgents Pipeline ---------- */
const SETTINGS = ['Personal', 'App', 'Team', 'Logs', 'Billing', 'Notifications', 'Support'];
const SETTINGS_ICONS = {Personal: 'M3 21h18 M6 21V7l6-4 6 4v14 M9 9h1 M14 9h1 M9 13h1 M14 13h1 M10 21v-4h4v4', App: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.7 1.7 0 0 0 .3 1.9l-2.8 2.8a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6h-4a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3L4.2 17a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14v-4a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L7 4.2a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3h4a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3L19.8 7a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1.1v4a1.7 1.7 0 0 0-1.6 1z',
  Team: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3.5 20a5.5 5.5 0 0 1 11 0 M16 5.5a3 3 0 0 1 0 5.8 M18 20a5 5 0 0 0-3.2-4.7', Logs: 'M3 12h4l2-7 4 14 2-7h6', Billing: 'M3 5h18v14H3z M3 10h18 M7 15h3',
  Notifications: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4', Support: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.5 9a2.7 2.7 0 0 1 5.2 1c0 2-2.7 2.2-2.7 4 M12 18h.01'};
const field = (label, input) => '<label class="field">' + label + input + '</label>';
const opts = (arr, v) => arr.map(([k, l]) => '<option value="' + E(k) + '"' + (k === v ? ' selected' : '') + '>' + E(l) + '</option>').join('');
// The plans, styled as Outsource's and Pipeline's Billing: package cards side by side, Premium (the plan with the team)
// featured. One paid plan, so there is no switching between paid plans; Free is reached by cancelling in Manage billing.
const CHECK = '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"></path></svg>';
function planCard(pl) {
  const cur = pl.name === D.plan, featured = pl.id === 'premium', owner = D.role === 'owner';
  const action = cur ? '<span class="pkg-action pkg-current">Current plan</span>'
    : pl.id === 'free' ? (owner ? '<button type="button" class="pkg-action" data-billing-portal>Cancel in Manage billing</button>' : '')
    : owner ? '<button type="button" class="pkg-action primary" data-plan="Premium">Upgrade to Premium</button>'
    : '<span class="pkg-action pkg-current">The workspace owner upgrades</span>';
  return '<article class="pkg' + (cur ? ' is-current' : '') + (featured ? ' is-featured' : '') + '"><div class="pkg-top"><h3>' + E(pl.name) + '</h3>' + (featured ? '<span class="pkg-badge">For teams</span>' : '') + '</div>' +
    '<p class="pkg-note">' + E(pl.note) + '</p><p class="pkg-price"><strong>' + E(pl.price) + '</strong><small>' + (pl.id === 'free' ? 'free for good' : 'per month') + '</small></p>' + action +
    '<ul class="pkg-features">' + pl.features.map(x => '<li>' + CHECK + '<span>' + E(x) + '</span></li>').join('') + '</ul></article>';
}
// Settings › Logs: the team audit history from the server (who did what, from the app, an assistant, a site or the
// email worker), with the prototype's filters and 10 entries a page.
const SOURCES = {web: 'App', site: 'Site', email: 'Email', system: 'System'};
const ACTIONS = {'questionnaire.send': 'Sent questionnaire', 'recipient.remind': 'Sent reminder', 'recipient.resend': 'Resent questionnaire', 'recipient.deactivate': 'Deactivated questionnaire',
  'questionnaire.extend': 'Extended deadline', 'questionnaire.reopen': 'Reopened questionnaire', 'questionnaire.close': 'Closed questionnaire', 'cda.final': 'Marked CDA final', 'cda.undo': 'Undid CDA final',
  'cda.upload': 'Uploaded signed CDA', 'cda.returned': 'Signed CDA returned', 'cda.downloaded': 'CDA downloaded', 'question.answer': 'Answered site question', 'followup.send': 'Sent follow-up',
  'rating.save': 'Rated criterion', 'project.note': 'Added internal note', 'site.created': 'Added site', 'site.updated': 'Changed site', 'site.comment': 'Commented on site', 'site.stage': 'Changed stage',
  'selection.save': 'Recorded selection', 'notice.sent': 'Sent selection notice', 'response.submitted': 'Response submitted', 'questionnaire.declined': 'Site declined', 'question.asked': 'Site asked a question',
  'followup.answered': 'Site answered a follow-up', 'colleague.added': 'Site added a colleague', 'email.sent': 'Email sent', 'project.create': 'Created project', 'project.save': 'Changed project',
  'questionnaire.created': 'Drafted questionnaire', 'questionnaire.updated': 'Changed draft questionnaire', 'view.created': 'Created view', 'view.updated': 'Changed view', 'project.archive': 'Archived project', 'project.restore': 'Restored project'};
const actionName = a => ACTIONS[a] || a.replace(/[._]/g, ' ').replace(/^./, c => c.toUpperCase());
async function loadLogs() {
  const f = S.logF;
  try { S.logs = await C.query('logs', {page: S.logPage, search: f.q, project: f.project || undefined, member: f.member, source: f.source, action: f.action, from: f.from || undefined, to: f.to || undefined}); }
  catch (e) { S.logs = {entries: [], total: 0, page: 1, pages: 1, facets: {members: [], sources: [], actions: []}}; notify(e.message); }
  if (S.view === 'settings') render();
}
const logTarget = e => [D.projects.find(p => p.id === e.project_id)?.name, e.details?.site || e.details?.title || e.details?.name || e.details?.email].filter(Boolean).join(' · ') || 'Details';
function auditPanel() {
  if (!S.logs) { S.logs = {loading: true}; loadLogs(); }
  const L = S.logs, f = S.logF;
  if (L.loading) return panel('Audit history', '<p class="pad">Loading…</p>');
  const pick = (k, label, all_, vals) => '<label>' + label + '<select data-logf="' + k + '"><option value="">' + all_ + '</option>' + vals.map(([v, l]) => '<option value="' + E(v) + '"' + (v === f[k] ? ' selected' : '') + '>' + E(l) + '</option>').join('') + '</select></label>';
  const pg = L.page, pages = L.pages, nums = [...Array(pages)].map((_, i) => i + 1).filter(n => pages <= 7 || n === 1 || n === pages || Math.abs(n - pg) <= 1);
  const pager = pages > 1 ? '<nav class="pager" aria-label="Log pages"><button type="button" data-log-page="' + (pg - 1) + '"' + (pg === 1 ? ' disabled' : '') + '>‹ Previous</button>' +
    nums.map((n, i) => (i && n - nums[i - 1] > 1 ? '<span class="pager-gap">…</span>' : '') + '<button type="button" data-log-page="' + n + '"' + (n === pg ? ' class="on" aria-current="page"' : '') + '>' + n + '</button>').join('') +
    '<button type="button" data-log-page="' + (pg + 1) + '"' + (pg === pages ? ' disabled' : '') + '>Next ›</button></nav>' : '';
  const active = Object.values(f).some(Boolean), time = d => dayY(C.iso(d)) + ' ' + new Date(d).toISOString().slice(11, 16);
  return '<form class="filters" data-filter-logs><label>Search<input name="query" value="' + E(f.q) + '" placeholder="Member, action or record"></label>' + pick('project', 'Project', 'All projects', D.projects.map(p => [p.id, p.name])) + pick('member', 'Member', 'Everyone', L.facets.members.sort().map(x => [x, x])) +
    pick('source', 'Source', 'App and assistants', L.facets.sources.sort().map(x => [x, SOURCES[x] || x])) + pick('action', 'Action', 'All actions', L.facets.actions.sort().map(x => [x, actionName(x)])) +
    '<label>From<input type="date" data-logf="from" value="' + E(f.from) + '"></label><label>To<input type="date" data-logf="to" value="' + E(f.to) + '"></label><button type="submit">Search</button><button type="button" data-log-reset' + (active ? '' : ' disabled') + '>Reset</button></form>' +
    panel('Audit history <span class="count">' + L.total + '</span>', L.entries.length ? table(['Time', 'Member', 'Source', 'Action', 'Project', 'Details'], L.entries.map(e => '<tr><td>' + time(e.happened_at) + '</td><td>' + E(e.actor_name) + '</td><td>' + (A[e.source] || !SOURCES[e.source] && !/ workspace$/.test(e.source) ? tag(e.source, 'ai') : E(SOURCES[e.source] || e.source)) + '</td><td>' + E(actionName(e.action)) + '</td><td>' + E(D.projects.find(p => p.id === e.project_id)?.name || '') + '</td><td><details class="log-detail"><summary>' + E(logTarget(e)) + '</summary><pre>' + E(JSON.stringify(e.details, null, 2)) + '</pre></details></td></tr>'), 'audit-table') +
      '<div class="log-foot"><small class="muted">Showing ' + ((pg - 1) * 10 + 1) + '–' + ((pg - 1) * 10 + L.entries.length) + ' of ' + L.total + '</small>' + pager + '</div>' : '<p class="pad">No activity matches.' + (active ? ' ' + link('Reset filters', 'data-log-reset') : '') + '</p>', 'audit-panel');
}
// Each assistant's connection to Feasibility, on the website (Intel's /api/account/<assistant>?product=feasibility):
// its status, and Disconnect, which revokes that assistant's access to Feasibility only. Nothing shows if it cannot load.
const CONN = {};
function connection(n) {
  if (!(n in CONN)) {
    CONN[n] = null;
    fetch('/api/account/' + n.toLowerCase() + '?product=feasibility', {credentials: 'same-origin'}).then(r => r.ok ? r.json() : null)
      .then(j => { CONN[n] = typeof j?.connected === 'boolean' ? j.connected : undefined; if (S.view === 'settings') render(); }, () => { CONN[n] = undefined; });
  }
  return CONN[n] === true ? '<p class="muted conn-line">Connected · <button type="button" class="text-link" data-disconnect="' + E(n) + '">Disconnect</button></p>'
    : CONN[n] === false ? '<p class="muted conn-line">Not connected</p>' : '';
}
async function disconnect(t, n) {
  if (!await askFirst('Disconnect ' + n + ' from Feasibility? ' + n + ' will need your permission again before it can use your workspace.', 'Disconnect')) return;
  return act(t, async () => {
    const r = await fetch('/api/account/' + n.toLowerCase() + '?product=feasibility', {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({confirm: true})});
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Disconnection could not be completed. Try again.');
    CONN[n] = false; render();
  }, n + ' disconnected');
}
// Inside a panel: Personal and Support as in-panel forms (the website's account pages cannot be opened there).
function personalPanel() {
  if (!S.account) { S.account = {loading: true}; C.query('account.read').then(a => { S.account = a; render(); }, e => { S.account = {error: e.message}; render(); }); }
  const a = S.account;
  if (a.loading) return panel('Your account', '<p class="pad">Loading…</p>');
  if (a.error) return panel('Your account', '<div class="pad"><p class="drawer-lead">' + E(a.error) + '</p><button type="button" data-open-app>Open on feasibility.trialagents.com</button></div>');
  return panel('Email address', '<div class="pad account-email"><strong>' + E(a.email) + '</strong><small class="muted">Your sign-in and notification email</small></div>') +
    panel('Personal details', '<form class="pad gearform" data-save-account><div class="grid">' + field('First name', '<input name="firstName" value="' + E(a.firstName) + '" required maxlength="80">') + field('Last name', '<input name="lastName" value="' + E(a.lastName) + '" required maxlength="80">') + '</div>' +
      field('Organization', '<input name="organization" value="' + E(a.organization) + '" maxlength="160" placeholder="Company or institution">') + '<button type="submit" class="primary">Save details</button></form>') +
    panel('Password and sign-in', '<div class="pad"><p class="drawer-lead">Change your password or email on the website.</p><button type="button" data-open-app>Open on feasibility.trialagents.com</button></div>');
}
function supportPanel() {
  const lk = (url, label) => '<button type="button" data-open-link="' + E(url) + '">' + E(label) + '</button>';
  return panel('Contact support', S.supportSent ? '<div class="pad"><p class="drawer-lead"><strong>Message received.</strong> We will reply to ' + E(D.user.email) + '.</p><button type="button" data-support-again>Send another message</button></div>'
      : '<form class="pad gearform" data-support><label class="field">Your message<textarea name="message" rows="6" required maxlength="5000" placeholder="Tell us what you need help with"></textarea></label><p class="muted mail-from">We reply to ' + E(D.user.email) + '.</p><button type="submit" class="primary">Send message</button></form>') +
    panel('Legal', '<div class="pad"><p class="drawer-lead">TrialAgents policies for Feasibility.</p><div class="example-actions">' + lk('https://feasibility.trialagents.com/privacy', 'Privacy Policy') + lk('https://feasibility.trialagents.com/terms', 'Terms of Service') + lk('https://feasibility.trialagents.com/support', 'Help and support') + lk('mailto:contact@trialagents.com', 'contact@trialagents.com') + '</div></div>');
}
// The automatic emails nobody previews, named wherever something is sent (docs/PRODUCTION.md › Automatic email is disclosed).
const autoEmails = () => { const n = D.settings.cdaRemindDays; return 'Feasibility also emails on its own, without showing you each email first: reminders 7 days and 1 day before each site’s deadline to sites that have not answered' + (n ? '; a CDA reminder ' + plural(n, 'day') + ' after sending while a CDA is not returned' : '') + '; a receipt to a site that submits; and your team’s notifications, including the day after a deadline. ' + (n ? 'Change the CDA reminder in Settings › App.' : 'CDA reminders are off in Settings › App.'); };
const autoDisclosure = () => '<p class="muted mail-auto" data-auto-emails>' + E(autoEmails()) + '</p>';
const PLAN_OWNER = 'The workspace owner manages the plan in the Feasibility web app.';
function renderSettings() {
  const tab = S.settingsTab, si = d => '<svg aria-hidden="true" fill="none" height="18" viewBox="0 0 24 24" width="18" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="' + d + '"></path></svg>';
  const menu = '<div class="pipeline-settings"><nav class="settings-tabs" aria-label="Settings sections">' + SETTINGS.map(n => '<button type="button" data-settings-section="' + n + '" aria-pressed="' + (tab === n) + '" class="' + (tab === n ? 'active' : '') + '">' + si(SETTINGS_ICONS[n]) + n + '</button>').join('') + '</nav></div>';
  let body = '';
  // On the website these are the shared TrialAgents account pages; an assistant's panel cannot open them, so it shows its own.
  if ((tab === 'Personal' || tab === 'Support') && !HOST) body = '<iframe class="account-frame" title="' + tab + '" src="/pipeline-account?tab=' + (tab === 'Support' ? 'support' : 'account') + '"></iframe>';
  if (tab === 'Personal' && HOST) body = personalPanel();
  if (tab === 'Support' && HOST) body = supportPanel();
  if (tab === 'App') {
    const st = D.settings, owner = D.role === 'owner', dis = owner ? '' : ' disabled';
    body = (owner ? '' : '<div class="banner info"><span>Only the workspace owner changes these settings.</span></div>') +
      panel('Sender name', '<form class="pad gearform" data-save-sender>' + field('Organization name', '<input name="org" data-org-name value="' + E(D.sponsor || '') + '" placeholder="' + E(D.user.name) + '"' + dis + '>') + '<p class="muted mail-from" data-from-line>Emails come from <strong>' + E(MAIL().senderName(D.sponsor, D.user.name)) + '</strong> &lt;' + MAIL().ADDRESS + '&gt;. Without an organization name, your name is used.</p><button type="submit" class="primary"' + dis + '>Save sender name</button></form>') +
      panel('Questionnaire defaults', '<form class="pad gearform" data-save-settings>' + field('Currency', '<select name="currency"' + dis + '>' + opts(['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'AUD', 'JPY'].map(x => [x, x]), st.currency) + '</select>') + field('Date format', '<select name="dateFormat"' + dis + '>' + opts([['short', '23 Nov'], ['dmy', 'DD/MM/YYYY'], ['mdy', 'MM/DD/YYYY'], ['iso', 'YYYY-MM-DD']], st.dateFormat) + '</select>') +
        field('Default deadline (weeks after you create a questionnaire)', '<input type="number" name="weeks" min="1" max="26" value="' + st.weeks + '"' + dis + '>') + '<p class="muted" style="font-size:13px;margin:-4px 0 12px">Sites without an answer are reminded automatically 1 week and 1 day before the deadline. When it passes, the project owner is notified to close the questionnaire or extend the deadline.</p>' +
        field('Remind sites about an unreturned CDA after (days, 0 turns it off)', '<input type="number" name="cdaRemindDays" min="0" max="30" value="' + st.cdaRemindDays + '"' + dis + '>') + '<button type="submit" class="primary"' + dis + '>Save settings</button></form>') +
      '<div class="assistant-settings-cards">' + (HOST ? panel(HOST.assistant, '<div class="pad"><p>You are using Feasibility inside ' + HOST.assistant + ', signed in as ' + E(D.user.email) + '. ' + HOST.assistant + ' works within your role in this workspace; you approve anything sent to sites, and a CDA becomes final only when you, or ' + HOST.assistant + ' at your request, mark it. Disconnect it in Settings › App on the website.</p><button type="button" data-open-app>Open on feasibility.trialagents.com</button></div>')
        : ASSISTANTS.map(n => panel(n, '<div class="pad"><p>Use Feasibility inside ' + n + '. With your permission, ' + n + ' can draft a scope from a synopsis, build questionnaires, find sites with TrialAgents Intel or from your own lists, draft ratings for you to review and save custom views. You approve anything sent to sites; a CDA becomes final only when you, or ' + n + ' at your request, mark it.</p>' + connection(n) + assistantButton(n, 'Open in') + '</div>')).join('')) + '</div>';
  }
  if (tab === 'Team') {
    const owner = D.role === 'owner';
    if (owner && !S.teamLoaded) { S.teamLoaded = true; C.team().then(render, e => notify(e.message)); }
    const invite = !owner ? '<p class="pad">Only the workspace owner invites members.</p>' : teamPlan() ? '<form class="pad gearform" data-invite>' + field('Email', '<input type="email" name="email" required>') + field('Access', '<select name="role"><option value="editor">Editor</option><option value="reader">Read only</option></select>') + '<div class="composer-row">' + emailPreviewLink('teamInvite') + '<button class="primary">Send invitation</button></div></form>'
      : HOST ? '<div class="pad team-offer"><p>Inviting editors and read-only members is not included in this workspace’s plan. ' + PLAN_OWNER + '</p></div>'
      : '<div class="pad"><p>Invite unlimited team members with Premium, ' + D.plans[1].price + ' per month.</p><button class="primary team-upgrade" data-settings-go="Billing">See plans</button></div>';
    body = panel('Members', table(['Member', 'Access'], D.team.map(m => '<tr><td>' + meta(m.name) + '<small class="row-sub">' + E(m.email) + '</small></td><td>' + (m.key === 'owner' || !owner ? E(m.role) : '<select class="stage-select" data-member="' + E(m.id) + '" aria-label="Access for ' + E(m.name) + '">' + opts([['editor', 'Editor'], ['reader', 'Read only'], ['remove', 'Remove member']], m.key) + '</select>') + '</td></tr>'))) +
      panel('Invite team members', invite) + (owner ? panel('Pending invitations', D.invitations.length ? table(['Recipient', 'Access', ''], D.invitations.map(i => '<tr><td>' + E(i.email) + '<small class="row-sub">Expires ' + dayY(i.expires) + '</small></td><td>' + E(i.role) + '</td><td><button type="button" data-revoke="' + E(i.id) + '">Revoke</button></td></tr>')) : '<p class="pad">No pending invitations.</p>') : '');
  }
  if (tab === 'Logs') body = auditPanel();
  // Inside an assistant the plan is stated, never sold: no plans, prices or plan buttons (they stay on the website).
  if (tab === 'Billing' && HOST) body = panel('Plan', '<div class="pad"><p class="drawer-lead">This workspace is on ' + E(D.plan) + '.</p><p>' + (canSend() ? 'Its plan includes sending email to sites.' : 'Projects, scope, site lists, draft questionnaires and ratings are available. Sending email to sites is not included in this workspace’s plan.') + ' ' + PLAN_OWNER + '</p>' + (HOST.billingOnWebsite ? '<button type="button" data-billing-portal>Open Billing on the website</button>' : '') + '</div>');
  else if (tab === 'Billing') {
    const owner = D.role === 'owner', b = D.billing || {}, cur = D.plans.find(x => x.name === D.plan);
    const status = D.plan === 'Free' ? '' : '<div class="pkg-status"><span><strong>' + E(cur.name) + ' · ' + E(cur.price) + ' per month</strong>' + (D.renews ? '<small>Paid through ' + dayY(D.renews) + '</small>' : '') + '<small>' + plural(D.team.length, 'member') + ' · unlimited</small></span>' + (owner && b.customer ? '<button type="button" data-billing-portal>Manage billing</button>' : '') + '</div>';
    body = (owner ? '' : '<div class="banner info"><span>You are on ' + E(D.plan) + '. Only the workspace owner manages billing.</span></div>') +
      (owner && b.suspended && b.customer ? '<div class="banner warn"><span>Your subscription is not active. Update the payment method in Manage billing.</span><button type="button" data-billing-portal>Manage billing</button></div>' : '') +
      '<section class="pkg-section" aria-labelledby="pkg-title"><div class="pkg-head"><div><span class="pkg-eyebrow">Feasibility plans</span><h2 id="pkg-title">Plan for free. Pay when you send.</h2>' +
      '<p>Projects, scope, site lists and draft questionnaires are free. Sending questionnaires, CDAs, reminders and follow-ups to sites needs Premium, which includes your whole team. Monthly, cancel any time; payments are handled by Stripe.</p></div>' + status + '</div>' +
      '<div class="pkg-grid">' + D.plans.map(planCard).join('') + '</div></section>';
  }
  if (tab === 'Notifications') {
    const T = MAIL().T, mrow = (key, ctrl) => '<div class="mail-pref"><span><strong>' + E(T[key].label) + '</strong><small>' + E(T[key].when) + '</small></span><span class="mail-ctrl">' + emailPreviewLink(key, '', 'Preview') + ctrl + '</span></div>';
    const fixed = key => mrow(key, '<small class="mail-always">Always sent</small>');
    body = '<section class="panel"><p class="pad mail-sender">' + icon(I.mail) + '<span>Every email comes from <strong>' + E(MAIL().senderName(D.sponsor, D.user.name)) + '</strong> &lt;' + MAIL().ADDRESS + '&gt;. Emails to sites reply to the person who sent them. ' + link('Change the sender name', 'data-settings-section="App"') + '</span></p></section>' +
      panel('Email me when', '<form class="pad gearform" data-save-prefs>' + PREFS.map(([k, key]) => mrow(key, '<input type="checkbox" role="switch" data-pref="' + k + '"' + (D.prefs[k] ? ' checked' : '') + ' aria-label="' + E(T[key].label) + '">')).join('') + '<button type="submit" class="primary">Save preferences</button></form>') +
      panel('Emails to sites', '<p class="pad muted panel-lead">Sent when you or a site act, except the automatic ones: reminders 7 days and 1 day before the deadline, the CDA reminder after the days in Settings › App, and the receipt when a site submits. You see every other message before it is sent.</p><div class="pad gearform mail-list">' + SITE_MAILS.map(fixed).join('') + '</div>') +
      panel('Emails to your team', '<div class="pad gearform mail-list">' + fixed('teamInvite') + '</div>');
  }
  return '<div class="title"><h1>Settings</h1></div><div class="settings-page">' + menu + '<div class="settings-sections">' + body + '</div></div>';
}

/* ---------- Site page: /r/<token>, and Preview as site from a questionnaire ---------- */
// The site page renders VX, the questionnaire as respond.mjs `open` returns it: anything that waits for the CDA is
// already removed by the server. The preview builds the same shape from the questionnaire being viewed or edited,
// read-only, as the site sees it once the CDA is final, and saves nothing.
function siteModel() {
  if (S.preview) {
    const p = P(), fq = S.draft || Q(p, S.qId) || p.questionnaires[0], owner = member(p.ownerId);
    return {preview: true, org: org(), site: 'the site', project: p.name, contact: {name: ''}, state: 'open', deadline: fq.deadline || defaultDeadline(), late: false, closed: false,
      cda: fq.cda ? {status: 'Final', files: fq.cda.files, hold: fq.cda.hold, waits: heldParts(fq)} : null, waiting: {overview: false, documents: false, questions: false},
      questionnaire: {title: fq.title, instructions: fq.instructions, documents: fq.attachments, heldDocuments: 0, sections: fq.sections, rows: p.scope},
      overview: {...p.scope, project: p.name, description: p.description, contact: owner ? {name: owner.name, email: owner.email} : {name: p.owner}},
      response: null, messages: [], uploads: [], declined: null, colleagues: []};
  }
  return VX;
}
// The site page's pieces in the shapes the reviewed renderers take: a project (name, owner, scope), the site, the
// questionnaire and the site's own record.
function siteParts(x) {
  const ov = x.overview || {}, rows = x.questionnaire.rows || {};
  const scope = {summary: '', design: {}, period: {kind: 'year'}, milestones: [], eligibility: [], facilities: [], qualifications: [], variables: [], ...ov, ...rows};
  const p = {name: x.project, org: x.org, description: ov.description || '', owner: ov.contact?.name || '', ownerEmail: ov.contact?.email || '', scope};
  const docs = [...(x.questionnaire.documents || []).map(C.chip), ...(x.questionnaire.heldDocuments ? [{name: plural(x.questionnaire.heldDocuments, 'document'), held: true}] : [])];
  const fq = {title: x.questionnaire.title, instructions: x.questionnaire.instructions, cda: x.cda ? {files: x.cda.files.map(C.chip), hold: x.cda.hold} : null, sections: x.questionnaire.sections || [], attachments: docs, deadline: x.deadline};
  const resp = x.response || {}, msgs = x.messages || [];
  return {p, fq, resp, qs: msgs.filter(m => m.kind === 'question'), fus: msgs.filter(m => m.kind === 'followup')};
}
const lockCard = (x, what, extra = '') => '<section class="panel lock-card"><div class="pad"><span class="lock-chip big">' + icon(I.lock) + '</span><div><h2>Available once the CDA is final</h2><p>' + E(x.org) + ' shares ' + what + ' after the CDA is signed and confirmed. Download the CDA, have it signed by your institution and upload the signed copy. ' + E(x.org) + ' then confirms it.' + extra + '</p></div></div></section>';
function supCda(x) {
  const c = x.cda;
  if (!c) return '';
  if (c.status === 'Final') return x.preview ? '<div class="banner info"><span>' + icon(I.lock) + ' <strong>' + E(holdText({cda: c})) + '.</strong> This preview shows the questionnaire as a site sees it once its CDA is final.</span></div>' : '<div class="banner good"><span>' + icon(I.unlock) + ' <strong>CDA final' + (c.final ? ' since ' + dayY(C.iso(c.final.at)) : '') + '.</strong> Everything in this questionnaire is open to you.</span></div>';
  const step = (n, label, body, done) => '<li class="' + (done ? 'done' : '') + '"><i>' + (done ? icon(I.check, 2.4) : n) + '</i><div><strong>' + label + '</strong>' + body + '</div></li>';
  const ret = c.returned, open = x.state === 'open';
  return '<section class="panel cda-panel"><div class="pad"><h2 style="padding:0;margin:0 0 4px">' + icon(I.sign) + ' Confidentiality agreement</h2><p class="muted" style="margin:0 0 12px;font-size:14px">' + E(holdText({cda: c})) + '. ' + E(x.org) + ' confirms when the CDA is final.</p><ol class="site-steps">' +
    step(1, 'Download the CDA', fileChips(c.files.map(C.chip)).replace(/data-file=/g, 'data-sup-cda-download data-file='), ['Downloaded', 'Returned'].includes(c.status)) +
    step(2, 'Have it signed by your institution', '<small class="muted">Your research or contracts office usually signs. If it asks for changes, write to ' + E(x.org) + ' from the Questions tab.</small>', Boolean(ret)) +
    step(3, 'Upload the signed copy', ret ? (ret.file ? fileChips([C.chip(ret.file)]) : '') + '<small class="muted">' + (ret.side === 'sponsor' ? E(x.org) + ' has a signed copy · ' : 'Uploaded ') + dayY(C.iso(ret.at)) + (ret.side === 'site' ? ' by ' + E(ret.by) : '') + '</small>' : open ? '<label class="file-btn">' + i15(I.upload) + ' Upload signed CDA<input type="file" hidden data-sup-cda-upload></label>' : '', Boolean(ret)) +
    step(4, E(x.org) + ' confirms', '<small class="muted">' + (ret ? 'Waiting for ' + E(x.org) + '. You are emailed when it is final.' : 'You are emailed when it is final.') + '</small>', false) + '</ol></div></section>';
}
function renderSupplier() {
  const x = siteModel(), {p, fq, resp, qs, fus} = siteParts(x), w = x.waiting;
  const open = x.state === 'open', done = x.state === 'submitted', declined = x.state === 'declined', ro = x.preview || !open;
  const bar = x.preview ? '<div class="preview-bar">' + i15(I.eye) + '<span>Site preview: what a site sees when it opens this questionnaire. Nothing here is saved or sent.</span><button type="button" class="primary" data-return-app>' + i15(I.back) + ' Return to app</button></div>' : '';
  const tabs = [['overview', 'Overview', '', w.overview], ...(fq.instructions ? [['instructions', 'Instructions']] : []), ...(fq.cda ? [['cda', 'CDA']] : []),
    ...(w.questions ? [['locked', plural(x.questionnaire.sectionCount, 'section'), '', true]] : fq.sections.map(s => [s.id, s.name])), ['questions', done ? 'Questions and follow-ups' : 'Questions', (qs.length + fus.length) || '']];
  if (!tabs.some(t => t[0] === S.sup.tab)) S.sup.tab = 'overview';
  let body = '';
  if (S.sup.tab === 'overview') body = (w.overview ? lockCard(x, 'the study overview') : panel('', overviewSection(p, fq, a => a.held))) + (open && !x.preview ? panel('Not able to take part?', '<div class="pad" style="padding-top:0"><label class="field">Reason, shared with ' + E(x.org) + '<textarea id="decline-reason"></textarea></label><button type="button" data-sup-decline>Decline this questionnaire</button></div>') : '');
  else if (S.sup.tab === 'instructions') body = panel('', '<p class="pad">' + E(fq.instructions) + '</p>');
  else if (S.sup.tab === 'cda') body = panel('What waits for the CDA', '<div class="pad" style="padding-top:0">' + HOLD_PARTS.map(([k, l]) => '<div class="hold-row view"><span class="item-name">' + l + '</span>' + (fq.cda.hold[k] ? (x.cda.status === 'Final' ? tag('Open', 'good') : tag('Waits for the CDA', 'warn')) : tag('Open', 'good')) + '</div>').join('') + '</div>');
  else if (S.sup.tab === 'questions') {
    const reply = f => x.preview || !done ? '' : '<textarea class="note-input" rows="2" placeholder="Your reply" id="reply-' + f.id + '"></textarea><div class="composer-row"><input type="file" multiple aria-label="Attach files"><button type="button" class="primary" data-sup-reply="' + f.id + '">Send reply</button></div>';
    body = (open && !x.preview ? panel('Ask ' + E(x.org) + ' a question', '<div class="pad" style="padding-top:0"><label class="field">Your question<textarea id="ask-text" placeholder="Ask about the study, the CDA, a criterion or how to count"></textarea></label><div class="composer-row"><input type="file" multiple aria-label="Attach files" id="ask-files"><button type="button" class="primary" data-sup-ask>Send question</button></div><p class="muted" style="font-size:13px">You can ask questions until you submit, also before the CDA is final. After that, ' + E(x.org) + ' may send you follow-ups.</p></div>') : '') +
      panel('Your questions', qs.map((c, k) => qaBlock('S' + (k + 1), c.body, c.by_name, C.iso(c.at), c.files.map(C.chip), c.answer, c.answer_name ? x.org : '', C.iso(c.answer_at), c.answer_files.map(C.chip))).join('') || '<p class="pad">None yet.</p>') +
      (done ? panel('Follow-ups from ' + E(x.org), fus.map((f, k) => qaBlock('F' + (k + 1), f.body, f.by_name, C.iso(f.at), f.files.map(C.chip), f.answer, f.answer_name, C.iso(f.answer_at), f.answer_files.map(C.chip), reply(f))).join('') || '<p class="pad" style="padding-top:0">None yet.</p>') : '');
  }
  else if (S.sup.tab === 'locked') body = lockCard(x, 'the questions', ' You can already ask questions from the Questions tab.');
  else {
    const idx = fq.sections.findIndex(s => s.id === S.sup.tab), sec = fq.sections[idx], offset = fq.sections.slice(0, idx).reduce((n, s) => n + s.questions.length, 0), dis = ro ? ' disabled' : '';
    body = panel('', sec.questions.map((q, i) => { const cm = resp.comments?.[q.id] || '';
      return '<div class="qa vq' + (['eligibility', 'grid', 'budget'].includes(q.type) ? ' wide-q' : '') + '"><div class="vq-head"><span class="qn">' + (offset + i + 1) + '</span><span class="vq-text">' + E(q.text) + (q.required === false ? ' <small class="muted">(optional)</small>' : '') + (q.help ? '<small class="type-line">' + E(q.help) + '</small>' : '') + '</span><span class="vq-tools">' +
        (q.type !== 'file' ? '<label class="icon-btn" title="Attach files"><input type="file" multiple hidden data-q-attach="' + q.id + '"' + dis + '>' + icon(I.clip) + '<span class="sr">Attach files</span></label>' : '') +
        '<button type="button" class="icon-btn' + (cm ? ' on' : '') + '" title="Add a comment" aria-expanded="' + !!cm + '" data-q-comment="' + q.id + '"' + dis + '>' + icon(I.comment) + '<span class="sr">Add a comment</span></button></span></div>' +
        '<div class="vq-input">' + inputFor(p, q, resp.answers?.[q.id], ro) + '<div class="q-files" id="qf-' + q.id + '">' + fileChips([...(resp.files?.[q.id] || []).map(C.chip), ...(S.sup.pending[q.id] || []).map(f => ({name: f.name, size: C.size(f.size)}))]) + '</div><label class="q-comment" id="qc-' + q.id + '"' + (cm ? '' : ' hidden') + '><span class="label">Comment</span><textarea rows="2" placeholder="Add context for ' + E(x.org) + ', for example an assumption behind your answer or why the question does not fit your site"' + dis + '>' + E(cm) + '</textarea></label></div></div>'; }).join(''));
  }
  const due = x.deadline, dock = x.preview || declined ? '' : '<div class="workspace-access-dock"><div class="workspace-access workspace-access-docked"><p>' + (done ? 'Submitted ' + dayY(C.iso(resp.submitted)) : w.questions ? 'The questions open once the CDA is final' : x.late ? 'The deadline was ' + dayY(due) + ' · you can still submit' : (x.response ? 'Draft saved' : 'Not started') + ' · deadline ' + dayY(due)) + '</p>' +
    (open && !w.questions ? '<button type="button" data-sup-save>Save draft</button>' : '') + '<button type="button" data-sup-submit' + (done || w.questions || !open ? ' disabled' : '') + '>' + (done ? 'Submitted' : 'Submit response') + '</button></div></div>';
  const status = declined ? '<div style="margin-bottom:16px" class="banner warn"><span>You declined this questionnaire on ' + dayY(C.iso(x.declined?.date)) + '. ' + E(x.org) + ' has been told.</span></div>'
    : done ? '<div style="margin-bottom:16px" class="banner good"><span><strong>Submitted ' + dayY(C.iso(resp.submitted)) + (resp.submittedBy ? ' by ' + E(resp.submittedBy) : '') + (resp.late ? ', after the deadline' : '') + '.</strong> ' + E(x.org) + ' can now see your answers and may send follow-ups.</span></div>'
    : x.late && !x.preview ? '<div style="margin-bottom:16px" class="banner warn"><span><strong>The deadline was ' + dayY(due) + '.</strong> You can still submit until ' + E(x.org) + ' closes the questionnaire; your answers will be marked late.</span></div>' : '';
  return bar + intel('<div class="supplier-content"><h2 class="combined-table-title">' + E(fq.title) + '</h2><p class="supplier-meta">From ' + E(x.org) + ' · ' + E(p.name) + (x.preview ? '' : ' · Responding as ' + E(x.site) + (x.colleagues?.length ? ' with ' + plural(x.colleagues.length, 'colleague') : '')) + '</p>' + status + (declined ? '' : supCda(x)) + tabStrip(tabs, S.sup.tab, 'data-sup-tab') + '<div style="margin-top:16px">' + body + '</div>' + dock + '</div>');
}
// Reads the answers and comments on the open section, in the shapes app/shared/questionnaire.js checks.
function readSection() {
  const sec = VX?.questionnaire.sections?.find(s => s.id === S.sup.tab);
  if (!sec || VX.state !== 'open') return null;
  const answers = {}, comments = {}, num = v => v === '' ? null : Number(v);
  const rowNote = (qid, rid) => $('#rc-' + qid + '-' + rid + ' textarea')?.value.trim() || undefined;
  for (const q of sec.questions) {
    const els = $$('[data-ans="' + q.id + '"]');
    if (q.type === 'eligibility') {
      const rows = {};
      for (const i of $$('[data-row^="' + q.id + '|"]')) { const rid = i.dataset.row.split('|')[1], n = num(i.value), c = rowNote(q.id, rid); if (n != null || c) rows[rid] = {...(n != null ? {n: Math.round(n)} : {}), ...(c ? {comment: c} : {})}; }
      answers[q.id] = Object.keys(rows).length ? {rows} : null;
    } else if (q.type === 'grid') {
      const rows = {};
      for (const td of $$('[data-cell^="' + q.id + '|"]')) {
        const [, rid, cid] = td.dataset.cell.split('|'), el = td.querySelector('input,select'), t = td.dataset.type;
        const v = !el || el.value === '' ? null : ['number', 'percent'].includes(t) ? Number(el.value) : el.value;
        if (v != null) (rows[rid] ??= {})[cid] = v;
      }
      for (const rid of new Set($$('[data-cell^="' + q.id + '|"]').map(td => td.dataset.cell.split('|')[1]))) { const c = rowNote(q.id, rid); if (c) (rows[rid] ??= {}).comment = c; }
      answers[q.id] = Object.keys(rows).length ? {rows} : null;
    } else if (q.type === 'budget') {
      const lines = {};
      for (const i of $$('[data-line^="' + q.id + '|"]')) { const lid = i.dataset.line.split('|')[1], n = num(i.value), c = rowNote(q.id, lid); if (n != null || c) lines[lid] = {...(n != null ? {amount: n} : {}), ...(c ? {comment: c} : {})}; }
      const added = $$('[data-budget-lines="' + q.id + '"] .col-edit').map(r => { const [t, b, n] = r.querySelectorAll('input,select'); return {text: t.value.trim(), basis: b.value, amount: n.value === '' ? null : Number(n.value)}; }).filter(l => l.text);
      answers[q.id] = Object.keys(lines).length || added.length ? {lines, ...(added.length ? {added} : {})} : null;
    } else if (q.type === 'multi_choice') { const l = els.filter(e => e.checked).map(e => e.value); answers[q.id] = l.length ? l : null; }
    else if (['yes_no', 'scale'].includes(q.type) || (q.type === 'single_choice' && q.display === 'radio')) { const c = els.find(e => e.checked); answers[q.id] = c ? (q.type === 'scale' ? Number(c.value) : c.value) : null; }
    else if (q.type === 'number') answers[q.id] = els[0].value === '' ? null : Number(els[0].value);
    else if (q.type !== 'file') answers[q.id] = els[0]?.value.trim() || null;
    const cm = $('#qc-' + q.id + ' textarea'); if (cm) comments[q.id] = cm.value.trim();
  }
  return {answers, comments};
}
async function saveSite() {
  const data = readSection() || {answers: {}, comments: {}}, files = {};
  for (const [qid, list] of Object.entries(S.sup.pending)) if (list.length)
    files[qid] = [...(VX.response?.files?.[qid] || []).map(f => ({id: f.id})), ...(await C.readFiles(list)).map(f => ({name: f.name, url: f.url}))];
  if (!Object.keys(data.answers).length && !Object.keys(data.comments).length && !Object.keys(files).length) return;
  await C.site('save', TOKEN, {...data, files}, true);
  S.sup.pending = {};
  VX = await C.site('open', TOKEN);
}
const reopen = async () => { VX = await C.site('open', TOKEN); render(); };
function renderSiteError(e) {
  document.body.classList.add('supplier'); $('#rail').innerHTML = '';
  $('#app').innerHTML = intel('<div class="supplier-content"><section class="panel signin"><div class="pad"><h2 style="font-size:20px">' + (e.status === 403 ? 'Sign in with the invited email' : 'This questionnaire is not available') + '</h2><p>' + E(e.message) + '</p>' +
    (e.status === 403 ? '<p>The questionnaire was sent to named contacts. Sign out and sign in, or create a TrialAgents account, with the email address the invitation reached, or ask a colleague who received it to add you.</p>' : '') + '<button type="button" class="primary" data-sup-signout>Sign out</button></div></section></div>');
}
// Someone at the site adds a colleague: first and last name, title and email. The colleague is emailed and can open
// the questionnaire with that email; the sponsor sees the new contact.
function colleagueDrawer() {
  drawer('Add a colleague', '<p style="font-size:14px">Your colleague gets an email and can fill in the questionnaire with you, for example your study coordinator or research office. ' + E(VX.org) + ' sees who you added.</p><div class="grid"><label class="field">First name<input id="col-first" autocomplete="off"></label><label class="field">Last name<input id="col-last" autocomplete="off"></label></div><div class="grid"><label class="field">Title<input id="col-title" placeholder="e.g. Study coordinator"></label><label class="field">Work email<input type="email" id="col-email"></label></div>', '<button type="button" class="primary" data-add-colleague>Add and send invitation</button>');
}

/* ---------- Emails (templates in app/shared/emails.js; the prototype previews them, it sends nothing) ---------- */
const MAIL = () => window.FEASIBILITY_EMAILS;
const PREFS = [['response', 'teamResponse'], ['question', 'teamQuestion'], ['followup', 'teamFollowUpReply'], ['declined', 'teamDeclined'], ['cda', 'teamCdaReturned'], ['deadline', 'teamDeadline'], ['weekly', 'teamWeekly'], ['owner', 'teamOwner']];
const SITE_MAILS = ['siteInvite', 'siteCdaReminder', 'siteCdaFinal', 'siteReminder', 'siteExtended', 'siteClosed', 'siteResend', 'siteDeactivated', 'siteAnswer', 'siteFollowUp', 'siteReceipt', 'siteColleague', 'siteSelected', 'siteBackup', 'siteNotSelected'];
const emailPreviewLink = (key, extra = '', label = 'Preview email') => '<button type="button" class="text-link mail-link" data-email-preview="' + key + '"' + extra + '>' + icon(I.mail) + ' ' + label + '</button>';
// Context for a template: the open project, a site and questionnaire where known, and the text being edited.
function mailCtx(key, sid, qid) {
  const p = P(), x = sid && recipientOf(p, sid), fq = (qid && qid !== 'draft' && Q(p, qid)) || (qid === 'draft' && S.draft) || x?.fq || p.questionnaires[0] || {title: 'Feasibility questionnaire', deadline: defaultDeadline(), sections: [], recipients: []};
  const v = sid ? V(p, sid) : p.sites.find(o => o.contacts?.length) || {name: 'Klinikum Nordstadt', contacts: [{name: 'Henrike Vogel'}]};
  const resp = sid && respOf(p, sid), rec = x?.rec, sq = resp?.siteQuestions?.[0], fu = resp?.followups?.find(f => f.a) || resp?.followups?.[0];
  const newDl = $('#drawer[open] [data-new-deadline]')?.value, close = newDl || (rec ? expiry(fq, rec) : fq.deadline || defaultDeadline()), subs = p.questionnaires.flatMap(q => q.recipients).length;
  const msgBox = $('#drawer[open] #msg-body') || $('#drawer[open] #send-msg');
  const waitsText = fq.cda ? heldParts(fq) : '';
  return {org: (D.sponsor || '').trim(), user: D.user.name, userEmail: D.user.email, site: v.name, contact: (v.contacts?.[0]?.name || '').split(' ')[0], project: p.name, questionnaire: fq.title,
    openUntil: dayY(close), previous: dayY(fq.deadline), outstanding: fq.recipients ? outstanding(p, fq).map(r => V(p, r.siteId).name + (fq.deadline && expiry(fq, r) > fq.deadline ? ' (own deadline ' + dayY(expiry(fq, r)) + ')' : '')) : [], answered: fq.recipients ? submitted(p, fq.id).length + ' of ' + plural(fq.recipients.length, 'site') : '', cdaPending: !!(rec && fq.cda && cdaStatus(fq, rec) !== 'Final'), link: 'https://feasibility.trialagents.com/r/' + (fq.id || 'r1'), message: msgBox ? msgBox.value : '', started: !!resp, automatic: !msgBox && /Reminder/.test(key),
    cda: !!fq.cda, cdaWaits: waitsText,
    question: (key === 'siteFollowUp' || key === 'teamFollowUpReply') ? (($('#new-followup')?.value || '').trim() || fu?.q || 'Do the 96 patients include those in the Phase 3 study?') : (sq?.q || 'Can patients diagnosed by surgical lung biopsy before 2022 be counted under I2?'),
    answer: key === 'teamFollowUpReply' ? (fu?.a || 'No, the 14 patients in the Phase 3 study are excluded.') : (sq && $('#ans-' + sq.id)?.value.trim()) || sq?.a || 'Yes, if they would meet the 2022 guideline.',
    asked: sq?.by || v.contacts?.[0]?.name || '', reason: rec?.declined?.[1] || 'We already run two IPF studies.', date: dayY(resp?.submitted || D.today), by: resp?.by || v.contacts?.[0]?.name || '',
    answers: fq.sections ? allQs(fq).length + ' of ' + allQs(fq).length : '', files: resp ? plural(Object.values(resp.files || {}).flat().length, 'file') : '', progress: submitted(p).length + ' of ' + plural(subs, 'site'),
    returnedBy: rec?.cda?.returned?.by || 'Giulia Ferri', colleague: 'Anna Nowak', addedBy: v.contacts?.[0]?.name || 'Tomasz Lewandowski',
    role: $('[data-invite] select')?.value || 'Editor', expires: dayY(addDays(D.today, 14)), items: [[p.name, [['Responses to assess', String(submitted(p).filter(q => needsAssessing(p, q)).length)], ['Signed CDAs to confirm', String(cdaToFinalise(p).length)], ['Open site questions', String(openSQ(p).length)]]]]};
}
function emailPreview(key, sid, qid) {
  const c = mailCtx(key, sid, qid);
  const m = MAIL().render(key, c, $('link[rel=icon]')?.href || ''), t = MAIL().T[key];
  let dlg = $('#mailpreview');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'mailpreview'; dlg.className = 'mail-preview'; document.body.append(dlg); dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-mail-close]')) dlg.close(); }); }
  const to = t.audience === 'site' ? (key === 'siteColleague' ? {name: 'Anna Nowak', email: 'a.nowak@pomorze.example'} : V(P(), sid)?.contacts?.[0] || {name: 'Henrike Vogel', email: 'h.vogel@nordstadt.example'}) : key === 'teamInvite' ? {name: '', email: $('[data-invite] input[type=email]')?.value || 'sam@example.com'} : D.user;
  dlg.innerHTML = '<div class="mail-head"><div class="line"><h2>' + E(m.subject) + '</h2><button type="button" data-mail-close aria-label="Close">✕</button></div><dl class="mail-meta"><dt>From</dt><dd>' + E(m.from.replace(/"/g, '')) + '</dd>' + (m.replyTo ? '<dt>Reply to</dt><dd>' + E(m.replyTo) + '</dd>' : '') + '<dt>To</dt><dd>' + E((to.name ? to.name + ' <' : '') + to.email + (to.name ? '>' : '')) + '</dd><dt>Sent</dt><dd>' + E(t.when) + '</dd></dl></div><iframe title="Email preview" sandbox=""></iframe>';
  dlg.querySelector('iframe').srcdoc = m.html;
  if (!dlg.open) dlg.showModal();
}

/* ---------- Drawers ---------- */
function drawer(heading, body, actions, opts = {}) {
  const d = $('#drawer'); d.dataset.site = opts.site || ''; d.classList.toggle('modal', !!opts.modal);
  d.innerHTML = '<div class="grip"></div><form id="editform"><div class="line"><h2>' + heading + '</h2><button type="button" data-close aria-label="Close">✕</button></div>' + body + (actions ? '<div class="save"><button type="button" class="cancel" data-close>Cancel</button>' + actions + '</div>' : '') + '</form>';
  if (!d.open) d.showModal();
}
// Inside an assistant's panel the plan gate is a neutral statement: no plans, prices or buttons.
const closeDrawer = () => $('#drawer').open && $('#drawer').close();
const sign = () => '\n\nKind regards,\n' + D.user.name + '\n' + org();
const fromLine = () => '<p class="muted mail-from">From ' + E(MAIL().senderName(D.sponsor, D.user.name)) + ' &lt;' + MAIL().ADDRESS + '&gt; · replies go to you</p>';
const toList = (v, chosen) => '<h3 class="sub-h">To</h3>' + v.contacts.map(c => '<label class="send-contact" style="margin-left:0"><input type="checkbox"' + (chosen.includes(c.id) ? ' checked' : '') + '> ' + E(c.name) + ' <small>' + E(c.email) + '</small></label>').join('');
function messageDrawer(kind, qid, sid) {
  const p = P(), fq = Q(p, qid), rec = fq.recipients.find(x => x.siteId === sid), v = V(p, sid), first = contact(p, rec.to[0]).name.split(' ')[0];
  const cdaRem = kind === 'cdaRemind' || (kind === 'remind' && reqStatus(p, sid).label === 'Waiting for CDA');
  const t = {
    cdaRemind: null,
    remind: cdaRem ? ['Remind about the CDA', 'Dear ' + first + ',\n\nThis is a reminder that our ' + fq.title + ' comes with a CDA. Once it is signed and uploaded, and we have confirmed it, ' + (heldParts(fq) || 'the questionnaire') + ' will be open to you.' + sign(), 'Send reminder', 'siteCdaReminder']
      : ['Send reminder', 'Dear ' + first + ',\n\nThis is a reminder that our ' + fq.title + ' is due by ' + dayY(expiry(fq, rec)) + '. You can answer and ask us questions through the link in your invitation.' + sign(), 'Send reminder', 'siteReminder'],
    deactivate: ['Deactivate questionnaire', 'Dear ' + first + ',\n\nWe have closed our ' + fq.title + ' for ' + v.name + '. Thank you for your time and interest.' + sign(), 'Deactivate and send', 'siteDeactivated'],
    resend: ['Resend questionnaire', 'Dear ' + first + ',\n\nWe are sending our ' + fq.title + ' to ' + v.name + ' again. The deadline is ' + dayY(resendDeadline(fq, rec)) + '. You can answer and ask us questions through the link below.' + sign(), 'Resend', 'siteResend'],
  }[kind === 'cdaRemind' ? 'remind' : kind];
  drawer(t[0] + ' · ' + E(v.name), (kind === 'deactivate' ? '<p style="font-size:14px">' + E(v.name) + ' will no longer be able to open the questionnaire or the CDA. You can resend it later.</p>' : kind === 'resend' ? '<p style="font-size:14px">The same questionnaire opens again for this site, with a deadline of ' + dayY(resendDeadline(fq, rec)) + '. The CDA status is kept.</p>' : '') +
    toList(v, rec.to) + '<label class="field">Message<textarea rows="9" id="msg-body">' + E(t[1]) + '</textarea></label>' + emailPreviewLink(t[3], ' data-email-site="' + sid + '" data-email-questionnaire="' + qid + '"') + fromLine(), '<button type="button" class="primary" data-send-message="' + kind + '|' + qid + '|' + sid + '">' + t[2] + '</button>');
}
// A CDA becomes final only when someone marks it (here, or an assistant when the user asks), at any time, with or without a
// document; never automatically from the records. Undo is on the site panel.
function cdaFinalDrawer(sid) {
  const p = P(), v = V(p, sid), {fq, rec} = recipientOf(p, sid), c = rec.cda || {}, held = HOLD_PARTS.some(([k]) => fq.cda.hold[k]);
  const first = contact(p, rec.to[0]).name.split(' ')[0];
  drawer('Mark the CDA final · ' + E(v.name), cdaSteps(fq, rec) + (c.returned?.file ? '<h3 class="sub-h">Signed copy</h3>' + fileChips([c.returned.file]) + '<small class="muted">' + (c.returned.side === 'sponsor' ? 'Uploaded by ' : 'Uploaded by the site · ') + E(c.returned.by) + ' · ' + dayY(c.returned.date) + '</small>' : '<div class="banner info"><span>No signed copy has been uploaded. You can still mark the CDA final, for example when a master CDA covers it or the copy came another way.</span></div>') +
    '<label class="field">Note <small class="muted">(optional, kept in the log)</small><input id="cda-note" placeholder="e.g. Covered by the 2025 master CDA"></label>' +
    (held ? '<label class="toggle outcome-opt"><input type="checkbox" data-outcome-email checked> Email ' + E(v.name) + ' that the questionnaire is now fully open</label><div data-outcome-part>' + toList(v, rec.to) + '<label class="field">Message<textarea rows="7" id="msg-body">' + E('Dear ' + first + ',\n\nThank you for returning the CDA. It is now final, and our ' + fq.title + ' is fully open to you' + (fq.cda.hold.questions ? '. The deadline is ' + dayY(expiry(fq, rec)) : '') + '.' + sign()) + '</textarea></label>' + emailPreviewLink('siteCdaFinal', ' data-email-site="' + sid + '"') + fromLine() + '</div>' : '') +
    '<p class="muted" style="font-size:13px">' + (heldParts(fq) ? 'Marking it final opens ' + E(heldParts(fq)) + ' to the site.' : E(holdText(fq)) + '.') + (fq.cda.hold.questions && daysTo(expiry(fq, rec)) < 14 ? '</p><label class="toggle outcome-opt"><input type="checkbox" data-cda-extend' + (daysTo(expiry(fq, rec)) < 7 ? ' checked' : '') + '> ' + (expiry(fq, rec) < D.today ? 'The deadline passed on ' + day(expiry(fq, rec)) : 'Only ' + plural(Math.max(0, daysTo(expiry(fq, rec))), 'day') + ' left before the deadline') + '. Extend it for ' + E(v.name) + '</label><label class="field extend-date">New deadline for ' + E(v.name) + '<input type="date" id="cda-extend-date" value="' + addDays(D.today, 14) + '" min="' + D.today + '"></label><p class="muted" style="font-size:13px">' : '') + ' It becomes final only when someone marks it: you here, or an assistant when you ask it to. You can undo it from the site panel.</p>', '<button type="button" class="primary" data-confirm-cda-final="' + sid + '" data-label="Mark final">Mark final' + (held ? ' and email' : '') + '</button>');
}
// Selected, Backup or Not selected from Sites or the site panel. The email is off until the user ticks it.
function outcomeDrawer(sid, seg, noticeOnly) {
  const p = P(), v = V(p, sid), x = recipientOf(p, sid), first = contact(p, x.rec.to[0]).name.split(' ')[0];
  const tpl = {Selected: 'siteSelected', Backup: 'siteBackup', 'Not selected': 'siteNotSelected'}[seg];
  const text = {Selected: 'Dear ' + first + ',\n\nWe are pleased to tell you that ' + org() + ' has selected ' + v.name + ' for ' + p.name + '. We will contact you shortly about the next steps.' + sign(),
    Backup: 'Dear ' + first + ',\n\nThank you for your feasibility response. ' + org() + ' would like to keep ' + v.name + ' as a backup site for ' + p.name + '. We will contact you if we need additional sites.' + sign(),
    'Not selected': 'Dear ' + first + ',\n\nThank you for your feasibility response to our ' + x.fq.title + '. After careful review, we will not include ' + v.name + ' in ' + p.name + '. We appreciate the time your team put into it.' + sign()}[seg];
  const label = noticeOnly ? 'Send ' + seg.toLowerCase() + ' notice' : 'Mark as ' + seg;
  drawer(E(label) + ' · ' + E(v.name), (noticeOnly ? '<input type="checkbox" data-outcome-email checked hidden>' : '<p style="font-size:14px">' + E(v.name) + ' moves to ' + segDot(seg) + ' ' + E(seg) + '. ' + (seg !== 'Not selected' ? 'Several sites can be ' + E(seg) + '. Comment below the stage on Assessment to record why.' : 'Its response stays available to you.') + '</p>' +
    '<label class="toggle outcome-opt"><input type="checkbox" data-outcome-email> Email ' + E(v.name) + ' the outcome</label>') +
    '<div data-outcome-part' + (noticeOnly ? '' : ' hidden') + '>' + toList(v, x.rec.to) + '<label class="field">Message<textarea rows="9" id="msg-body">' + E(text) + '</textarea></label>' + emailPreviewLink(tpl, ' data-email-site="' + sid + '"') + fromLine() + '</div>',
    '<button type="button" class="primary" data-confirm-outcome="' + sid + '|' + seg + (noticeOnly ? '|notice' : '') + '" data-label="' + label + '">' + label + '</button>');
}
function planGate(what, rest = '') {
  if (HOST) return drawer('Sending is not included', '<p style="font-size:14px">This workspace’s plan does not include sending email to sites. ' + (rest ? rest + ' ' : '') + 'Projects, scope, site lists, draft questionnaires and ratings stay available, and you can preview any questionnaire as a site. ' + PLAN_OWNER + '</p>', '', {modal: true});
  drawer('Sending needs Premium', '<p style="font-size:14px">' + what + ' from Premium.' + (rest ? ' ' + rest : '') + ' Projects, scope, site lists and draft questionnaires stay free; you can also preview any questionnaire as a site.</p><div class="pkg-grid compact">' + planCard(D.plans[1]) + '</div>', '<button type="button" data-settings-go="Billing">Compare plans in Billing</button>');
}
function exampleGate() {
  drawer('The example project never emails', '<p style="font-size:14px">Everything in the example project can be changed, but it never emails anyone: its sites and contacts are fictional. Create your own project to send questionnaires, reminders and notices.</p>', '<button type="button" class="primary" data-new-project>New project</button>', {modal: true});
}
function handoff(name, kind) {
  const p = P() || {name: 'my workspace', scope: {variables: []}};
  const prompts = {
    sites: 'Suggest sites for “' + p.name + '”. Use TrialAgents Intel site and investigator rankings for the EU/EEA, web search for other regions and non-interventional work, and my own list if I paste or upload one. Check each against the scope’s facilities and qualifications, cite the source for every check and mark gaps Unknown. Add only the sites I approve to Sites on the longlist.',
    scope: 'I will paste the protocol synopsis for “' + p.name + '”. Draft the scope from it: design, population, numbered inclusion and exclusion criteria, the counting period, facilities and equipment, site qualifications, variables if non-interventional, milestones and assessment criteria. Save it for my review.',
    assess: 'Draft ratings for the responses in “' + p.name + '” against the scope’s assessment criteria, each with a one-line comment that cites the answers and indicators. Leave ratings I have already made unchanged; I will review yours.',
    view: 'Create a custom view for “' + p.name + '” and save it to the project.',
    questionnaire: 'Draft a feasibility questionnaire for “' + p.name + '” from the scope: patients per eligibility criterion, a grid for facilities and equipment' + (p.scope.variables?.length ? ', a grid for variable capture' : '') + ', experience, start-up and a budget with the lines this study needs. Save it as a draft for my review; do not send it.',
  };
  // In a panel the request goes straight into the chat; if the host declines, it is offered to copy instead.
  if (HOST) { const text = prompts[kind] || 'Help me with “' + p.name + '” in TrialAgents Feasibility.'; return HOST.ask(text).catch(() => copyDrawer(HOST.assistant, text)); }
  const text = prompts[kind] || 'Open TrialAgents Feasibility for “' + p.name + '”.', listing = LISTINGS[name];
  // A published app opens at once: the request is copied first, to paste into the new chat.
  if (listing) {
    window.open(listing, '_blank', 'noopener');
    if (kind) navigator.clipboard?.writeText(text).then(() => notify('Request copied. Paste it into ' + name + '.'), () => copyDrawer(name, text));
    return;
  }
  copyDrawer(name, text);
}
function copyDrawer(name, text) {
  drawer('Continue in ' + (name || 'an assistant'), '<p style="font-size:14px">Copy this request into ' + (name || whoAssists()) + ' with TrialAgents Feasibility connected. What it drafts or rates comes back here under its name for your review. Nothing is sent to sites without your approval, and only you can mark a CDA final.</p><label class="field">Prepared request<textarea rows="6">' + E(text) + '</textarea></label>', '<button type="button" class="primary" data-copy>Copy</button>', {modal: true});
}
const contactRow = (c = {}) => '<div class="contact-edit"><div class="grid"><label class="field">First name<input data-c="firstName" autocomplete="off" value="' + E(c.firstName || '') + '"></label><label class="field">Last name<input data-c="lastName" autocomplete="off" value="' + E(c.lastName || '') + '"></label></div><div class="grid"><label class="field">Title<input data-c="title" value="' + E(c.title || '') + '" placeholder="e.g. Study coordinator"></label><label class="field">Email<input type="email" data-c="email" value="' + E(c.email || '') + '"></label></div></div>';
// Contacts typed in a drawer; rows left empty are skipped, half-filled ones are refused. Site contacts have first and
// last names.
function readContacts(root) {
  const out = [];
  for (const row of root.querySelectorAll('.contact-edit')) {
    const v = k => row.querySelector('[data-c="' + k + '"]').value.trim(), c = {id: 'c' + Math.random().toString(36).slice(2, 10), firstName: v('firstName'), lastName: v('lastName'), title: v('title'), email: v('email').toLowerCase()};
    if (!c.firstName && !c.lastName && !c.email && !c.title) continue;
    if (!c.firstName || !c.lastName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) { notify('Each contact needs a first name, a last name and a valid email'); return null; }
    out.push(c);
  }
  return out;
}
function addSiteDrawer() {
  drawer('Add site', '<label class="field">Institution *<input class="plan-name" id="as-name" placeholder="Hospital or clinic"></label><div class="grid"><label class="field">Department<input id="as-dept"></label><label class="field">Principal investigator<input id="as-pi"></label></div><div class="grid"><label class="field">City<input id="as-city"></label><label class="field">Country<input id="as-country" maxlength="2" placeholder="Two letters, e.g. FR"></label></div>' +
    '<details open><summary>Contacts</summary><div id="as-contacts">' + contactRow() + '</div><button type="button" data-add-contact-row>＋ Add another contact</button></details><p class="muted" style="font-size:13px">Questionnaires are emailed to the contacts you choose when sending. To add many sites from a list or spreadsheet, give it to ' + E(whoAssists()) + '.</p>', '<button type="button" class="primary" data-create-site>Add to longlist</button>');
}
// The selection: rationale and approver, with optional notices to the sites the user ticks. Nothing is emailed unless
// ticked; notices can also be sent later from the project overview.
function selectionDrawer() {
  const p = P(), s = p.selection || {}, sites = p.sites.filter(v => recipientOf(p, v.id) && ['Selected', 'Backup', 'Not selected'].includes(stageOf(p, v)));
  const rows = sites.map(v => { const st = stageOf(p, v), sent = v.notice?.[st]; return '<tr><td><input type="checkbox" data-notice-send="' + v.id + '" aria-label="Email ' + E(v.name) + '"' + (sent ? ' disabled' : '') + '></td><td><span class="item-name">' + E(v.name) + '</span><small class="row-sub">' + E(v.contacts[0]?.email || '') + '</small></td><td>' + segDot(st) + ' ' + E(st) + ' ' + (sent ? tag('Notice sent ' + day(C.iso(sent.at)), 'good') : emailPreviewLink({Selected: 'siteSelected', Backup: 'siteBackup', 'Not selected': 'siteNotSelected'}[st], ' data-email-site="' + v.id + '"', 'Preview')) + '</td></tr>'; });
  drawer(p.selection ? 'Edit selection' : 'Record selection', '<p class="drawer-lead">The sites’ stages are the selection: ' + plural(p.sites.filter(v => stageOf(p, v) === 'Selected').length, 'site') + ' Selected, ' + p.sites.filter(v => stageOf(p, v) === 'Backup').length + ' Backup. Record why and who approved it.</p><label class="field">Rationale<textarea id="sel-why" rows="4">' + E(s.rationale || '') + '</textarea></label><label class="field">Approver<input id="sel-approver" value="' + E(s.approver || '') + '" placeholder="Name and role"></label>' +
    (rows.length ? '<details open><summary>Notify sites</summary><p style="font-size:14px">Optional. Tick the sites to email; preview each notice first. Nothing is emailed unless you tick it.</p><div class="panel" style="margin:0">' + table(['Email', 'Site', 'Notice'], rows, 'recipient-table') + '</div></details>' : ''), '<button type="button" class="primary" data-confirm-selection>Record selection</button>');
}

// From a questionnaire: choose sites. From a site (only): choose which questionnaire to send it.
function sendDrawer(qid, pre, only) {
  const p = P(), preset = new Set(pre || []);
  if (only) qid = qid || (p.questionnaires.find(x => x.recipients.length) || p.questionnaires[0]).id;
  const fq = qid === 'draft' ? S.draft : Q(p, qid);
  const free = p.sites.filter(v => !recipientOf(p, v.id) && (!only || v.id === only)).sort((a, b) => a.rank - b.rank), taken = only ? [] : p.sites.filter(v => recipientOf(p, v.id));
  const pick = only ? '<fieldset class="req-pick"><legend>Questionnaire to send</legend>' + p.questionnaires.map(x => '<label class="req-choice"><input type="radio" name="send-q" data-send-pick="' + x.id + '"' + (x.id === qid ? ' checked' : '') + '><span><span class="item-name">' + E(x.title) + '</span><small class="row-sub">' + plural(allQs(x).length, 'question') + ' · ' + holdText(x) + ' · ' + (x.recipients.length ? 'sent to ' + plural(x.recipients.length, 'site') : 'not sent yet') + '</small></span></label>').join('') + '</fieldset>' : '';
  const vrow = v => '<div class="send-site"><label class="toggle send-name"><input type="checkbox" data-send-v="' + v.id + '"' + (preset.has(v.id) ? ' checked' : '') + '> <span class="item-name">' + E(v.name) + '</span> <small class="muted">' + E(v.loc) + ' · ' + E(stageOf(p, v)) + '</small></label>' + (v.contacts.length ? v.contacts.map((c, i) => '<label class="send-contact"><input type="checkbox" data-send-c="' + c.id + '" data-of="' + v.id + '"' + (i === 0 ? ' checked' : '') + '> ' + E(c.name) + ' <small>' + E(c.email) + '</small></label>').join('') : '<small class="send-contact muted">Add a contact first</small>') + '</div>';
  drawer(only ? 'Send a questionnaire to ' + E(V(p, only).name) : 'Send ' + E(fq.title), pick + '<div class="privacy">' + icon(I.lock) + '<span>Each site receives one questionnaire in a project. Sites see the overview, instructions and questions, never other sites, assessment criteria, ratings or internal notes.' + (fq.cda ? ' <strong>' + E(holdText(fq)) + '</strong>: it stays locked for each site until you mark its CDA final.' : '') + '</span></div><label class="field">Deadline<input type="date" data-send-deadline min="' + D.today + '" value="' + E(fq.deadline && fq.deadline >= D.today ? fq.deadline : defaultDeadline()) + '"><small class="muted">' + (fq.recipients?.length ? 'Sites already sent this questionnaire keep ' + dayY(fq.deadline) + '; a later date applies to the sites you add now.' : 'Sites without an answer are reminded 1 week and 1 day before.') + '</small></label><h3 class="sub-h">' + (only ? 'Contacts' : 'Sites without a questionnaire') + '</h3>' + (free.map(vrow).join('') || '<p class="muted">Every site in this project already has a questionnaire.</p>') +
    (taken.length ? '<details><summary>Already have a questionnaire · ' + taken.length + '</summary>' + taken.map(v => '<p style="margin:6px 0;font-size:14px">' + E(v.name) + ' · ' + E(reqStatus(p, v.id).fq.title) + '</p>').join('') + '</details>' : '') +
    (fq.cda && free.some(v => v.cdaCarried) ? '<label class="toggle outcome-opt"><input type="checkbox" data-send-carry checked> Start the CDA as final for ' + plural(free.filter(v => v.cdaCarried).length, 'site') + ' with a final CDA from ' + E([...new Set(free.filter(v => v.cdaCarried).map(v => v.cdaCarried.project))].join(', ')) + '</label><small class="muted" style="display:block;margin:-4px 0 10px">Their questionnaire opens in full at once. You can undo it per site on Sites.</small>' : '') + '<p class="muted" style="font-size:14px" data-send-summary></p><label class="field">Message<textarea rows="5" id="send-msg">We would welcome your answers to our ' + E(fq.title) + ' for ' + E(p.name) + '.' + (fq.cda ? ' It comes with a CDA: please download it, have it signed and upload the signed copy.' : '') + '\n\nKind regards,\n' + E(D.user.name) + '</textarea></label>' + emailPreviewLink('siteInvite', ' data-email-questionnaire="' + E(qid) + '"' + (only ? ' data-email-site="' + only + '"' : '')) + fromLine() + autoDisclosure(), '<button type="button" class="primary" data-confirm-send="' + E(qid) + '">Send</button>');
  updateSend();
}
function updateSend() {
  $$('[data-send-v]').forEach(b => $$('[data-of="' + b.dataset.sendV + '"]').forEach(c => { c.disabled = !b.checked; }));
  const vs = $$('[data-send-v]:checked').filter(b => $('[data-of="' + b.dataset.sendV + '"]:checked')), cs = $$('[data-send-c]:checked:not(:disabled)');
  const s = $('[data-send-summary]'); if (s) s.textContent = plural(vs.length, 'site') + ', ' + plural(cs.length, 'contact') + '. Each contact gets an invitation email with a personal link.';
  const btn = $('[data-confirm-send]'); if (btn) { btn.textContent = 'Send to ' + plural(vs.length, 'site'); btn.disabled = !vs.length; }
}
const LEVELS = {fac: ['Required', 'Preferred'], qual: ['Required', 'Preferred'], elig: ['Inclusion', 'Exclusion']};
const rowInput = (kind, text, level) => '<div class="row-input k-' + kind + '"><input value="' + E(text) + '" aria-label="Text">' + (LEVELS[kind] ? '<select aria-label="Level">' + LEVELS[kind].map(l => '<option' + (l === level ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>' : kind === 'mile' ? '<input type="date" value="' + E(level || '') + '" aria-label="Date">' : kind === 'var' ? '<input value="' + E(level || '') + '" aria-label="Definition" placeholder="Definition (optional)">' : '') + '<button type="button" data-row-remove aria-label="Remove">✕</button></div>';
function scopeDrawer() {
  const p = P(), b = p.scope, d = b.design || {}, per = b.period || {kind: 'year'};
  const sel = (id, vals, v) => '<select id="' + id + '">' + vals.map(x => '<option' + (x === v ? ' selected' : '') + '>' + x + '</option>').join('') + '</select>';
  const rows = (k, label, items, map, add) => '<details open><summary>' + label + '</summary><div data-rows="' + k + '">' + items.map(map).join('') + '</div><button type="button" data-row-add="' + k + '">＋ ' + add + '</button></details>';
  drawer(b.summary ? 'Edit scope' : 'Write scope', '<label class="field">Project name *<input id="s-name" value="' + E(p.name) + '" class="plan-name"></label><label class="field">Description<textarea id="s-desc">' + E(p.description) + '</textarea></label><label class="field">Owner and contact for sites' + ownerSelect('id="s-owner"', p.ownerId) + '</label>' +
    '<details open><summary>Study</summary><label class="field">Summary<textarea id="s-summary" rows="4">' + E(b.summary) + '</textarea></label><div class="grid3f"><label class="field">Design' + sel('s-type', ['Interventional', 'Non-interventional'], d.type) + '</label><label class="field">Data collection' + sel('s-coll', ['Prospective', 'Retrospective', 'Prospective and retrospective'], d.collection) + '</label><label class="field">Phase<input id="s-phase" value="' + E(d.phase || '') + '" placeholder="e.g. Phase 2"></label></div>' +
    '<div class="grid"><label class="field">Indication<input id="s-ind" value="' + E(d.indication || '') + '"></label><label class="field">Countries<input id="s-countries" value="' + E(d.countries || '') + '" placeholder="e.g. DE, ES, FR"></label></div><label class="field">Population<input id="s-pop" value="' + E(d.population || '') + '"></label><div class="grid"><label class="field">Target patients<input type="number" id="s-target" value="' + E(d.target ?? '') + '"></label><label class="field">Planned sites<input type="number" id="s-sites" value="' + E(d.sites ?? '') + '"></label></div>' +
    '<div class="grid3f"><label class="field">Counting period<select id="s-period"><option value="year"' + (per.kind === 'year' ? ' selected' : '') + '>Per year</option><option value="month"' + (per.kind === 'month' ? ' selected' : '') + '>Per month</option><option value="lookback"' + (per.kind === 'lookback' ? ' selected' : '') + '>Look-back window</option></select></label><label class="field">From<input type="date" id="s-from" value="' + E(per.from || '') + '"></label><label class="field">To<input type="date" id="s-to" value="' + E(per.to || '') + '"></label></div><small class="muted">The period every eligibility count refers to. Sites cannot change it, but they can comment on it.</small></details>' +
    rows('elig', 'Eligibility criteria', b.eligibility, c => rowInput('elig', c.text, c.kind), 'Add criterion') +
    rows('mile', 'Timeline', b.milestones, m => rowInput('mile', m.text, m.date), 'Add milestone') +
    rows('fac', 'Facilities and equipment', b.facilities, q => rowInput('fac', q.text, q.level), 'Add facility or equipment') +
    rows('qual', 'Site qualifications', b.qualifications, q => rowInput('qual', q.text, q.level), 'Add qualification') +
    rows('var', 'Variables to capture', b.variables, x => rowInput('var', x.text, x.def), 'Add variable') +
    '<details open><summary>' + icon(I.lock) + ' Internal only</summary><label class="field">Assumptions<textarea id="s-assume">' + E(b.assumptions) + '</textarea></label><div class="field">Assessment criteria<div data-rows="crit" class="rows-under-label">' + b.criteria.map(c => rowInput('crit', c.text)).join('') + '</div></div><button type="button" data-row-add="crit">＋ Add criterion</button><p class="muted" style="font-size:13px">Add internal notes on the Scope page; each is saved with your name and the date.</p></details>',
    '<button type="button" class="primary" data-save-scope>Save</button>');
}
function newQuestionnaireDrawer() {
  const p = P();
  drawer('New questionnaire', '<p style="font-size:14px">A questionnaire has an overview filled in from the scope, an optional CDA, optional instructions and sections of questions. Each site receives one questionnaire in a project.</p><div class="newchoices"><button type="button" data-start="new">' + icon(I.scope) + '<span>Start a new questionnaire<small class="row-sub">Begins with patients per criterion and a facilities grid from the scope</small></span></button>' + p.questionnaires.map(r => '<button type="button" data-start="dup:' + r.id + '">' + icon(I.copy) + '<span>Duplicate ' + E(r.title) + '<small class="row-sub">' + plural(r.sections.length, 'section') + ', ' + plural(allQs(r).length, 'question') + ', for another group of sites</small></span></button>').join('') + '<button type="button" data-start="assistant">' + icon(I.spark) + '<span>Assistant draft<small class="row-sub">' + E(whoAssists()) + ' builds the sections and questions from the scope for your review</small></span></button></div>', '');
}
function newProjectDrawer() {
  drawer('New project', '<p style="font-size:14px">One project for each feasibility: a pre-screen or a full feasibility for one study. A full feasibility after a pre-screen is a new project.</p><label class="field">Project name *<input class="plan-name" placeholder="e.g. Full feasibility · EX-310 Phase 3" id="np-name"></label><label class="field">Description<textarea id="np-desc"></textarea></label><label class="field">Owner' + ownerSelect('id="np-owner"', D.user.id) + '</label>' +
    '<h3 class="sub-h">Sites</h3><div class="radio-cards"><label><input type="radio" name="np-sites" value="" checked><span><strong>Start without sites</strong>Add them yourself or ask an assistant to find them.</span></label><label><input type="radio" name="np-sites" value="copy"><span><strong>Copy sites from another project</strong><select id="np-from">' + D.projects.filter(x => x.sites.length).map(x => '<option value="' + x.id + '">' + E(x.name) + '</option>').join('') + '</select>Sites and contacts come along, and each final CDA: when you send a questionnaire with a CDA, you choose whether those sites start with it final. Responses, ratings and notes stay in the other project.</span></label></div>' +
    '<p class="muted" style="font-size:13px">The scope starts empty. Paste your synopsis to ' + E(whoAssists()) + ' to have it drafted.</p>', '<button type="button" class="primary" data-create-project>Create project</button>');
}
// Resending after a decline or deactivation: the questionnaire's deadline, or two weeks from today if it has passed.
const resendDeadline = (fq, rec) => { const d = expiry(fq, rec); return d >= addDays(D.today, 7) ? d : addDays(D.today, 14); };
// Extend the deadline for the whole questionnaire (also reopens a closed one) or for one site.
function deadlineDrawer(qid, sid) {
  const p = P(), fq = Q(p, qid), rec = sid && fq.recipients.find(r => r.siteId === sid), v = sid && V(p, sid), cur = rec ? expiry(fq, rec) : fq.deadline;
  const own = sid ? [] : outstanding(p, fq).filter(r => r.deadline && r.deadline > fq.deadline && !fq.closed);
  const to = sid ? [rec] : outstanding(p, fq).filter(r => !own.includes(r)), names = to.map(r => V(p, r.siteId).name), def = addDays(cur > D.today ? cur : D.today, 7);
  const msg = 'Dear colleague,\n\nWe have ' + (fq.closed && !sid ? 'reopened' : 'extended the deadline of') + ' our ' + fq.title + (fq.closed && !sid ? ' with a new deadline of ' : ' to ') + dayY(def) + '. You can continue through the link in your invitation, and ask us questions there.' + sign();
  drawer((fq.closed && !sid ? 'Reopen ' : 'Extend the deadline · ') + E(sid ? v.name : fq.title), '<p style="font-size:14px">' + (sid ? 'Only ' + E(v.name) + ' gets the new deadline; other sites keep ' + dayY(fq.deadline) + '.' : fq.closed ? 'The questionnaire opens again for the sites that have not answered. Submitted answers are kept.' : 'The new deadline applies to every site that has not answered.') + ' Current deadline: ' + dayY(cur) + '.' + (own.length ? ' ' + E(own.map(r => V(p, r.siteId).name + ' (' + day(r.deadline) + ')').join(', ')) + (own.length > 1 ? ' have' : ' has') + ' a later deadline of their own and ' + (own.length > 1 ? 'are' : 'is') + ' not emailed; a later new deadline replaces it.' : '') + '</p>' +
    '<label class="field">New deadline<input type="date" data-new-deadline min="' + addDays(D.today, 1) + '" value="' + def + '"></label><small class="muted" style="display:block;margin:-6px 0 12px">Automatic reminders move with it: 1 week and 1 day before.</small>' +
    (to.length ? '<label class="toggle outcome-opt"><input type="checkbox" data-outcome-email checked> Email ' + (sid ? E(v.name) : plural(to.length, 'site') + ' without an answer') + ' the new deadline</label><div data-outcome-part>' + (sid ? '' : '<p class="muted" style="font-size:13px;margin:0 0 16px">' + E(names.join(', ')) + '</p>') + '<label class="field">Message<textarea rows="7" id="msg-body">' + E(msg) + '</textarea></label>' + emailPreviewLink('siteExtended', ' data-email-questionnaire="' + qid + '"' + (sid ? ' data-email-site="' + sid + '"' : '')) + fromLine() + '</div>' : '<p class="muted" style="font-size:14px">Every site has answered, declined or been deactivated, so nobody is emailed.</p>'),
    '<button type="button" class="primary" data-confirm-extend="' + qid + (sid ? '|' + sid : '') + '" data-label="' + (fq.closed && !sid ? 'Reopen' : 'Extend') + '">' + (fq.closed && !sid ? 'Reopen' : 'Extend') + (to.length ? ' and email' : '') + '</button>');
}
// Close: sites without an answer can no longer open or submit it; submitted answers stay.
function closeFqDrawer(qid) {
  const p = P(), fq = Q(p, qid), to = outstanding(p, fq), later = to.filter(r => r.deadline && r.deadline >= D.today);
  const msg = 'Dear colleague,\n\nOur ' + fq.title + ' is now closed. Thank you for your interest; we will be in touch if we need more sites.' + sign();
  drawer('Close ' + E(fq.title), '<p style="font-size:14px">' + submitted(p, fq.id).length + ' of ' + plural(fq.recipients.length, 'site') + ' answered. ' + (to.length ? 'Once closed, ' + E(to.map(r => V(p, r.siteId).name).join(', ')) + ' can no longer open or submit it; drafts are not shared with you.' : 'Everyone has answered, declined or been deactivated.') + ' You can reopen it later with a new deadline.</p>' +
    (later.length ? '<div class="banner warn"><span>' + E(later.map(r => V(p, r.siteId).name).join(', ')) + (later.length > 1 ? ' have' : ' has') + ' a later deadline of their own (' + later.map(r => day(r.deadline)).join(', ') + '), which closing also ends.</span></div>' : '') +
    (to.length ? '<label class="toggle outcome-opt"><input type="checkbox" data-outcome-email checked> Email ' + plural(to.length, 'site') + ' without an answer that it has closed</label><div data-outcome-part><label class="field">Message<textarea rows="6" id="msg-body">' + E(msg) + '</textarea></label>' + emailPreviewLink('siteClosed', ' data-email-questionnaire="' + qid + '"') + fromLine() + '</div>' : ''),
    '<button type="button" class="primary" data-confirm-close-fq="' + qid + '" data-label="Close questionnaire">Close questionnaire' + (to.length ? ' and email' : '') + '</button>');
}

/* ---------- Render and events ---------- */
function render() {
  document.body.classList.toggle('supplier', S.surface === 'supplier');
  renderHeader();
  if (S.surface === 'supplier') { $('#rail').innerHTML = ''; $('#app').innerHTML = renderSupplier(); return; }
  renderRail();
  const p = P();
  if (!p && !['projects', 'settings'].includes(S.view)) S.view = 'projects';
  const keep = Object.fromEntries($$('[data-keep-scroll]').map(x => [x.dataset.keepScroll, x.scrollLeft]));
  $('#app').innerHTML = {projects: renderProjects, overview: () => renderOverview(p), scope: () => renderScope(p), sites: () => renderSites(p), questionnaires: () => renderQuestionnaires(p), responses: () => S.respId && respOf(p, S.respId) ? renderResponse(p, S.respId) : renderSites(p), assessment: () => renderAssessment(p), settings: renderSettings}[S.view]();
  // Tables wider than their panel scroll sideways instead of being cut off.
  $$('#app table').forEach(t => { if (!t.closest('.scroll')) { const w = document.createElement('div'); w.className = 'scroll'; t.before(w); w.append(t); } });
  $$('[data-keep-scroll]').forEach(x => { if (keep[x.dataset.keepScroll]) x.scrollLeft = keep[x.dataset.keepScroll]; });
  if (S.view === 'assessment' && S.atab === 'Custom views' && S.viewId) mountView();
}
function go(patch) { Object.assign(S, patch); render(); $('#app').scrollTop = 0; }
const draftQ = k => { const [si, qi] = k.split(':').map(Number); return [S.draft.sections[si], qi]; };
const draftCol = k => { const [si, qi, ci] = k.split(':').map(Number); return [S.draft.sections[si].questions[qi], ci]; };
const newId = pre => pre + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 4);
const later = fn => requestAnimationFrame(() => requestAnimationFrame(fn));

// Runs one server call at a time with its button disabled; nothing is optimistic: the page shows the reloaded records.
// On failure the error is shown and the page is left as it was (re-rendered from the last records when `reset`, so a
// changed select shows its saved value).
async function act(btn, fn, done, reset) {
  // A second click while an action runs is ignored; a file the user picks meanwhile (no button) waits its turn
  // rather than being dropped.
  if (S.busy && btn) return FAIL;
  for (const end = Date.now() + 60000; S.busy && Date.now() < end;) await new Promise(r => setTimeout(r, 50));
  if (S.busy) return FAIL;
  S.busy = true; if (btn) btn.disabled = true;
  try { const out = await fn(); if (done) notify(typeof done === 'function' ? done(out) : done); return out; }
  catch (e) { notify(e.message); if (reset) render(); return FAIL; }
  finally { S.busy = false; if (btn?.isConnected) btn.disabled = false; }
}
const reload = async () => { await C.reload(S.projectId); };
// Writes to the open project, then rereads it.
const W = async (op, input, revision) => { const out = await C.write(op, {project: S.projectId, ...input}, revision); await reload(); return out; };
const siteBody = (v, patch) => ({id: v.id, ...v.raw, ...patch});
const cleanQ = q => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== null && v !== undefined && v !== ''));
const files = list => list.map(f => f.url ? {name: f.name, url: f.url, ...(f.cda !== undefined ? {cda: f.cda} : {})} : {id: f.id, ...(f.cda !== undefined ? {cda: f.cda} : {})});
// Saves the questionnaire being built (a new draft or an edited one) and keeps its ID and revision, so a retry or a send
// right after updates the same draft.
async function saveDraftQuestionnaire() {
  const d = S.draft, existing = d.id !== 'draft' && Q(P(), d.id);
  const body = {...(existing ? {id: d.id} : {}), title: d.title.trim() || 'Feasibility questionnaire', deadline: d.deadline || undefined, instructions: d.instructions || '',
    attachments: files(d.attachments), cda: d.cda ? {hold: d.cda.hold, files: files(d.cda.files)} : null,
    sections: d.sections.map(s => ({id: s.id, name: s.name.trim() || 'Section', questions: s.questions.filter(q => String(q.text || '').trim()).map(cleanQ)}))};
  const res = await W('questionnaire.save', {questionnaire: body}, existing ? existing.revision : undefined);
  const fresh = Q(P(), res.id);
  Object.assign(d, {id: res.id, revision: fresh.revision, attachments: fresh.attachments, cda: fresh.cda, deadline: fresh.deadline});
  S.draftStart = JSON.stringify(d);
  return res;
}
async function downloadAll() { for (const id of [...new Set($$('#app [data-file]').map(a => a.dataset.file).filter(x => x && x !== 'all'))]) await C.download(id); }

document.addEventListener('click', e => {
  const t = e.target.closest('button,a'); if (!t) return;
  if (t.tagName === 'A' && (t.getAttribute('href') === '#' || !t.getAttribute('href'))) e.preventDefault();
  (S.surface === 'supplier' && !S.preview ? siteClick(t, t.dataset) : onClick(t, t.dataset)).catch(err => notify(err.message));
});
// Asks in the page itself (an assistant's panel may not allow the browser's confirm). Resolves true for the second button.
function askFirst(text, ok = 'Continue') {
  let dlg = $('#confirm-dialog');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'confirm-dialog'; dlg.className = 'confirm-dialog'; document.body.append(dlg); }
  dlg.innerHTML = '<p>' + E(text) + '</p><div class="save"><button type="button" class="cancel" value="no">Cancel</button><button type="button" class="primary" value="yes">' + E(ok) + '</button></div>';
  return new Promise(done => {
    const end = yes => { dlg.onclick = dlg.oncancel = null; if (dlg.open) dlg.close(); done(yes); };
    dlg.onclick = e => { const b = e.target.closest('button'); if (b) end(b.value === 'yes'); else if (e.target === dlg) end(false); };
    dlg.oncancel = () => end(false);
    dlg.showModal();
  });
}
// True when the questionnaire being built has changes that are not saved and the user chose to stay.
const keepDraft = async () => S.building && S.draft && JSON.stringify(S.draft) !== S.draftStart && !await askFirst('Leave without saving this questionnaire? Your changes will be lost.', 'Leave without saving');
const mailOn = () => !!$('[data-outcome-email]')?.checked;
async function onClick(t, d) {
  const p = P();
  // Inside an assistant, Billing and Team (plans, members and invitations) open the website's page in a new tab: no panel
  // page, notice or extra button in between.
  if (HOST && ['Billing', 'Team'].includes(d.settingsSection || d.settingsGo)) { closeDrawer(); return HOST.openLink(webUrl('settings/' + (d.settingsSection || d.settingsGo))); }
  if (HOST && (d.plan || d.billingPortal != null)) return HOST.openLink(webUrl('settings/Billing'));
  if ((d.nav || d.openProject || d.cancelBuild != null || d.settingsGo || d.settingsSection) && await keepDraft()) return;
  // Drafts are saved before the plan gate shows.
  if (d.send === 'draft' && (p.example || !canSend())) return act(t, async () => { await saveDraftQuestionnaire(); p.example ? exampleGate() : planGate('Questionnaires are sent', 'Your draft is saved.'); });
  // Anything that emails a site needs Premium, and never goes out from the example project.
  const gate = {sendSite: 'Questionnaires are sent', send: 'Questionnaires are sent', message: 'Reminders, resends and deactivation notices are emailed to sites, so they are sent', followup: 'Follow-ups are sent', answer: 'Answers to site questions are sent', confirmSend: 'Questionnaires are sent', sendMessage: 'Reminders, resends and deactivation notices are emailed to sites, so they are sent', sendNotice: 'Selection notices are sent'};
  const gated = Object.keys(gate).find(k => d[k] != null);
  if (gated && p?.archived) return notify('This project is archived. Restore it to change it.');
  if (gated && p?.example) return exampleGate();
  if (gated && !canSend()) return planGate(gate[gated]);
  if (d.rowComment) { const box = $('#rc-' + d.rowComment), open = box.hidden; box.hidden = !open; t.classList.toggle('on', open || !!box.querySelector('textarea').value); if (open) box.querySelector('textarea').focus(); return; }
  if (d.emailPreview) return emailPreview(d.emailPreview, d.emailSite, d.emailQuestionnaire);
  if (d.showArchived != null) return go({archivedList: d.showArchived === '1', view: 'projects'});
  if (d.archiveProject) {
    const a = D.projects.find(x => x.id === d.archiveProject), n = openQuestionnaires(a).length, them = n === 1 ? 'it' : 'them', fqs = plural(n, 'open questionnaire');
    const text = n ? 'Archive “' + a.name + '”? It has ' + fqs + '. Archiving closes ' + them + ': sites can no longer open or answer ' + them + ', and no reminders are sent. Sites are not emailed. You can restore the project later; closed questionnaires stay closed until you reopen them.'
      : 'Archive “' + a.name + '”? It moves to Archived projects and becomes read-only. You can restore it any time.';
    if (!await askFirst(text, n ? 'Close ' + fqs + ' and archive' : 'Archive project')) return;
    return act(t, async () => {
      await C.write('project.archive', {project: a.id, closeOpen: n > 0});
      D = await C.load(D.workspace); closeDrawer();
      go({projectId: firstActive(), view: 'projects', archivedList: false, qId: null, respId: null, viewId: null});
    }, n ? 'Project archived; ' + fqs + ' closed' : 'Project archived');
  }
  if (d.restoreProject) return act(t, async () => {
    await C.write('project.restore', {project: d.restoreProject});
    D = await C.load(D.workspace); closeDrawer();
    go({projectId: d.restoreProject, view: 'overview', archivedList: false, qId: null, respId: null, viewId: null});
  }, 'Project restored');
  if (d.deleteExample) {
    if (!await askFirst('Delete the example project? This cannot be undone.', 'Delete example project')) return;
    return act(t, async () => {
      await C.write('project.remove', {project: d.deleteExample});
      D = await C.load(D.workspace); closeDrawer();
      go({projectId: firstActive(), view: firstActive() ? 'overview' : 'projects', qId: null, respId: null, viewId: null});
    }, 'Example project deleted');
  }
  if (d.budgetAdd) { $('[data-budget-lines="' + d.budgetAdd + '"]').insertAdjacentHTML('beforeend', addedLine()); $('[data-budget-lines="' + d.budgetAdd + '"] .col-edit:last-child input').focus(); return; }
  if (d.rowRemoveLine != null) { t.closest('.col-edit').remove(); return; }
  if (d.file === 'all') return downloadAll();
  if (d.file) return C.download(d.file);
  if (d.file === '') return notify('Save the questionnaire first; new files download once saved.');
  if (d.nav) { closeDrawer(); return go({view: d.nav, qId: null, building: null, draft: null, respId: null, viewId: null, atHighlight: null}); }
  if (d.openProject) return go({projectId: d.openProject, view: 'overview', qId: null, building: null, draft: null, respId: null, viewId: null, atQ: null, sf: {q: '', segment: '', cda: '', fq: '', response: '', assessment: ''}});
  if (d.newProject != null) return newProjectDrawer();
  if (d.createProject != null) {
    const name = $('#np-name').value.trim(); if (!name) return notify('Name the project');
    const copy = $('[name=np-sites]:checked')?.value === 'copy', from = copy ? $('#np-from').value : null;
    return act(t, async () => {
      const out = await C.write('project.create', {name, description: $('#np-desc').value, owner: $('#np-owner').value || undefined, ...(from ? {copySitesFrom: from} : {})});
      await C.reload(out.id); closeDrawer(); go({projectId: out.id, view: 'scope', archivedList: false});
      return out;
    }, out => 'Project created' + (out.sites ? ' with ' + plural(out.sites, 'site') + (out.carried ? ', ' + out.carried + ' with a final CDA' : '') : ''));
  }
  if (d.editScope != null) return scopeDrawer();
  if (d.rowAdd) { $('[data-rows="' + d.rowAdd + '"]').insertAdjacentHTML('beforeend', rowInput(d.rowAdd, '', LEVELS[d.rowAdd]?.[0])); $('[data-rows="' + d.rowAdd + '"] .row-input:last-child input').focus(); return; }
  if (d.rowRemove != null) { t.closest('.row-input').remove(); return; }
  if (d.saveScope != null) {
    const rows = k => $$('[data-rows="' + k + '"] .row-input').map(r => { const inputs = r.querySelectorAll('input'); return {text: inputs[0].value.trim(), level: r.querySelector('select')?.value, second: inputs[1]?.value.trim()}; }).filter(x => x.text);
    const b = p.scope, used = new Set([...b.eligibility, ...b.facilities, ...b.qualifications, ...b.variables, ...b.criteria].map(o => o.id));
    const next = pre => { let n = 1; while (used.has(pre + n)) n++; used.add(pre + n); return pre + n; };
    const keep = (arr, x, pre) => arr.find(o => o.text === x.text)?.id || next(pre), val = id => $('#' + id).value, n = id => val(id) === '' ? null : Math.round(+val(id));
    const kind = val('s-period');
    const scope = {summary: val('s-summary'), assumptions: val('s-assume'), ...(b.contact !== undefined ? {contact: b.contact} : {}),
      design: {type: val('s-type'), collection: val('s-coll'), phase: val('s-phase'), indication: val('s-ind'), countries: val('s-countries'), population: val('s-pop'), target: n('s-target'), sites: n('s-sites')},
      period: kind === 'lookback' ? {kind, from: val('s-from'), to: val('s-to')} : {kind},
      milestones: rows('mile').map(x => ({text: x.text, ...(x.second ? {date: x.second} : {})})).sort((x, y) => (x.date || '').localeCompare(y.date || '')),
      eligibility: rows('elig').map(x => ({id: b.eligibility.find(o => o.text === x.text && o.kind === x.level)?.id || next(x.level === 'Exclusion' ? 'e' : 'i'), kind: x.level, text: x.text})),
      facilities: rows('fac').map(x => ({id: keep(b.facilities, x, 'f'), text: x.text, level: x.level})), qualifications: rows('qual').map(x => ({id: keep(b.qualifications, x, 'q'), text: x.text, level: x.level})),
      variables: rows('var').map(x => ({id: keep(b.variables, x, 'v'), text: x.text, ...(x.second ? {def: x.second} : {})})), criteria: rows('crit').map(x => ({id: keep(b.criteria, x, 'c'), text: x.text}))};
    return act(t, async () => { await W('project.save', {name: val('s-name').trim() || p.name, description: val('s-desc'), status: p.status, owner: val('s-owner') || p.ownerId, scope}, p.revision); closeDrawer(); render(); }, 'Scope saved');
  }
  if (d.addNote != null) { const text = $('#new-note').value.trim(); if (!text) return notify('Write a note first'); return act(t, async () => { await W('project.note', {text}); render(); }, 'Note added'); }
  if (d.handoff) return handoff(d.handoff, d.kind);
  if (d.handoffKind) return handoff('', d.handoffKind);
  if (d.copy != null) { navigator.clipboard?.writeText($('#editform textarea')?.value || '').then(() => notify('Copied'), () => notify('Copy is not available here — select the text instead')); return; }
  if (d.done) { closeDrawer(); notify(d.done); return; }
  if (d.close != null) return closeDrawer();
  if (d.site) return siteDrawer(d.site);
  if (d.sfReset != null) { S.sf = {q: '', segment: '', cda: '', fq: '', response: '', assessment: ''}; return render(); }
  if (d.afReset != null) { S.af = {segment: '', show: '', verdict: ''}; return render(); }
  if (d.settingsSection) return go({view: 'settings', settingsTab: d.settingsSection, logs: S.logs, account: d.settingsSection === 'Personal' ? null : S.account});
  if (d.disconnect) return disconnect(t, d.disconnect);
  if (d.settingsGo) { closeDrawer(); return go({view: 'settings', settingsTab: d.settingsGo}); }
  if (d.openApp != null && HOST) return HOST.openLink(appUrl());
  if (d.openLink) return HOST ? HOST.openLink(d.openLink) : window.open(d.openLink, '_blank', 'noopener');
  if (d.supportAgain != null) { S.supportSent = false; return render(); }
  if (d.plan) { if (D.role !== 'owner') return notify('Only the workspace owner changes the plan'); return act(t, async () => { const {url} = await C.query('billing.checkout', {plan: 'premium'}); HOST ? HOST.openLink(url) : location.assign(url); }); }
  if (d.billingPortal != null) return act(t, async () => { const {url} = await C.query('billing.portal'); HOST ? HOST.openLink(url) : location.assign(url); });
  if (d.logPage) { S.logPage = +d.logPage; S.logs = null; render(); return later(() => $('.audit-panel')?.scrollIntoView({block: 'start'})); }
  if (d.logReset != null) { S.logF = {q: '', project: '', member: '', source: '', action: '', from: '', to: ''}; S.logPage = 1; S.logs = null; return render(); }
  if (d.revoke) return act(t, async () => { await C.write('team.revoke', {id: d.revoke}); await C.team(); render(); }, 'Invitation revoked');
  if (d.returnApp != null) { const back = S.returnTo || {view: 'questionnaires'}; S.surface = 'sponsor'; S.preview = false; S.returnTo = null; return go(back); }
  if (d.supTab) { S.sup.tab = d.supTab; render(); $('#app').scrollTop = 0; return; }
  if (d.qComment) return toggleComment(t, d.qComment);
  if (d.sendSite) { closeDrawer(); if (recipientOf(p, d.sendSite)) return notify(V(p, d.sendSite).name + ' already has a questionnaire in this project'); if (!p.questionnaires.length) return newQuestionnaireDrawer(); return sendDrawer(null, [d.sendSite], d.sendSite); }
  if (d.send === 'draft') return act(t, async () => { const {id} = await saveDraftQuestionnaire(); go({building: null, draft: null, qId: id}); sendDrawer(id); });
  if (d.send) return sendDrawer(d.send);
  if (d.confirmSend != null) {
    const vs = $$('[data-send-v]:checked').map(b => b.dataset.sendV).filter(id => $('[data-of="' + id + '"]:checked')), deadline = $('[data-send-deadline]').value, message = $('#send-msg').value;
    if (!deadline || deadline < D.today) return notify('Choose a deadline from today');
    const sites = vs.map(id => ({site: id, contacts: $$('[data-of="' + id + '"]:checked').map(c => c.dataset.sendC)}));
    const carryCda = $('[data-send-carry]') ? $('[data-send-carry]').checked : true;
    return act(t, async () => {
      const out = await W('questionnaire.send', {questionnaire: d.confirmSend, sites, message, deadline, carryCda});
      closeDrawer(); go({view: 'questionnaires', building: null, draft: null, qId: null});
      return out;
    }, out => 'Sent to ' + plural(out.sent, 'site') + ', deadline ' + dayY(out.deadline) + (out.carriedFinal ? '; ' + plural(out.carriedFinal, 'site') + ' start with a final CDA' : ''));
  }
  if (d.message) { const [k, qid, sid] = d.message.split('|'); return messageDrawer(k, qid, sid); }
  if (d.sendMessage) {
    const [k, , sid] = d.sendMessage.split('|'), op = {remind: 'recipient.remind', cdaRemind: 'recipient.remind', deactivate: 'recipient.deactivate', resend: 'recipient.resend'}[k];
    return act(t, async () => { await W(op, {site: sid, message: $('#msg-body').value}); closeDrawer(); render(); }, {remind: 'Reminder sent', cdaRemind: 'CDA reminder sent', deactivate: 'Questionnaire deactivated and the site told', resend: 'Questionnaire resent'}[k] + ' to ' + V(p, sid).name);
  }
  // CDA: final only when someone marks it; undo puts it back to what the records show.
  if (d.cdaFinal) return cdaFinalDrawer(d.cdaFinal);
  if (d.confirmCdaFinal) {
    const sid = d.confirmCdaFinal, v = V(p, sid), mail = mailOn(), ext = $('[data-cda-extend]')?.checked && $('#cda-extend-date').value;
    if (mail && p.example) return exampleGate();
    if (mail && !canSend()) return planGate('The CDA-final email is sent', 'Untick it to mark the CDA final without emailing.');
    return act(t, async () => { await W('cda.final', {site: sid, note: $('#cda-note').value.trim(), email: mail, ...(mail ? {message: $('#msg-body')?.value || ''} : {}), ...(ext ? {extendTo: ext} : {})}); closeDrawer(); render(); if (S.view === 'sites') siteDrawer(sid); }, 'CDA final for ' + v.name + (mail ? '; email sent' : ''));
  }
  if (d.cdaUndo) {
    const v = V(p, d.cdaUndo);
    if (!await askFirst('Undo the final CDA for ' + v.name + '? What waits for the CDA is locked again for the site.', 'Undo final')) return;
    return act(t, async () => { await W('cda.undo', {site: d.cdaUndo}); render(); siteDrawer(d.cdaUndo); }, 'CDA no longer final for ' + v.name);
  }
  // Deadline: extend for everyone (or reopen), extend for one site, or close.
  if (d.extend) { const [qid, sid] = d.extend.split('|'); return deadlineDrawer(qid, sid); }
  if (d.closeFq) return closeFqDrawer(d.closeFq);
  if (d.confirmExtend) {
    const [qid, sid] = d.confirmExtend.split('|'), fq = Q(p, qid), to = $('[data-new-deadline]').value, mail = mailOn(), reopen = !!fq.closed && !sid;
    if (!to || to <= D.today) return notify('Choose a date after today');
    if (mail && p.example) return exampleGate();
    if (mail && !canSend()) return planGate('The new deadline is emailed', 'Untick the email to change the deadline without it.');
    return act(t, async () => { await W(reopen ? 'questionnaire.reopen' : 'questionnaire.extend', {questionnaire: qid, deadline: to, email: mail, message: mail ? $('#msg-body')?.value || '' : '', ...(sid ? {site: sid} : {})}); closeDrawer(); render(); },
      (reopen ? 'Reopened until ' : 'Deadline extended to ') + dayY(to) + (sid ? ' for ' + V(p, sid).name : '') + (mail ? '; email sent' : ''));
  }
  if (d.confirmCloseFq) {
    const fq = Q(p, d.confirmCloseFq), mail = mailOn();
    if (mail && p.example) return exampleGate();
    if (mail && !canSend()) return planGate('The closing email is sent', 'Untick it to close without emailing.');
    return act(t, async () => { await W('questionnaire.close', {questionnaire: fq.id, email: mail, message: mail ? $('#msg-body')?.value || '' : ''}); closeDrawer(); render(); }, fq.title + ' closed' + (mail ? '; sites without an answer emailed' : ''));
  }
  if (d.openQuestionnaire) { closeDrawer(); return go({view: 'questionnaires', qId: d.openQuestionnaire, qTab: 'overview', building: null, draft: null}); }
  if (d.qTab) return go({qTab: d.qTab});
  if (d.backQuestionnaires != null) return go({qId: null});
  if (d.newQuestionnaire != null) return newQuestionnaireDrawer();
  if (d.start) { if (d.start === 'assistant') return handoff('', 'questionnaire'); closeDrawer(); return go({view: 'questionnaires', qId: null, building: d.start, draft: null, showInstructions: false}); }
  if (d.duplicate) return go({view: 'questionnaires', building: 'dup:' + d.duplicate, draft: null});
  if (d.build) return go({view: 'questionnaires', building: 'edit:' + d.build, draft: null});
  if (d.removeQuestionnaire) { if (!await askFirst('Delete the draft “' + Q(p, d.removeQuestionnaire).title + '”?', 'Delete draft')) return; return act(t, async () => { await W('questionnaire.remove', {questionnaire: d.removeQuestionnaire}); go({qId: null}); }, 'Draft deleted'); }
  if (d.cancelBuild != null) return go({building: null, draft: null});
  if (d.saveDraft != null) return act(t, async () => { await saveDraftQuestionnaire(); go({building: null, draft: null, qId: null}); }, 'Draft saved. It is not sent to anyone yet.');
  if (d.addInstructions != null) { S.showInstructions = true; return render(); }
  if (d.removeInstructions != null) { S.showInstructions = false; S.draft.instructions = ''; return render(); }
  if (d.addCda != null) { S.draft.cda = {files: [], hold: {overview: false, documents: true, questions: true}}; return render(); }
  if (d.removeCda != null) { S.draft.cda = null; return render(); }
  if (d.cdaPreset) { S.draft.cda.hold = {...PRESETS.find(([l]) => l === d.cdaPreset)[1]}; return render(); }
  if (d.secAdd != null) { S.draft.sections.push({id: newId('s'), name: 'New section', questions: [{id: newId('n'), type: 'long_text', text: '', required: true}]}); return render(); }
  if (d.secDel) { S.draft.sections.splice(+d.secDel, 1); return render(); }
  if (d.qadd) { S.draft.sections[+d.qadd].questions.push({id: newId('n'), type: 'long_text', text: '', required: true}); return render(); }
  if (d.qdel) { const [s, qi] = draftQ(d.qdel); s.questions.splice(qi, 1); return render(); }
  if (d.qmove) { const [si, qi, dir] = d.qmove.split(':').map(Number), qs = S.draft.sections[si].questions, j = qi + dir; if (j >= 0 && j < qs.length) [qs[qi], qs[j]] = [qs[j], qs[qi]]; return render(); }
  if (d.gcAdd) { const [s, qi] = draftQ(d.gcAdd); s.questions[qi].columns.push({id: newId('c'), text: '', type: 'text', required: false}); return render(); }
  if (d.gcDel) { const [q, ci] = draftCol(d.gcDel); q.columns.splice(ci, 1); return render(); }
  if (d.blAdd) { const [s, qi] = draftQ(d.blAdd); s.questions[qi].lines.push({id: newId('b'), text: '', basis: 'per_procedure'}); return render(); }
  if (d.blDel) { const [q, li] = draftCol(d.blDel); q.lines.splice(li, 1); return render(); }
  // Preview as site: read-only, saves nothing; Return to app comes back.
  if (d.previewSupplier != null) { S.returnTo = {view: S.view, qId: S.qId, qTab: S.qTab, building: S.building, draft: S.draft}; S.surface = 'supplier'; S.preview = true; S.sup.tab = 'overview'; render(); $('#app').scrollTop = 0; return; }
  if (d.openResp) { closeDrawer(); go({view: 'responses', respId: d.openResp}); if (d.focus) later(() => $('#' + d.focus)?.scrollIntoView({block: 'start'})); return; }
  if (d.stageComment) return stageNoteDrawer(d.stageComment);
  if (d.saveStageNote) {
    const v = V(p, d.saveStageNote), text = $('#stage-note-text').value.trim();
    if (!text && !v.stageNote) return closeDrawer();
    return act(t, async () => { await W('site.stage', {site: v.id, stage: v.segment ?? null, note: text}); closeDrawer(); render(); }, (text ? 'Comment saved on ' : 'Comment removed from ') + v.name);
  }
  if (d.noteToggle != null) {
    const box = t.closest('.crit, .verdict'), area = box?.querySelector('textarea.note-input'); if (!area) return
    area.hidden = !area.hidden; t.setAttribute('aria-expanded', String(!area.hidden)); box.querySelector('.cell-note')?.toggleAttribute('hidden', !area.hidden)
    if (!area.hidden) area.focus(); return
  }
  if (d.openAssess) { closeDrawer(); go({view: 'responses', respId: d.openAssess}); later(() => $('#assessment')?.scrollIntoView({block: 'start'})); return; }
  if (d.openAssessment) { closeDrawer(); return go({view: 'assessment', atab: 'Table', atQ: recipientOf(p, d.openAssessment)?.fq.id, atHighlight: d.openAssessment}); }
  if (d.answer) {
    const [sid, cid] = d.answer.split('|'), text = $('#ans-' + cid).value.trim(), input = t.closest('.composer-row')?.querySelector('input[type=file]');
    if (!text) return notify('Write an answer first');
    return act(t, async () => { await W('question.answer', {site: sid, question: cid, text, files: (await C.readFiles(input?.files || [])).map(f => ({name: f.name, url: f.url}))}); render(); }, 'Answer sent to ' + V(p, sid).name);
  }
  if (d.followup) {
    const text = $('#new-followup').value.trim(), input = t.closest('.composer-row')?.querySelector('input[type=file]');
    if (!text) return notify('Write a follow-up first');
    return act(t, async () => { await W('followup.send', {site: d.followup, text, files: (await C.readFiles(input?.files || [])).map(f => ({name: f.name, url: f.url}))}); render(); }, 'Follow-up sent to ' + V(p, d.followup).name);
  }
  if (d.atab) return go({atab: d.atab, viewId: null});
  if (d.recordSelection != null) return selectionDrawer();
  if (d.confirmSelection != null) {
    const notices = $$('[data-notice-send]:checked').map(b => ({site: b.dataset.noticeSend, message: ''}));
    if (notices.length && p.example) return exampleGate();
    if (notices.length && !canSend()) return planGate('Selection notices are sent', 'You can record the selection without emailing.');
    return act(t, async () => { await W('selection.save', {rationale: $('#sel-why').value, approver: $('#sel-approver').value.trim()}); if (notices.length) await W('selection.notice', {notices}); closeDrawer(); render(); }, 'Selection recorded' + (notices.length ? '; ' + plural(notices.length, 'notice') + ' sent' : ''));
  }
  if (d.sendNotice) return outcomeDrawer(d.sendNotice, stageOf(p, V(p, d.sendNotice)), true);
  if (d.confirmOutcome) {
    const [sid, seg, only] = d.confirmOutcome.split('|'), v = V(p, sid), mail = mailOn(), message = $('#msg-body')?.value || '';
    if (mail && p.example) return exampleGate();
    if (mail && !canSend()) return planGate('Selection notices are sent', 'You can still change the stage without emailing.');
    return act(t, async () => {
      if (only) await W('selection.notice', {notices: [{site: sid, message}]});
      else await W('site.stage', {site: sid, stage: seg, ...(mail ? {notice: {message}} : {})});
      closeDrawer(); render(); if (S.view === 'sites' && !only && $('#drawer').open) siteDrawer(sid);
    }, only ? seg + ' notice sent to ' + v.name : v.name + ' marked ' + seg + (mail ? '; email sent' : '; no email sent'));
  }
  if (d.openView) { closeDrawer(); return go({view: 'assessment', atab: 'Custom views', viewId: d.openView}); }
  if (d.viewBack != null) return go({viewId: null});
  if (d.viewState) { const v = p.views.find(x => x.id === d.viewState); return act(t, async () => { await W('view.state', {view: v.id, version: v.version, state: viewValues()}); render(); }, 'Values saved', true); }
  if (d.viewRemove) { const v = p.views.find(x => x.id === d.viewRemove); if (!await askFirst('Delete the view “' + v.title + '”?', 'Delete view')) return; return act(t, async () => { await W('view.remove', {view: v.id}); go({viewId: null}); }, 'View deleted'); }
  if (d.addSite != null) return addSiteDrawer();
  if (d.addContactRow != null) { $('#as-contacts,#ac-contacts').insertAdjacentHTML('beforeend', contactRow()); return; }
  if (d.createSite != null) {
    const name = $('#as-name').value.trim(); if (!name) return notify('Name the site');
    const contacts = readContacts($('#as-contacts')); if (!contacts) return;
    return act(t, async () => { await W('site.save', {site: {name, department: $('#as-dept').value.trim(), pi: $('#as-pi').value.trim(), city: $('#as-city').value.trim(), country: $('#as-country').value.trim().toUpperCase(), contacts}}); closeDrawer(); render(); }, name + ' added to the longlist');
  }
  if (d.addContact) return drawer('Add contact · ' + E(V(p, d.addContact).name), '<div id="ac-contacts">' + contactRow() + '</div>', '<button type="button" class="primary" data-save-contact="' + d.addContact + '">Save</button>', {site: d.addContact});
  if (d.saveContact) {
    const v = V(p, d.saveContact), added = readContacts($('#ac-contacts')); if (!added) return; if (!added.length) return notify('Enter the contact first');
    return act(t, async () => { await W('site.save', {site: siteBody(v, {contacts: [...v.raw.contacts, ...added]})}); render(); siteDrawer(v.id); }, 'Contact added');
  }
  if (d.removeSite) {
    const v = V(p, d.removeSite);
    if (!await askFirst('Remove ' + v.name + ' from this project?', 'Remove site')) return;
    return act(t, async () => { await W('site.remove', {site: v.id}); closeDrawer(); render(); }, v.name + ' removed');
  }
  if (d.comment) { const text = $('#new-comment').value.trim(); if (!text) return; return act(t, async () => { await W('site.comment', {site: d.comment, text}); render(); siteDrawer(d.comment); }); }
  if (d.log) {
    const text = $('#log-text').value.trim(); if (!text) return notify('Describe the entry first');
    return act(t, async () => { await W('site.log', {site: d.log, kind: $('#log-kind').value, text, date: $('#log-date').value || D.today}); render(); siteDrawer(d.log); });
  }
  if (d.checkDel) { const [sid, i] = d.checkDel.split(':'), items = checklist(V(p, sid)).filter((x, k) => k !== +i); return act(t, async () => { await W('site.checklist', {site: sid, items}); render(); siteDrawer(sid); }); }
  if (d.checkAdd) { const text = $('#new-check').value.trim(); if (!text) return notify('Name the step first'); return act(t, async () => { await W('site.checklist', {site: d.checkAdd, items: [...checklist(V(p, d.checkAdd)), {text, done: false}]}); render(); siteDrawer(d.checkAdd); }); }
}
const checklist = v => (v.checklist || []).map(([text, done, date, id]) => ({id, text, done, ...(date ? {date} : {})}));
function toggleComment(t, qid) { const box = $('#qc-' + qid), open = box.hidden; box.hidden = !open; t.setAttribute('aria-expanded', open); t.classList.toggle('on', open || !!box.querySelector('textarea').value); if (open) box.querySelector('textarea').focus(); }

// The site page. Answers are saved when the site saves, changes tab or submits.
async function siteClick(t, d) {
  if (d.supCdaDownload != null && d.file) { await act(t, async () => { await C.download(d.file, TOKEN, 'cda.download'); await reopen(); }); return; }
  if (d.file) return C.download(d.file, TOKEN);
  if (d.supSignout != null) return C.signOut();
  if (d.close != null) return closeDrawer();
  if (d.qComment) return toggleComment(t, d.qComment);
  if (d.rowComment) { const box = $('#rc-' + d.rowComment), open = box.hidden; box.hidden = !open; t.classList.toggle('on', open || !!box.querySelector('textarea').value); if (open) box.querySelector('textarea').focus(); return; }
  if (d.budgetAdd) { $('[data-budget-lines="' + d.budgetAdd + '"]').insertAdjacentHTML('beforeend', addedLine()); $('[data-budget-lines="' + d.budgetAdd + '"] .col-edit:last-child input').focus(); return; }
  if (d.rowRemoveLine != null) { t.closest('.col-edit').remove(); return; }
  if (d.supTab) { if (await act(null, saveSite) === FAIL) return; S.sup.tab = d.supTab; render(); $('#app').scrollTop = 0; return; }
  if (d.supSave != null) return act(t, async () => { await saveSite(); render(); }, 'Draft saved');
  if (d.supSubmit != null) {
    if (await act(t, saveSite) === FAIL) return render();
    if (!await askFirst('Submit your answers to ' + VX.org + '? You cannot change them afterwards.', 'Submit')) return render();
    return act(t, async () => { const out = await C.site('submit', TOKEN, {}, true); await reopen(); return out; }, out => 'Answers submitted' + (out.late ? ' after the deadline' : '') + '. A receipt is on its way to you.');
  }
  if (d.supDecline != null) {
    const reason = $('#decline-reason').value.trim(); if (!reason) return notify('Give a short reason');
    if (!await askFirst('Decline this questionnaire? ' + VX.org + ' will see your reason.', 'Decline')) return;
    return act(t, async () => { await C.site('decline', TOKEN, {reason}, true); await reopen(); }, VX.org + ' has been told.');
  }
  if (d.supAsk != null) {
    const text = $('#ask-text').value.trim(); if (!text) return notify('Write your question first');
    return act(t, async () => { await C.site('ask', TOKEN, {text, files: (await C.readFiles($('#ask-files').files)).map(f => ({name: f.name, url: f.url}))}, true); await reopen(); }, 'Question sent to ' + VX.org);
  }
  if (d.supReply) {
    const text = $('#reply-' + d.supReply).value.trim(), input = t.closest('.composer-row').querySelector('input[type=file]'); if (!text) return notify('Write your reply first');
    return act(t, async () => { await C.site('reply', TOKEN, {followup: d.supReply, text, files: (await C.readFiles(input.files)).map(f => ({name: f.name, url: f.url}))}, true); await reopen(); }, 'Reply sent to ' + VX.org);
  }
  if (d.addColleague != null) {
    const firstName = $('#col-first').value.trim(), lastName = $('#col-last').value.trim(), email = $('#col-email').value.trim();
    if (!firstName || !lastName || !email) return notify('Add a first name, a last name and an email');
    return act(t, async () => { await C.site('colleague.add', TOKEN, {firstName, lastName, email, title: $('#col-title').value.trim()}, true); closeDrawer(); await reopen(); }, firstName + ' ' + lastName + ' is invited and ' + VX.org + ' sees who you added');
  }
}

document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (S.surface === 'supplier') {
    if (S.preview) return;
    if (d.qAttach) { S.sup.pending[d.qAttach] = [...(S.sup.pending[d.qAttach] || []), ...t.files]; $('#qf-' + d.qAttach).innerHTML = fileChips([...(VX.response?.files?.[d.qAttach] || []).map(C.chip), ...S.sup.pending[d.qAttach].map(f => ({name: f.name, size: C.size(f.size)}))]); t.value = ''; }
    if (d.supCdaUpload != null && t.files[0]) act(null, async () => { const [f] = await C.readFiles([t.files[0]]); await C.site('cda.upload', TOKEN, {file: {name: f.name, url: f.url}}, true); await reopen(); }, 'Signed CDA uploaded. ' + VX.org + ' is told and confirms when it is final.');
    return;
  }
  const p = P();
  if (d.workspace) { if (HOST) return act(null, () => navigate({workspace: t.value, hash: 'projects'})); location.assign('/?workspace=' + encodeURIComponent(t.value)); return; }
  if (d.sf && t.tagName === 'SELECT') { S.sf[d.sf] = t.value; return render(); }
  if (d.segment) {
    const v = V(p, d.segment), target = t.value;
    if (['Selected', 'Backup', 'Not selected'].includes(target) && recipientOf(p, v.id)) { t.value = STAGE_DECISION.includes(v.segment) ? v.segment : '__auto'; return outcomeDrawer(v.id, target); }
    return act(null, async () => { await W('site.stage', {site: v.id, stage: target === '__auto' ? null : target}); render(); if ($('#drawer').open && $('#drawer').dataset.site === v.id) siteDrawer(v.id); }, target === '__auto' ? 'Stage now follows the questionnaire' : 'Stage updated', true);
  }
  if (d.outcomeEmail != null) { const on = t.checked, b = $('[data-confirm-outcome],[data-confirm-cda-final],[data-confirm-extend],[data-confirm-close-fq]'); $$('[data-outcome-part]').forEach(x => { x.hidden = !on; }); if (b) b.textContent = b.dataset.label + (on ? ' and email' : ''); return; }
  if (d.fit) {
    const [o, qid] = d.fit.split(':');
    return act(null, async () => { await W('site.qualify', {site: o, fit: {[qid]: [t.value, D.user.name + ' · ' + day(D.today)]}}); render(); siteDrawer(o); }, '', true);
  }
  if (d.check) { const [sid, i] = d.check.split(':'), items = checklist(V(p, sid)).map((x, k) => k === +i ? {...x, done: t.checked, date: t.checked ? D.today : undefined} : x); return act(null, async () => { await W('site.checklist', {site: sid, items: items.map(cleanQ)}); render(); siteDrawer(sid); }, '', true); }
  if (d.siteFile) { const list = [...t.files]; return act(null, async () => { for (const f of await C.readFiles(list)) await W('site.file', {site: d.siteFile, add: {name: f.name, url: f.url}}); render(); siteDrawer(d.siteFile); }, plural(list.length, 'file') + ' added'); }
  if (d.cdaUpload) { const f = t.files[0]; if (!f) return; return act(null, async () => { const [x] = await C.readFiles([f]); await W('cda.upload', {site: d.cdaUpload, file: {name: x.name, url: x.url}}); render(); siteDrawer(d.cdaUpload); }, 'Signed copy saved. The CDA shows Returned until you mark it final.'); }
  if (d.logf) { S.logF[d.logf] = t.value; S.logPage = 1; S.logs = null; return render(); }
  if (d.acol) { S.ahide = t.checked ? S.ahide.filter(x => x !== d.acol) : [...S.ahide, d.acol]; render(); return columnsDrawer(); }
  if (d.acolgroup) { const g = assessGroups(p, Q(p, S.atQ), submitted(p, S.atQ)).find(x => x.id === d.acolgroup), ids = g.cols.map(c => c.id); S.ahide = t.checked ? S.ahide.filter(x => !ids.includes(x)) : [...new Set([...S.ahide, ...ids])]; if (t.checked) S.agroups[g.id] = true; render(); return columnsDrawer(); }
  if (d.af) { if (d.af === 'fq') S.atQ = t.value; else S.af[d.af] = t.value; return render(); }
  if (d.owner != null) {
    const m = member(t.value);
    return act(null, async () => { await W('project.save', {name: p.name, description: p.description, status: p.status, owner: t.value}, p.revision); render(); }, 'Owner set to ' + (m?.name || '') + (m && m.id !== D.user.id ? '; ' + m.name + ' is emailed' : ''), true);
  }
  if (d.rate || d.rateNote) {
    const k = d.rate || d.rateNote, [sid, cid] = k.split('|'), rating = $('[data-rate="' + k + '"]')?.value ?? '', comment = $('[data-rate-note="' + k + '"]')?.value ?? (assessOf(p, respById(p, sid))[cid]?.[1] || '');
    if (!rating && d.rateNote) return notify('Choose a rating first; the comment is saved with it');
    return act(null, async () => { await W('rating.save', {site: sid, criterion: cid, rating: rating || null, comment: rating ? comment : ''}); render(); }, '', true);
  }
  if (d.verdict || d.verdictNote) {
    const sid = d.verdict || d.verdictNote, rating = $('[data-verdict="' + sid + '"]')?.value ?? '', comment = $('[data-verdict-note="' + sid + '"]')?.value ?? (verdictOf(p, respById(p, sid))?.[1] || '');
    if (!rating && d.verdictNote) return notify('Choose a verdict first; the comment is saved with it');
    return act(null, async () => { await W('rating.save', {site: sid, criterion: 'overall', rating: rating || null, comment: rating ? comment : ''}); render(); }, '', true);
  }
  if (d.member) {
    if (t.value === 'remove') return askFirst('Remove this member from the workspace?', 'Remove member').then(yes => yes ? act(null, async () => { await C.write('team.member', {user: d.member, role: t.value}); await C.team(); render(); }, 'Access updated', true) : render());
    return act(null, async () => { await C.write('team.member', {user: d.member, role: t.value}); await C.team(); render(); }, 'Access updated', true);
  }
  if (d.qc && S.draft) {
    const [s, qi] = draftQ(d.qc), q = s.questions[qi], k = d.k;
    if (['required', 'multiple', 'site_lines'].includes(k)) q[k] = t.checked;
    else if (k === 'options') q.options = t.value.split('\n').map(x => x.trim()).filter(Boolean);
    else if (k === 'lead_rows') q.lead_rows = t.value.split('\n').map(x => x.trim()).filter(Boolean).map((x, i) => ({id: (q.lead_rows?.[i]?.id) || 'l' + (i + 1), text: x}));
    else if (k === 'rows') q.rows = t.value.split('\n').map(x => x.trim()).filter(Boolean).map((x, i) => ({id: (q.rows?.[i]?.id) || 'r' + (i + 1), text: x}));
    else if (k === 'min' || k === 'max') q[k] = t.value === '' ? null : +t.value;
    else if (k === 'metric' || k === 'rows_from') { if (t.value) q[k] = t.value; else delete q[k]; }
    else q[k] = t.value;
    if (k === 'type') { typeDefaults(P(), q); return render(); }
    if (['mode', 'rows_from', 'metric', 'display'].includes(k)) return render();
    return;
  }
  if (d.gc && S.draft) { const [q, ci] = draftCol(d.gc), c = q.columns[ci]; if (d.k === 'options') c.options = t.value.split('/').map(x => x.trim()).filter(Boolean); else c[d.k] = t.value; if (!c.id || c.id.length > 64) c.id = newId('c'); if (d.k === 'type') { if (c.type === 'choice' && !c.options) c.options = ['Yes', 'No']; if (c.type !== 'choice') delete c.options; return render(); } return; }
  if (d.bl && S.draft) { const [q, li] = draftCol(d.bl), l = q.lines[li]; l[d.k] = d.k === 'required' ? t.checked : t.value; if (d.k === 'basis') { if (l.basis !== 'other') delete l.basis_text; return render(); } return; }
  if (d.sec != null && S.draft) { S.draft.sections[+d.sec].name = t.value; return; }
  if (d.d && S.draft) { S.draft[d.d] = t.value; return; }
  if (d.cdaHold && S.draft) { S.draft.cda.hold[d.cdaHold] = t.checked; return render(); }
  if (d.docLock && S.draft) { S.draft.attachments[+d.docLock].cda = t.checked; return render(); }
  if (d.cdaFile != null && S.draft) { C.readFiles([...t.files].slice(0, 1)).then(list => { S.draft.cda.files = list.map(f => ({name: f.name, url: f.url, size: C.size(f.bytes)})); render(); }, err => notify(err.message)); return; }
  if (d.attachFile != null && S.draft) { C.readFiles(t.files).then(list => { S.draft.attachments.push(...list.map(f => ({name: f.name, url: f.url, size: C.size(f.bytes), cda: true}))); render(); }, err => notify(err.message)); return; }
  if (d.sendV || d.sendC) return updateSend();
  if (d.sendPick) { const btn = $('[data-confirm-send]'), fq = Q(p, d.sendPick), m = $('#send-msg'); btn.dataset.confirmSend = d.sendPick; $('[data-email-preview="siteInvite"]').dataset.emailQuestionnaire = d.sendPick; m.value = m.value.replace(/our .+? for /, 'our ' + fq.title + ' for '); return; }
});
document.addEventListener('input', e => { if (e.target.dataset.sf === 'q') { S.sf.q = e.target.value; const pos = e.target.selectionStart; render(); const i = $('[data-sf="q"]'); i.focus(); i.setSelectionRange(pos, pos); } });
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, btn = f.querySelector('button:not([type=button])');
  if (f.matches('[data-invite]')) return act(btn, async () => { await C.write('team.invite', {email: f.email.value.trim(), role: f.role.value}); await C.team(); render(); }, 'Invitation sent to ' + f.email.value.trim());
  if (f.matches('[data-filter-logs]')) { S.logF.q = f.query.value; S.logPage = 1; S.logs = null; return render(); }
  if (f.matches('[data-save-settings]')) return act(btn, async () => { await C.write('settings.save', {settings: {currency: f.currency.value, dateFormat: f.dateFormat.value, weeks: +f.weeks.value, cdaRemindDays: +f.cdaRemindDays.value}}); await C.refreshWorkspace(); render(); }, 'Settings saved');
  if (f.matches('[data-save-prefs]')) { const prefs = Object.fromEntries($$('[data-pref]').map(x => [x.dataset.pref, x.checked])); return act(btn, async () => { await C.write('preferences.save', prefs); Object.assign(D.prefs, prefs); }, 'Preferences saved'); }
  if (f.matches('[data-save-account]')) return act(btn, async () => { S.account = await C.write('account.save', {firstName: f.firstName.value, lastName: f.lastName.value, organization: f.organization.value}); D.user.name = (S.account.firstName + ' ' + S.account.lastName).trim(); render(); }, 'Details saved');
  if (f.matches('[data-support]')) return act(btn, async () => { await C.write('support.send', {message: f.message.value}); S.supportSent = true; render(); }, 'Message sent to support');
  if (f.matches('[data-save-sender]')) return act(btn, async () => { await C.write('settings.save', {orgName: f.org.value.trim()}); await C.refreshWorkspace(); render(); }, 'Sender name saved');
});
$('#drawer').addEventListener('click', e => { if (e.target === $('#drawer')) closeDrawer(); });

// In-app links, e.g. #<project>/overview, #<project>/sites/<site>, #<project>/questionnaires/<questionnaire>[/<tab>],
// #<project>/questionnaires/new, #<project>/responses/<site>, #<project>/assessment[/views/<view>], #projects, #settings/Billing.
function fromHash(h = decodeURIComponent(location.hash.slice(1))) {
  const [a, b, c, x] = h.split('/');
  if (!a || S.surface === 'supplier') return;
  closeDrawer();
  if (a === 'projects') { S.view = a; return; }
  if (a === 'settings') { S.view = a; if (b) S.settingsTab = b; return; }
  if (!D.projects.some(p => p.id === a)) return;
  Object.assign(S, {projectId: a, view: b || 'overview', qId: null, building: null, draft: null, respId: null, viewId: null, atab: 'Table', atQ: null, atHighlight: null});
  if (S.view === 'questionnaires' && c) { if (c.includes(':') || c === 'new') S.building = c; else { S.qId = c; S.qTab = x || 'overview'; } }
  if (S.view === 'responses') { if (c) S.respId = c; else S.view = 'sites'; }
  if (S.view === 'assessment' && c === 'views') { S.atab = 'Custom views'; S.viewId = x || null; }
  if (S.view === 'sites' && c) setTimeout(() => V(P(), c) && siteDrawer(c));
}
window.addEventListener('hashchange', () => { if (!D) return; fromHash(); render(); });

/* ---------- Account frame ---------- */
// Settings › Personal and Support show Intel's account page in a same-origin frame, sized to its content so the page
// scrolls once (as Pipeline's fitFrame). Load events do not bubble, so this listens in the capture phase.
document.addEventListener('load', e => {
  const frame = e.target;
  if (!frame.classList?.contains('account-frame')) return;
  let content; try { content = frame.contentDocument?.querySelector('.pipeline-account') || frame.contentDocument?.body; } catch { return; }
  if (!content) return;
  const fit = () => { frame.style.height = Math.ceil(content.getBoundingClientRect().height) + 'px'; };
  const watch = new ResizeObserver(fit); watch.observe(content); fit();
  frame.contentWindow.addEventListener('pagehide', () => watch.disconnect(), {once: true});
}, true);

/* ---------- Assistant panel ---------- */
// Where a tool result points: another workspace, a screen (an in-app link, as fromHash reads) and a send drawer with
// the assistant's draft.
async function navigate(t) {
  if (!D) return;
  if (t.workspace && t.workspace !== D.workspace) { D = await C.load(t.workspace); Object.assign(S, {projectId: firstActive(), view: 'projects'}); }
  else if (t.refresh) await refresh(false);
  if (t.hash) fromHash(t.hash);
  render();
  if (t.drawer) openDraft(t.drawer);
}
// Reload the records after changes made elsewhere (the chat, a teammate, a site), keeping the screen.
async function refresh(draw = true) {
  D = await C.load(D.workspace);
  if (S.projectId && !D.projects.some(p => p.id === S.projectId)) Object.assign(S, {projectId: firstActive(), view: 'projects'});
  if (S.view === 'settings' && S.settingsTab === 'Logs') S.logs = null;
  if (draw) render();
}
// The assistant's draft in the send drawer, for the user to edit and send (nothing is sent by opening it).
function openDraft(x) {
  const p = P(); if (!p) return;
  const fill = (sel, text) => { const el = $(sel); if (el && text) { el.value = text; el.focus(); } };
  const rec = x.site && recipientOf(p, x.site);
  if (x.kind === 'send_questionnaire' && Q(p, x.questionnaire)) { sendDrawer(x.questionnaire, x.sites || []); fill('#send-msg', x.message); }
  else if ((x.kind === 'remind' || x.kind === 'resend') && rec) { messageDrawer(x.kind, rec.fq.id, x.site); fill('#msg-body', x.message); }
  else if (x.kind === 'selection_notice' && rec) { outcomeDrawer(x.site, x.stage || stageOf(p, V(p, x.site)), true); fill('#msg-body', x.message); }
  else if (x.kind === 'answer_question') { go({view: 'responses', respId: x.site}); fill('#ans-' + x.question, x.message); }
  else if (x.kind === 'send_followup') { go({view: 'responses', respId: x.site}); fill('#new-followup', x.message); }
}
// What the user is looking at, for the assistant: project, screen, selection, filters and an open drawer's draft.
function screen() {
  if (!D) return {loading: true};
  const p = P(), dr = $('#drawer'), fields = {};
  if (dr.open) for (const e of dr.querySelectorAll('textarea[id],input[id],select[id]')) fields[e.id] = e.type === 'checkbox' ? e.checked : e.value;
  for (const e of $$('#app textarea[id]')) if (e.value) fields[e.id] = e.value;
  return {workspace: D.workspace, project: p ? {id: p.id, name: p.name, example: p.example || undefined, archived: p.archived || undefined} : null, screen: S.view, link: currentHash(),
    questionnaire: S.view === 'questionnaires' ? S.qId || S.building || null : null, response_site: S.view === 'responses' ? S.respId : null,
    assessment: S.view === 'assessment' ? {tab: S.atab, view: S.viewId || null, questionnaire: S.atQ || null} : undefined, site_filters: S.view === 'sites' ? S.sf : undefined,
    open_site: dr.open && dr.dataset.site || null, preview: S.preview || undefined,
    drawer: dr.open ? {title: dr.querySelector('h2')?.textContent || '', ticked_sites: $$('[data-send-v]:checked').map(e => e.dataset.sendV), ticked_contacts: $$('[data-send-c]:checked').map(e => e.dataset.sendC)} : null,
    text: Object.keys(fields).length ? fields : undefined};
}

/* ---------- Start ---------- */
// Sponsors open https://feasibility.trialagents.com/ (links in emails add ?workspace, ?project and ?site; Stripe returns
// with ?section=Billing; team invitations carry ?invite). Sites open /r/<token>. Signed-out visitors are sent to sign
// in by client.js and come back here.
const params = new URLSearchParams(location.search), token = (location.pathname.match(/^\/r\/([\w-]{20,64})\/?$/) || [])[1];
if (token && !HOST) {
  TOKEN = token; S.surface = 'supplier';
  try { VX = await C.site('open', TOKEN); }
  catch (e) { if (e.status !== 401) { renderHeader(); renderSiteError(e); } return; }
  render();
} else {
  try {
    let workspace = params.get('workspace');
    if (HOST) workspace = (await HOST.start)?.workspace || null;
    if (params.get('invite')) { workspace = (await C.accept(params.get('invite'))).workspace; notify('Welcome to the team'); }
    D = await C.load(workspace);
  } catch (e) {
    if (e.status !== 401) { renderHeader(); $('#app').innerHTML = '<section class="panel empty-panel"><div><h2>Feasibility could not open</h2><p>' + E(e.message) + '</p></div><div class="example-actions"><a class="button primary" href="/">Try again</a></div></section>'; }
    return;
  }
  S.projectId = (params.get('project') && D.projects.some(p => p.id === params.get('project')) ? params.get('project') : firstActive()) || null;
  if (params.get('section')) Object.assign(S, {view: 'settings', settingsTab: params.get('section')});
  else if (!S.projectId) S.view = 'projects';
  const openSite = params.get('project') && params.get('site');
  if (openSite && !location.hash) S.view = 'sites';
  if (HOST) { const first = await HOST.start; fromHash(first?.hash || ''); render(); if (first?.drawer) openDraft(first.drawer); }
  else {
    history.replaceState(null, '', '/' + (D.workspaces.length > 1 && params.get('workspace') ? '?workspace=' + encodeURIComponent(D.workspace) : '') + location.hash);
    fromHash();
    render();
    if (openSite && V(P(), params.get('site'))) siteDrawer(params.get('site'));
    live();
  }
}

// Live updates on the web (server/live.mjs): the server pushes the workspace's newest audit ID when any change commits
// (an assistant, a teammate, a site). A new ID reloads the data, at once or as soon as the user stops editing (a drawer,
// a dialog or a focused field); this tab's own writes already show and are ignored for 2.5 s. Returning to the tab also
// checks, in case a push was missed. In an assistant panel the host's polling does this instead (panel-host.js).
function live() {
  let seen = null, pending = false, timer = null, source = null, ws = null;
  const editing = () => { const a = document.activeElement; return $('#drawer').open || $('#confirm-dialog')?.open || $('#mailpreview')?.open || S.draft || S.building || S.busy || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest('main, #drawer')); };
  const apply = async () => {
    if (!pending) return;
    if (editing()) { timer ??= setInterval(apply, 1500); return; }
    clearInterval(timer); timer = null; pending = false;
    try { await refresh(); } catch {}
  };
  const saw = id => {
    if (seen === null || id === seen) { seen = id; return; }
    seen = id;
    if (C.writing || Date.now() - C.wrote < 2500) return;
    pending = true; apply();
  };
  const connect = () => {
    if (ws === D.workspace && source) return;
    source?.close(); ws = D.workspace; seen = null;
    if (!window.EventSource) return;
    source = new EventSource('/api/feasibility/events?workspace=' + encodeURIComponent(ws));
    source.addEventListener('latest', e => saw(e.data));
  };
  const check = async () => {
    if (document.hidden || !D) return;
    if (ws !== D.workspace) return connect();
    try { saw((await C.query('activity.latest')).latest); } catch {}
  };
  connect();
  document.addEventListener('visibilitychange', check);
  window.addEventListener('focus', check);
  window.addEventListener('hashchange', () => { if (ws !== D?.workspace) connect(); });
}
window.feasibility = {S, get D() { return D; }, get VX() { return VX; }, render, navigate, screen, refresh, currentHash};
})();
