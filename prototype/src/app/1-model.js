// TrialAgents Feasibility — clickable interface prototype.
// Built from the TrialAgents Outsource prototype: the same Pipeline shell (#rail, #app, #drawer, header shadow
// root), Pipeline and Intel class names, and state in memory only. build.mjs joins src/app/*.js in order.
// Every count, status, indicator, attention item and log line is computed from the records in data.js.
// Assistants may create records (a suggested site, a draft rating) but never write these summaries, and
// never mark a CDA final: only a person on the sponsor's team does.
const D = structuredClone(window.FEASIBILITY_FIXTURE);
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
  check: 'M5 12l5 5L20 7', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
};
// One colour and icon per kind of event, used on Overview, Sites and the site panel.
const KIND = {questionnaire: ['#3354ac', 'questionnaires'], response: ['#14644e', 'responses'], question: ['#8538a4', 'question'], followup: ['#cd6835', 'followup'],
  assessment: ['#1f7a8c', 'assessment'], qualification: ['#5f7d2a', 'shield'], decline: ['#c8553f', 'decline'], note: ['#536478', 'note'], cda: ['#8a5a2b', 'sign'],
  colleague: ['#536478', 'people'], selection: ['#14644e', 'select'], milestone: ['#536478', 'flag'], meeting: ['#536478', 'calendar'], site: ['#536478', 'sites'], deadline: ['#b5532f', 'calendar']};
const SEG_COLOR = {Longlist: '#a3b1bf', Shortlist: '#6f95c9', 'FQ sent': '#5b7bd0', 'CDA pending': '#8a5a2b', 'FQ received': '#1f7a8c', Declined: '#b0695a', 'No response': '#8b97a3',
  'Pre-selected': '#3354ac', Selected: '#2f8a64', Backup: '#7fb89c', 'On hold': '#e0a72e', 'Not selected': '#c8553f'};
const A = window.FEASIBILITY_MARKS || {ChatGPT: '', Claude: ''};
const PAGES = [['overview', 'Overview'], ['scope', 'Scope'], ['sites', 'Sites'], ['questionnaires', 'Questionnaires'], ['assessment', 'Assessment']];
// Stages. The team sets the stages before sending and the decisions; the ones in between follow the records.
const STAGE_BEFORE = ['Longlist', 'Shortlist'], STAGE_AUTO = ['FQ sent', 'CDA pending', 'FQ received', 'Declined', 'No response'], STAGE_DECISION = ['Pre-selected', 'Selected', 'Backup', 'On hold', 'Not selected'];
const SEGMENTS = [...STAGE_BEFORE, ...STAGE_AUTO, ...STAGE_DECISION];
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
  surface: 'sponsor', view: 'overview', projectId: 'p1', returnTo: null, logF: {q: '', project: '', member: '', source: '', action: '', from: '', to: ''}, logPage: 1,
  qId: null, qTab: 'overview', building: null, draft: null,
  respId: null, atab: 'Table', atQ: null, atHighlight: null, agroups: {assess: true}, ahide: [], viewId: null,
  sf: {q: '', segment: '', cda: '', fq: '', response: '', assessment: ''}, af: {segment: '', show: '', verdict: ''}, settingsTab: 'Personal',
  sup: {step: 'signin', tab: 'overview', submitted: false, declined: false, cdaFinal: false},
};

/* ---------- Model helpers ---------- */
const P = () => D.projects.find(p => p.id === S.projectId) || D.projects[0];
// The site page demonstrates Szpital Wojewódzki Pomorze: it downloaded the CDA, so documents and questions wait.
const SUP = D.projects.find(p => p.id === 'p1'), SUP_SITE = 's6';
const V = (p, id) => p.sites.find(v => v.id === id);
const contact = (p, cid) => { for (const v of p.sites) { const c = v.contacts.find(x => x.id === cid); if (c) return {...c, site: v}; } return {name: '—', email: ''}; };
const Q = (p, id) => p.questionnaires.find(r => r.id === id);
const recipientOf = (p, sid) => { for (const fq of p.questionnaires) { const rec = fq.recipients.find(x => x.siteId === sid); if (rec) return {fq, rec}; } return null; };
const respOf = (p, sid) => p.responses.find(x => x.siteId === sid);
const respById = (p, id) => p.responses.find(x => x.id === id);
const allQs = fq => fq.sections.flatMap(s => s.questions);
const member = name => D.team.find(m => m.name === name);
const paid = () => D.plan !== 'Free';
const teamPlan = paid, canSend = paid;
const org = () => (D.sponsor || '').trim() || D.user.name;
const daysTo = d => Math.round((Date.parse(d) - Date.parse(D.today)) / 864e5);
const reqs = p => [...p.scope.facilities, ...p.scope.qualifications];

/* ---------- CDA ---------- */
// Sent, Downloaded and Returned follow the records; Final is set only by a person on the sponsor's team.
function cdaStatus(fq, rec) {
  if (!fq?.cda || !rec) return '';
  const c = rec.cda || {};
  return c.final ? 'Final' : c.returned ? 'Returned' : c.downloaded ? 'Downloaded' : 'Sent';
}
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
const defaultDeadline = () => addDays(D.today, 21);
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
  if (STAGE_DECISION.includes(v.segment)) return v.segment;
  const x = recipientOf(p, v.id); if (!x) return v.segment;
  const s = reqStatus(p, v.id);
  if (s.label === 'Response received') return 'FQ received';
  if (s.label === 'Site declined') return 'Declined';
  if (s.label === 'Closed' || s.label === 'Deactivated') return 'No response';
  return x.fq.cda && cdaStatus(x.fq, x.rec) !== 'Final' ? 'CDA pending' : 'FQ sent';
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
      for (const a of Object.values(p.assessments[s.id] || {})) if (a[0]) { const k = a[3] + '|' + a[2]; byDay[k] = (byDay[k] || 0) + 1; }
      for (const [k, n] of Object.entries(byDay)) { const [d, by] = k.split('|'); ev.push([d, 'assessment', by + (by === 'Claude' || by === 'ChatGPT' ? ' drafted ratings for ' : ' rated ') + plural(n, 'criterion', 'criteria'), s.siteId]); }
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
