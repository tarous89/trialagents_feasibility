// TrialAgents Feasibility questionnaires (docs/QUESTIONNAIRE_SCHEMA.md), shared by the server (rules.mjs: every
// write, whoever sends it: the web app, Claude, ChatGPT or a site), the questionnaire builder and the site page.
// Anything valid here displays, can be answered and can be assessed without new code, so unknown types are refused.
// Errors are readable sentences an assistant can act on; the server turns them into 400s.
(() => {
const TYPES = ['short_text', 'long_text', 'number', 'scale', 'date', 'single_choice', 'multi_choice', 'yes_no', 'file', 'eligibility', 'grid', 'budget'];
const COLUMN_TYPES = ['choice', 'yes_no', 'number', 'percent', 'date', 'text'];
const BASES = ['one_off', 'per_patient', 'per_visit', 'per_procedure', 'per_month', 'other'];
// metric → the question types it may sit on (the Assessment indicators read these).
const METRICS = {enrolment_rate: ['number'], screen_failure: ['number'], startup_weeks: ['number']};
const HOLD = ['overview', 'documents', 'questions'];
const PRESETS = {
  'In parallel': {overview: false, documents: false, questions: false},
  'Documents wait': {overview: false, documents: true, questions: false},
  'Questions wait': {overview: false, documents: false, questions: true},
  'Everything waits': {overview: true, documents: true, questions: true},
};
const LIMITS = {sections: 30, questions: 100, rows: 50, columns: 12, lines: 50, siteLines: 20, attachments: 20, cdaFiles: 5, options: 100};

class QuestionnaireError extends Error { constructor(message) { super(message); this.status = 400; } }
const fail = m => { throw new QuestionnaireError(m); };
const ok = (c, m) => { if (!c) fail(m); };
const plain = v => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const key = v => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(v) && !['__proto__', 'constructor', 'prototype'].includes(v);
const title = (v, max = 240) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const text = (v, max = 20000) => v === undefined || v === null || (typeof v === 'string' && v.length <= max);
const isoDate = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(Date.parse(v)).toISOString().startsWith(v);
const finite = v => typeof v === 'number' && Number.isFinite(v);
const only = (o, keys, what) => { const bad = Object.keys(o).filter(k => !keys.includes(k)); ok(!bad.length, what + ' does not take ' + bad.join(', ')); };
const unique = (items, what) => { const seen = new Set(); for (const x of items) { ok(!seen.has(x), what + ' ids must be unique; "' + x + '" appears twice'); seen.add(x); } };

// The scope parts a questionnaire refers to: eligibility criteria, facilities and variables.
const scopeIds = scope => ({
  eligibility: ((scope && scope.eligibility) || []).map(c => c.id),
  facilities: ((scope && scope.facilities) || []).map(c => c.id),
  variables: ((scope && scope.variables) || []).map(c => c.id),
});

function column(c, where) {
  ok(plain(c) && key(c.id) && title(c.text, 500) && COLUMN_TYPES.includes(c.type), where + ': each column needs an id, a text and a type (' + COLUMN_TYPES.join(', ') + ')');
  only(c, ['id', 'text', 'type', 'options', 'unit', 'min', 'max', 'required'], where + ': a column');
  if (c.type === 'choice') ok(Array.isArray(c.options) && c.options.length >= 2 && c.options.length <= LIMITS.options && c.options.every(o => title(o, 500)), where + ': a choice column needs at least two options');
  if (c.type === 'number' || c.type === 'percent') ok([c.min, c.max].every(v => v === undefined || finite(v)) && !(c.min > c.max), where + ': a column minimum must not exceed its maximum');
  ok(c.required === undefined || typeof c.required === 'boolean', where + ': required is true or false');
}

// One question. ids: the scope's ids; where: 'Question k8' for messages.
function question(q, ids, metricsSeen) {
  ok(plain(q), 'Each question must be an object');
  const where = 'Question ' + (key(q.id) ? q.id : '(no id)');
  ok(key(q.id), where + ' needs an id (letters, digits, _ or -)');
  ok(TYPES.includes(q.type), where + ': unknown type "' + q.type + '"; use one of ' + TYPES.join(', '));
  ok(title(q.text, 2000), where + ' needs a text');
  ok(text(q.help, 1000), where + ': help is at most 1,000 characters');
  ok(q.required === undefined || typeof q.required === 'boolean', where + ': required is true or false');
  const common = ['id', 'type', 'text', 'help', 'required', 'metric'];
  const extra = {number: ['min', 'max', 'unit', 'step'], scale: ['min', 'max', 'labels'], date: ['min', 'max'], single_choice: ['options', 'display'], multi_choice: ['options', 'min_selected', 'max_selected'],
    file: ['multiple', 'accept'], eligibility: ['mode', 'criteria', 'lead_rows', 'final_row'], grid: ['rows_from', 'rows', 'columns'], budget: ['currency', 'lines', 'site_lines']}[q.type] || [];
  only(q, [...common, ...extra], where);
  if (q.metric !== undefined) {
    ok(METRICS[q.metric], where + ': unknown metric "' + q.metric + '"; use ' + Object.keys(METRICS).join(', '));
    ok(METRICS[q.metric].includes(q.type), where + ': the ' + q.metric + ' metric goes on a ' + METRICS[q.metric].join(' or ') + ' question');
    ok(!metricsSeen.has(q.metric), where + ': the ' + q.metric + ' metric is already on another question; use it once per questionnaire');
    metricsSeen.add(q.metric);
  }
  switch (q.type) {
    case 'single_choice': case 'multi_choice':
      ok(Array.isArray(q.options) && q.options.length >= 2 && q.options.length <= LIMITS.options && q.options.every(o => title(o, 500)), where + ': choice questions need at least two options');
      if (q.type === 'single_choice') ok(!q.display || ['dropdown', 'radio'].includes(q.display), where + ': display is dropdown or radio');
      if (q.type === 'multi_choice') ok([q.min_selected, q.max_selected].every(v => v === undefined || (Number.isInteger(v) && v >= 0)) && !(q.min_selected > q.max_selected), where + ': min_selected must not exceed max_selected');
      break;
    case 'number': case 'scale':
      ok([q.min, q.max].every(v => v === undefined || finite(v)) && !(q.min > q.max), where + ': the minimum must not exceed the maximum');
      if (q.type === 'scale') ok(finite(q.min) && finite(q.max), where + ': a scale needs a minimum and a maximum');
      if (q.type === 'number') ok(q.step === undefined || (finite(q.step) && q.step > 0), where + ': step must be a positive number');
      break;
    case 'date': ok([q.min, q.max].every(v => v === undefined || isoDate(v)) && !(q.min > q.max), where + ': invalid date range'); break;
    case 'file': ok(q.multiple === undefined || typeof q.multiple === 'boolean', where + ': multiple is true or false'); break;
    case 'eligibility': {
      ok(['per_criterion', 'funnel'].includes(q.mode || 'per_criterion'), where + ': mode is per_criterion or funnel');
      const criteria = q.criteria === undefined ? ids.eligibility : q.criteria;
      ok(Array.isArray(criteria) && criteria.length <= LIMITS.rows, where + ': criteria lists the scope’s eligibility criterion ids');
      for (const c of criteria) ok(ids.eligibility.includes(c), where + ': criterion "' + c + '" is not an eligibility criterion in the scope');
      const lead = q.lead_rows || [];
      ok(Array.isArray(lead) && lead.every(r => plain(r) && key(r.id) && title(r.text, 500)), where + ': each lead row needs an id and a text');
      ok(text(q.final_row, 500), where + ': final_row is a label of up to 500 characters');
      const rows = [...lead.map(r => r.id), ...criteria, ...(q.final_row ? ['all'] : [])];
      ok(rows.length > 0, where + ': add the scope’s eligibility criteria, a lead row or a final row');
      ok(rows.length <= LIMITS.rows, where + ': at most ' + LIMITS.rows + ' rows');
      ok(!lead.some(r => r.id === 'all'), where + ': "all" is the final row’s id; give the lead row another id');
      unique(rows, where + ': row');
      break;
    }
    case 'grid': {
      ok(q.rows_from === undefined || ['facilities', 'variables'].includes(q.rows_from), where + ': rows_from is facilities or variables');
      const own = q.rows || [];
      ok(Array.isArray(own) && own.every(r => plain(r) && key(r.id) && title(r.text, 1000)), where + ': each row needs an id and a text');
      const from = q.rows_from ? ids[q.rows_from] : [];
      ok(from.length || own.length, where + ': ' + (q.rows_from ? 'the scope has no ' + q.rows_from + '; add them to the scope or give the grid its own rows' : 'give the grid rows, or take them from the scope with rows_from'));
      const rows = [...from, ...own.map(r => r.id).filter(id => !from.includes(id))];
      ok(rows.length <= LIMITS.rows, where + ': at most ' + LIMITS.rows + ' rows');
      unique(own.map(r => r.id), where + ': row');
      ok(Array.isArray(q.columns) && q.columns.length >= 1 && q.columns.length <= LIMITS.columns, where + ': a grid needs 1 to ' + LIMITS.columns + ' columns');
      q.columns.forEach(c => column(c, where));
      unique(q.columns.map(c => c.id), where + ': column');
      ok(!q.columns.some(c => c.id === 'comment'), where + ': "comment" is reserved for the row comment; give the column another id');
      break;
    }
    case 'budget': {
      ok(q.currency === undefined || /^[A-Z]{3}$/.test(q.currency), where + ': currency is a three-letter code such as EUR');
      ok(Array.isArray(q.lines) && q.lines.length >= 1 && q.lines.length <= LIMITS.lines, where + ': a budget needs 1 to ' + LIMITS.lines + ' lines');
      for (const l of q.lines) {
        ok(plain(l) && key(l.id) && title(l.text, 500) && BASES.includes(l.basis), where + ': each line needs an id, a text and a basis (' + BASES.join(', ') + ')');
        only(l, ['id', 'text', 'basis', 'basis_text', 'required'], where + ': a budget line');
        ok(l.basis !== 'other' || title(l.basis_text, 120), where + ': a line with basis other needs basis_text, such as "per year after close-out"');
      }
      unique(q.lines.map(l => l.id), where + ': line');
      ok(q.site_lines === undefined || typeof q.site_lines === 'boolean', where + ': site_lines is true or false');
      break;
    }
  }
}

// The CDA: {files[], hold{overview, documents, questions}}, or null for no CDA.
function cda(c) {
  if (c === undefined || c === null) return null;
  ok(plain(c), 'The CDA is {files, hold} or null');
  only(c, ['files', 'hold', 'preset'], 'The CDA');
  const hold = c.preset !== undefined ? PRESETS[c.preset] : c.hold;
  ok(hold, 'The CDA preset is one of ' + Object.keys(PRESETS).join(', '));
  ok(plain(hold) && Object.keys(hold).every(k => HOLD.includes(k)) && Object.values(hold).every(v => typeof v === 'boolean'), 'The CDA hold has overview, documents and questions, each true or false');
  const files = c.files || [];
  ok(Array.isArray(files) && files.length <= LIMITS.cdaFiles && files.every(plain), 'A CDA has up to ' + LIMITS.cdaFiles + ' files');
  return {files, hold: {overview: Boolean(hold.overview), documents: Boolean(hold.documents), questions: Boolean(hold.questions)}};
}

// A questionnaire (draft or as sent), against the project's scope. Returns the normalised body.
function validate(input, scope) {
  ok(plain(input), 'A questionnaire is an object with a title and sections');
  only(input, ['id', 'title', 'deadline', 'instructions', 'attachments', 'cda', 'sections'], 'A questionnaire');
  ok(title(input.title), 'Name the questionnaire');
  ok(input.deadline === undefined || input.deadline === null || isoDate(input.deadline), 'The deadline is a date such as 2026-12-30');
  ok(text(input.instructions), 'Instructions are at most 20,000 characters');
  const attachments = input.attachments || [];
  ok(Array.isArray(attachments) && attachments.length <= LIMITS.attachments && attachments.every(a => plain(a) && (a.cda === undefined || typeof a.cda === 'boolean')), 'Up to ' + LIMITS.attachments + ' documents, each with an optional cda flag');
  const sections = input.sections || [];
  ok(Array.isArray(sections) && sections.length <= LIMITS.sections, 'At most ' + LIMITS.sections + ' sections');
  const ids = scopeIds(scope), metrics = new Set(), sectionIds = [], questionIds = [];
  for (const s of sections) {
    ok(plain(s) && key(s.id) && title(s.name), 'Each section needs an id and a name');
    only(s, ['id', 'name', 'questions'], 'Section ' + s.id);
    ok(Array.isArray(s.questions) && s.questions.length <= LIMITS.questions, 'Section ' + s.id + ': at most ' + LIMITS.questions + ' questions');
    sectionIds.push(s.id);
    for (const q of s.questions) { question(q, ids, metrics); questionIds.push(q.id); }
  }
  unique(sectionIds, 'Section'); unique(questionIds, 'Question');
  return {title: input.title.trim(), deadline: input.deadline || null, instructions: input.instructions || '', attachments, cda: cda(input.cda), sections};
}
const questions = fq => ((fq && fq.sections) || []).flatMap(s => s.questions);

// The rows a site sees for an eligibility or grid question, with the scope.
function eligibilityRows(q, scope) {
  const crit = ((scope && scope.eligibility) || []).filter(c => !q.criteria || q.criteria.includes(c.id));
  if (q.criteria) crit.sort((a, b) => q.criteria.indexOf(a.id) - q.criteria.indexOf(b.id));
  return [...(q.lead_rows || []).map(r => ({id: r.id, text: r.text, lead: true})),
    ...crit.map(c => ({id: c.id, code: c.id.toUpperCase(), text: (c.kind === 'Exclusion' ? 'Not excluded: ' : '') + c.text, kind: c.kind})),
    ...(q.final_row ? [{id: 'all', text: q.final_row, final: true}] : [])];
}
function gridRows(q, scope) {
  const src = q.rows_from === 'facilities' ? (scope && scope.facilities) || [] : q.rows_from === 'variables' ? (scope && scope.variables) || [] : [];
  const own = q.rows || [];
  return [...src.filter(x => !own.some(r => r.id === x.id)).map(x => ({id: x.id, text: x.text, level: x.level, def: x.def})), ...own];
}

// One answer. Drafts may be partial; submission checks required answers with answered().
function cell(c, v) {
  if (v === undefined || v === null || v === '') return true;
  switch (c.type) {
    case 'choice': return c.options.includes(v);
    case 'yes_no': return v === 'Yes' || v === 'No';
    case 'number': return finite(v) && !(v < c.min) && !(v > c.max);
    case 'percent': return finite(v) && v >= 0 && v <= 100;
    case 'date': return isoDate(v);
    case 'text': return typeof v === 'string' && v.length <= 2000;
  }
  return false;
}
const comment = v => v === undefined || v === null || (typeof v === 'string' && v.length <= 4000);
const count = n => n === undefined || n === null || (Number.isInteger(n) && n >= 0 && n <= 10000000);
const amount = n => n === undefined || n === null || (finite(n) && n >= 0 && n <= 1e12);
// Returns null when valid, or the reason.
function answerError(q, v, scope) {
  if (v === undefined || v === null || v === '') return null;
  switch (q.type) {
    case 'short_text': return typeof v === 'string' && v.length <= 2000 ? null : 'a short text of up to 2,000 characters';
    case 'long_text': return typeof v === 'string' && v.length <= 50000 ? null : 'a text of up to 50,000 characters';
    case 'number': return finite(v) && !(v < q.min) && !(v > q.max) ? null : 'a number' + (q.min !== undefined || q.max !== undefined ? ' from ' + (q.min ?? '…') + ' to ' + (q.max ?? '…') : '');
    case 'scale': return Number.isInteger(v) && v >= q.min && v <= q.max ? null : 'a whole number from ' + q.min + ' to ' + q.max;
    case 'date': return isoDate(v) && !(q.min && v < q.min) && !(q.max && v > q.max) ? null : 'a date';
    case 'single_choice': return q.options.includes(v) ? null : 'one of the options';
    case 'multi_choice': return Array.isArray(v) && new Set(v).size === v.length && v.every(x => q.options.includes(x)) && !(v.length > q.max_selected) ? null : 'some of the options';
    case 'yes_no': return v === 'Yes' || v === 'No' ? null : 'Yes or No';
    case 'file': return Array.isArray(v) && v.every(x => typeof x === 'string') && (q.multiple || v.length <= 1) ? null : 'files';
    case 'eligibility': {
      const rows = new Set(eligibilityRows(q, scope).map(r => r.id));
      if (!plain(v) || !plain(v.rows) || Object.keys(v).some(k => k !== 'rows')) return 'counts per row ({rows: {<row>: {n, comment}}})';
      for (const [k, r] of Object.entries(v.rows)) if (!rows.has(k) || !plain(r) || Object.keys(r).some(x => !['n', 'comment'].includes(x)) || !count(r.n) || !comment(r.comment)) return 'a whole number of patients and an optional comment for each row';
      return null;
    }
    case 'grid': {
      const rows = new Set(gridRows(q, scope).map(r => r.id)), cols = new Map(q.columns.map(c => [c.id, c]));
      if (!plain(v) || !plain(v.rows) || Object.keys(v).some(k => k !== 'rows')) return 'values per row ({rows: {<row>: {<column>: value, comment}}})';
      for (const [k, r] of Object.entries(v.rows)) {
        if (!rows.has(k) || !plain(r)) return 'values for the grid’s rows';
        for (const [c, x] of Object.entries(r)) if (c === 'comment' ? !comment(x) : !cols.has(c) || !cell(cols.get(c), x)) return 'a valid value in each column';
      }
      return null;
    }
    case 'budget': {
      const lines = new Set(q.lines.map(l => l.id));
      if (!plain(v) || Object.keys(v).some(k => !['lines', 'added'].includes(k))) return 'amounts per line ({lines: {<line>: {amount, comment}}, added: […]})';
      for (const [k, l] of Object.entries(v.lines || {})) if (!lines.has(k) || !plain(l) || Object.keys(l).some(x => !['amount', 'comment'].includes(x)) || !amount(l.amount) || !comment(l.comment)) return 'an amount and an optional comment for each line';
      const added = v.added || [];
      if (added.length && !q.site_lines) return 'only the lines given (this budget takes no added lines)';
      if (!Array.isArray(added) || added.length > LIMITS.siteLines) return 'at most ' + LIMITS.siteLines + ' added lines';
      for (const l of added) if (!plain(l) || !title(l.text, 500) || !BASES.includes(l.basis) || !amount(l.amount) || !comment(l.comment) || Object.keys(l).some(x => !['id', 'text', 'basis', 'amount', 'comment'].includes(x))) return 'added lines with a text, a basis and an amount';
      return null;
    }
  }
  return 'an answer';
}
// As the site page counts it: the question has something in it.
function answered(q, v, files) {
  if (q.type === 'file') return Boolean((files && files.length) || (Array.isArray(v) && v.length));
  if (v === undefined || v === null || v === '') return false;
  if (q.type === 'eligibility') return plain(v.rows) && Object.values(v.rows).some(r => r && r.n != null);
  if (q.type === 'grid') return plain(v.rows) && Object.keys(v.rows).length > 0;
  if (q.type === 'budget') return (plain(v.lines) && Object.values(v.lines).some(l => l && l.amount != null)) || (v.added || []).some(l => l.amount != null);
  return Array.isArray(v) ? v.length > 0 : true;
}

// Indicators from one response (Assessment, custom views): the eligibility question's final row, questions with a
// metric, a facilities grid and the budget totals. Calculated, never typed in by a person or an assistant.
function budgetTotals(bq, ans) {
  const t = {}, add = (basis, v) => { if (v != null) t[basis] = (t[basis] || 0) + v; };
  for (const l of bq.lines) add(l.basis, ans && ans.lines && ans.lines[l.id] && ans.lines[l.id].amount);
  for (const l of (ans && ans.added) || []) add(l.basis, l.amount);
  return t;
}
function indicators(fq, scope, answers) {
  const qs = questions(fq), a = answers || {}, out = {};
  const el = qs.find(x => x.type === 'eligibility');
  if (el && a[el.id] && a[el.id].rows && a[el.id].rows.all && a[el.id].rows.all.n != null) out.eligible = a[el.id].rows.all.n;
  for (const x of qs) if (x.metric && a[x.id] != null && a[x.id] !== '') out[x.metric] = a[x.id];
  const grid = qs.find(x => x.type === 'grid' && x.rows_from === 'facilities');
  if (grid && a[grid.id]) {
    const col = grid.columns.find(c => c.type === 'choice'), req = ((scope && scope.facilities) || []).filter(f => f.level === 'Required'), rows = a[grid.id].rows || {};
    if (col) out.facilities = {met: req.filter(f => rows[f.id] && rows[f.id][col.id] === col.options[0]).length, partner: req.filter(f => rows[f.id] && rows[f.id][col.id] === col.options[1]).length, total: req.length};
  }
  const bq = qs.find(x => x.type === 'budget');
  if (bq && a[bq.id]) out.budget = budgetTotals(bq, a[bq.id]);
  return out;
}

// What a site may see before its CDA is final: the server strips the rest (respond.mjs open).
const waits = (fq, cdaFinal, part) => Boolean(fq && fq.cda && fq.cda.hold && fq.cda.hold[part]) && !cdaFinal;
const docWaits = (fq, cdaFinal, a) => waits(fq, cdaFinal, 'documents') && a.cda !== false;
const presetOf = hold => (Object.entries(PRESETS).find(([, h]) => HOLD.every(k => Boolean(hold && hold[k]) === h[k])) || [''])[0];

const api = {TYPES, COLUMN_TYPES, BASES, METRICS, HOLD, PRESETS, LIMITS, QuestionnaireError, validate, question, cda, questions, eligibilityRows, gridRows,
  answerError, answered, indicators, budgetTotals, waits, docWaits, presetOf, isoDate};
if (typeof window !== 'undefined') window.FEASIBILITY_QUESTIONNAIRE = api;
if (typeof globalThis !== 'undefined') globalThis.FEASIBILITY_QUESTIONNAIRE = api;
})();
