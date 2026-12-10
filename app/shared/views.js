// TrialAgents Feasibility custom views, shared by the server (validation, live data for assistants)
// and the web app (rendering). A view belongs to one project and shows in Assessment › Custom views.
// Copied from TrialAgents Outsource; the datasets are Feasibility's (docs/PRODUCTION.md › Custom views).
//
// Renderers, as in TrialAgents Pipeline:
//   live         a saved query over one dataset of the project; always current
//   static       authored HTML/SVG, dated: shows the data as of its save
//   interactive  authored HTML with labelled inputs, selects and textareas whose values are saved
// Authored markup has no scripts, frames, forms, event handlers or external resources; the browser
// sanitises it again and renders it inside a shadow root, so it cannot touch the app.
// The built-in Projection view is the web app's own: it is never stored and never written by an assistant.
(function () {
const MAX_PRESENTATION = 200000;
const KINDS = ['Table', 'Chart', 'Tracker', 'Scorecard', 'Form', 'Report'];
const OPS = ['eq', 'ne', 'contains', 'gte', 'lte', 'empty', 'in'];
const G = typeof window !== 'undefined' ? window : globalThis;
const ST = () => G.FEASIBILITY_STAGES, QN = () => G.FEASIBILITY_QUESTIONNAIRE;

const day = v => v ? new Date(v).toISOString().slice(0, 10) : '';
const STATE = {open: 'Open', submitted: 'Response received', declined: 'Declined', closed: 'Closed', deactivated: 'Deactivated', none: 'Not sent'};
const BASIS = {one_off: 'One-off', per_patient: 'Per patient', per_visit: 'Per visit', per_procedure: 'Per procedure', per_month: 'Per month', other: 'Other'};
const show = (q, a) => {
  if (a === undefined || a === null || a === '') return '';
  if (Array.isArray(a)) return q.type === 'file' ? a.length + ' file' + (a.length === 1 ? '' : 's') : a.join(', ');
  if (typeof a === 'object') return '';
  return String(a);
};

// Each dataset turns a project snapshot (the server's project.read) into flat rows.
const DATASETS = {
  sites: {label: 'One row per site: stage (automatic or decided), country, CDA status, questionnaire state, late, qualification checks met',
    fields: ['site', 'stage', 'decided', 'rank', 'country', 'city', 'department', 'pi', 'questionnaire', 'status', 'cda', 'sent', 'deadline', 'responded', 'late', 'checks_met', 'checks_required', 'suggested_by'],
    rows(s) {
      return s.sites.map(v => {
        const rec = recOf(s, v.id), resp = respOf(s, v.id), fq = rec && fqOf(s, rec.questionnaire_id);
        const req = requirements(s).filter(x => x.level === 'Required');
        return {site: v.name, stage: stageOf(s, v), decided: ST().STAGE_DECISION.includes(v.stage), rank: v.rank ?? null, country: v.country || '', city: v.city || '', department: v.department || '', pi: v.pi || '',
          questionnaire: fq ? fq.title : '', status: STATE[rec ? rec.state : 'none'], cda: rec ? rec.cda_status || (fq && fq.cda ? 'Sent' : 'No CDA') : '',
          sent: day(rec && rec.sent_at), deadline: rec ? rec.expiry || '' : '', responded: day(resp && resp.submitted_at), late: Boolean(resp && resp.late),
          checks_met: req.filter(x => (v.fit || {})[x.id] && v.fit[x.id][0] === 'Meets').length, checks_required: req.length, suggested_by: v.suggested ? v.suggested.by : ''};
      });
    }},
  eligibility: {label: 'One row per site and eligibility row, from submitted responses: the number of patients and the site’s comment',
    fields: ['site', 'stage', 'question', 'row', 'kind', 'patients', 'comment'],
    rows(s) {
      const out = [];
      for (const resp of submitted(s)) for (const q of questions(s, resp)) if (q.type === 'eligibility')
        for (const r of QN().eligibilityRows(q, s.project.scope)) {
          const a = ((resp.answers || {})[q.id] || {}).rows || {}, x = a[r.id] || {};
          out.push({...who(s, resp), question: q.text, row: (r.code ? r.code + ' ' : '') + r.text, kind: r.final ? 'All criteria' : r.lead ? 'Lead' : r.kind || '', patients: x.n ?? null, comment: x.comment || ''});
        }
      return out;
    }},
  grid: {label: 'One row per site, grid row and column, from submitted responses',
    fields: ['site', 'stage', 'question', 'row', 'level', 'column', 'value', 'comment'],
    rows(s) {
      const out = [];
      for (const resp of submitted(s)) for (const q of questions(s, resp)) if (q.type === 'grid')
        for (const r of QN().gridRows(q, s.project.scope)) {
          const a = (((resp.answers || {})[q.id] || {}).rows || {})[r.id] || {};
          for (const c of q.columns) out.push({...who(s, resp), question: q.text, row: r.text, level: r.level || '', column: c.text, value: a[c.id] ?? null, comment: a.comment || ''});
        }
      return out;
    }},
  budget: {label: 'One row per site and budget line, from submitted responses, including lines the site added',
    fields: ['site', 'stage', 'question', 'line', 'basis', 'amount', 'comment', 'added_by_site'],
    rows(s) {
      const out = [];
      for (const resp of submitted(s)) for (const q of questions(s, resp)) if (q.type === 'budget') {
        const a = (resp.answers || {})[q.id] || {};
        for (const l of q.lines) { const x = (a.lines || {})[l.id] || {}; out.push({...who(s, resp), question: q.text, line: l.text, basis: l.basis === 'other' ? l.basis_text || 'Other' : BASIS[l.basis], amount: x.amount ?? null, comment: x.comment || '', added_by_site: false}); }
        for (const l of a.added || []) out.push({...who(s, resp), question: q.text, line: l.text, basis: BASIS[l.basis] || l.basis, amount: l.amount ?? null, comment: l.comment || '', added_by_site: true});
      }
      return out;
    }},
  indicators: {label: 'One row per responding site: eligible patients, enrolment a month, screen failure, weeks to activation, required facilities met, one-off and per-patient budget totals',
    fields: ['site', 'stage', 'eligible_patients', 'enrolment_per_month', 'screen_failure_percent', 'weeks_to_activation', 'facilities_met', 'facilities_required', 'one_off_total', 'per_patient_total', 'late'],
    rows(s) {
      return submitted(s).map(resp => {
        const fq = fqOf(s, resp.questionnaire_id), i = QN().indicators(fq, s.project.scope, resp.answers), b = i.budget || {};
        return {...who(s, resp), eligible_patients: i.eligible ?? null, enrolment_per_month: i.enrolment_rate ?? null, screen_failure_percent: i.screen_failure ?? null, weeks_to_activation: i.startup_weeks ?? null,
          facilities_met: i.facilities ? i.facilities.met : null, facilities_required: i.facilities ? i.facilities.total : null, one_off_total: b.one_off ?? null, per_patient_total: b.per_patient ?? null, late: Boolean(resp.late)};
      });
    }},
  answers: {label: 'One row per site and question of the other types, from submitted responses',
    fields: ['site', 'stage', 'section', 'question', 'type', 'answer', 'comment'],
    rows(s) {
      const out = [];
      for (const resp of submitted(s)) {
        const fq = fqOf(s, resp.questionnaire_id);
        for (const sec of (fq && fq.sections) || []) for (const q of sec.questions) if (!['eligibility', 'grid', 'budget'].includes(q.type))
          out.push({...who(s, resp), section: sec.name, question: q.text, type: q.type, answer: show(q, (resp.answers || {})[q.id]), comment: (resp.comments || {})[q.id] || ''});
      }
      return out;
    }},
  ratings: {label: 'One row per site and assessment criterion, with the overall verdict',
    fields: ['site', 'stage', 'criterion', 'rating', 'comment', 'by', 'draft', 'date'],
    rows(s) {
      const crit = id => id === 'overall' ? 'Overall verdict' : ((s.project.scope.criteria || []).find(c => c.id === id) || {}).text || id;
      return s.ratings.map(r => ({site: name(s, r.site_id), stage: stage(s, r.site_id), criterion: crit(r.criterion), rating: r.rating, comment: r.comment || '', by: r.by_name, draft: r.draft_by ? 'Drafted by ' + r.draft_by : '', date: day(r.at)}));
    }},
  cda: {label: 'One row per site that received a questionnaire with a CDA: sent, downloaded, returned, final, carried from another project',
    fields: ['site', 'stage', 'questionnaire', 'status', 'sent', 'downloaded', 'returned', 'returned_by', 'final', 'final_by', 'carried'],
    rows(s) {
      return s.recipients.filter(r => (fqOf(s, r.questionnaire_id) || {}).cda).map(r => {
        const c = r.cda || {};
        return {site: name(s, r.site_id), stage: stage(s, r.site_id), questionnaire: fqOf(s, r.questionnaire_id).title, status: r.cda_status, sent: day(r.sent_at), downloaded: day(c.downloaded),
          returned: day(c.returned && c.returned.at), returned_by: (c.returned && c.returned.by) || '', final: day(c.final && c.final.at), final_by: (c.final && c.final.by) || '', carried: Boolean(c.carried)};
      });
    }},
  deadlines: {label: 'One row per site that received a questionnaire: its deadline, extensions, reminders sent and whether it is closed',
    fields: ['site', 'stage', 'questionnaire', 'deadline', 'own_deadline', 'past_deadline', 'extensions', 'reminded', 'closed', 'responded', 'late'],
    rows(s) {
      return s.recipients.map(r => {
        const fq = fqOf(s, r.questionnaire_id) || {}, resp = respOf(s, r.site_id);
        const ext = (fq.extensions || []).filter(x => !x.sites || x.sites.includes(r.site_id)).length;
        return {site: name(s, r.site_id), stage: stage(s, r.site_id), questionnaire: fq.title || '', deadline: r.expiry || fq.deadline || '', own_deadline: Boolean(r.deadline), past_deadline: Boolean(r.past),
          extensions: ext, reminded: day(r.reminded_at), closed: day(r.closed_at || (fq.closed && fq.closed.at)), responded: day(resp && resp.submitted_at), late: Boolean(resp && resp.late)};
      });
    }},
};
function submitted(s) { return s.responses.filter(r => r.submitted_at); }
function fqOf(s, id) { return s.questionnaires.find(x => x.id === id); }
function recOf(s, id) { return s.recipients.find(r => r.site_id === id); }
function respOf(s, id) { return s.responses.find(r => r.site_id === id); }
function questions(s, resp) { const fq = fqOf(s, resp.questionnaire_id); return fq ? QN().questions(fq) : []; }
function requirements(s) { return [...(s.project.scope.facilities || []), ...(s.project.scope.qualifications || [])]; }
function stageOf(s, v) { return ST().ofSnapshot(s, v); }
function name(s, id) { return (s.sites.find(v => v.id === id) || {}).name || ''; }
function stage(s, id) { const v = s.sites.find(x => x.id === id); return v ? stageOf(s, v) : ''; }
function who(s, resp) { return {site: name(s, resp.site_id), stage: stage(s, resp.site_id)}; }

// Throws an Error with a message an assistant can act on.
function checkQuery(q) {
  const fail = m => { throw Object.assign(new Error(m), {status: 400}); };
  if (!q || typeof q !== 'object' || Array.isArray(q)) fail('A live view needs a query');
  const known = ['dataset', 'fields', 'where', 'sort', 'descending', 'group', 'sum', 'limit'];
  if (Object.keys(q).some(k => !known.includes(k))) fail('Unknown query field; use ' + known.join(', '));
  const d = DATASETS[q.dataset];
  if (!d) fail('Unknown dataset; use one of ' + Object.keys(DATASETS).join(', '));
  const field = f => { if (!d.fields.includes(f)) fail('Unknown field "' + f + '" in ' + q.dataset + '; use ' + d.fields.join(', ')); };
  if (q.fields !== undefined) { if (!Array.isArray(q.fields) || !q.fields.length || q.fields.length > 20) fail('List 1 to 20 fields'); q.fields.forEach(field); }
  if (q.where !== undefined) {
    if (!Array.isArray(q.where) || q.where.length > 10) fail('Use at most 10 conditions');
    for (const c of q.where) { if (!c || typeof c !== 'object') fail('Invalid condition'); field(c.field); if (!OPS.includes(c.op)) fail('Condition op is one of ' + OPS.join(', ')); }
  }
  for (const k of ['sort', 'group', 'sum']) if (q[k] !== undefined) field(q[k]);
  if (q.limit !== undefined && !(Number.isInteger(q.limit) && q.limit > 0 && q.limit <= 500)) fail('Limit is 1 to 500');
  return q;
}
function matches(row, c) {
  const v = row[c.field], x = c.value;
  switch (c.op) {
    case 'eq': return String(v) === String(x);
    case 'ne': return String(v) !== String(x);
    case 'contains': return String(v).toLowerCase().includes(String(x).toLowerCase());
    case 'gte': return v !== '' && v !== null && v >= x;
    case 'lte': return v !== '' && v !== null && v <= x;
    case 'empty': return v === '' || v === null || v === undefined;
    case 'in': return Array.isArray(x) && x.map(String).includes(String(v));
  }
  return false;
}
// Rows for a live view, or groups when the query groups by a field.
function run(snapshot, query) {
  const q = checkQuery(query), d = DATASETS[q.dataset];
  let rows = d.rows(snapshot).filter(r => (q.where || []).every(c => matches(r, c)));
  if (q.sort) rows.sort((a, b) => (a[q.sort] > b[q.sort] ? 1 : a[q.sort] < b[q.sort] ? -1 : 0) * (q.descending ? -1 : 1));
  if (q.group) {
    const groups = new Map();
    for (const r of rows) { const g = groups.get(r[q.group]) || {key: r[q.group], count: 0, sum: 0}; g.count++; if (q.sum) g.sum += Number(r[q.sum]) || 0; groups.set(r[q.group], g); }
    return {dataset: q.dataset, group: q.group, sum: q.sum || null, groups: [...groups.values()].slice(0, q.limit || 500)};
  }
  const fields = q.fields || d.fields;
  return {dataset: q.dataset, fields, rows: rows.slice(0, q.limit || 500).map(r => Object.fromEntries(fields.map(f => [f, r[f]])))};
}

// Server-side check of authored markup. The browser sanitises again before rendering.
const BANNED = [/<\s*\/?\s*(script|iframe|frame|object|embed|link|meta|base|form|style|template|portal)\b/i, /\son[a-z]+\s*=/i, /javascript\s*:/i, /url\s*\(\s*['"]?\s*(https?:|\/\/)/i, /\s(src|href|action|formaction|xlink:href)\s*=\s*['"]?\s*(https?:|\/\/|javascript)/i];
function checkMarkup(html) {
  if (typeof html !== 'string' || !html.trim()) return 'Add the view’s HTML or SVG';
  if (new TextEncoder().encode(html).length > MAX_PRESENTATION) return 'A view is at most 200 KB';
  return BANNED.some(r => r.test(html)) ? 'Views cannot contain scripts, frames, forms, style elements, event handlers or external resources. Use inline style attributes and data: images.' : null;
}

// Browser sanitiser: keeps an allow-list of HTML and SVG elements and attributes.
const TAGS = new Set('a abbr b blockquote br caption code col colgroup dd del details div dl dt em figcaption figure h1 h2 h3 h4 h5 h6 hr i img input label legend li mark meter ol option optgroup p pre progress q s section select small span strong sub summary sup table tbody td textarea tfoot th thead time tr u ul fieldset button svg g path rect circle ellipse line polyline polygon text tspan title desc defs lineargradient radialgradient stop clippath mask pattern marker symbol use'.split(' '));
const ATTRS = new Set('class id style title role colspan rowspan scope headers align valign width height alt src type name value checked selected disabled readonly placeholder min max step rows cols multiple for open datetime lang dir tabindex viewbox xmlns d fill fill-opacity fill-rule stroke stroke-width stroke-dasharray stroke-linecap stroke-linejoin stroke-opacity opacity transform x y x1 y1 x2 y2 cx cy r rx ry points font-size font-weight font-family text-anchor dominant-baseline offset stop-color stop-opacity gradientunits gradienttransform clip-path mask marker-end marker-start preserveaspectratio href'.split(' '));
function sanitize(html, doc) {
  const tpl = doc.createElement('template'); tpl.innerHTML = String(html);
  const walk = node => {
    for (const el of [...node.children]) {
      const tag = el.tagName.toLowerCase();
      if (!TAGS.has(tag)) { el.remove(); continue; }
      for (const a of [...el.attributes]) {
        const n = a.name.toLowerCase(), v = a.value.trim();
        const ok = ATTRS.has(n) || n.startsWith('data-') || n.startsWith('aria-');
        const url = ['src', 'href'].includes(n);
        if (!ok || (url && !(v.startsWith('#') || (n === 'src' && /^data:image\/(png|jpeg|gif|webp);/i.test(v)))) || (n === 'style' && /url\s*\(|expression\s*\(|@import/i.test(v))) el.removeAttribute(a.name);
      }
      if (tag === 'button') el.setAttribute('type', 'button');
      walk(el.content || el);
    }
  };
  walk(tpl.content);
  return tpl.content;
}

const THEME = 'Match the Feasibility app: Inter with a system sans-serif fallback; text #172638, secondary text #536478; white panels with a 1px #dde3ea border and 10px radius on a #f4f6fa background; accent #1b6b4a; good #1d4d33 on #eaf6ef, warning #5d4300 on #fff6dc, risk #8a1c1c on #fdecec. 14px body, 20px headings, 24px between sections, 16px inside panels, 8px between labels and controls. Tables: left-aligned text, right-aligned numbers, 1px #e6ebf0 row borders. Fill the width; no fixed widths over 1200px.';
const PROCEDURE = 'Pick the renderer. live: save a query (dataset, fields, where, sort, descending, group, sum, limit) and the app renders a current table, or bars when grouped. static: read the data you need (read the project or a dataset), then save HTML/SVG; it shows the data as of the save, so state the date in it. interactive: HTML with labelled input, select and textarea elements, each with a stable id (for a tracker or scorecard); the app saves their values for the team. Use inline style attributes only; no scripts, style elements, frames, forms, event handlers or external URLs; images only as data: URIs. Give a short title, a one-line summary and a kind (' + KINDS.join(', ') + '). To revise, pass the view id and its version. The built-in Projection view is the app’s own; never recreate or edit it. Show the saved view to the user.';

const api = {DATASETS, KINDS, MAX_PRESENTATION, THEME, PROCEDURE, checkQuery, checkMarkup, run, sanitize,
  datasets: () => Object.fromEntries(Object.entries(DATASETS).map(([k, d]) => [k, {label: d.label, fields: d.fields}]))};
if (typeof window !== 'undefined') window.FEASIBILITY_VIEWS = api;
if (typeof globalThis !== 'undefined') globalThis.FEASIBILITY_VIEWS = api;
})();
