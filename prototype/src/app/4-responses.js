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
  const dis = ro ? ' disabled' : '', name = 'v-' + q.id;
  switch (q.type) {
    case 'short_text': return '<input value="' + E(val || '') + '"' + dis + '>';
    case 'long_text': return '<textarea rows="3"' + dis + '>' + E(val || '') + '</textarea>';
    case 'number': return '<span class="unit-input"><input type="number" min="' + q.min + '" max="' + q.max + '"' + (q.step ? ' step="' + q.step + '"' : '') + ' value="' + E(val ?? '') + '"' + dis + '>' + (q.unit ? '<span>' + E(q.unit) + '</span>' : '') + '</span><small class="hint">Between ' + q.min + ' and ' + q.max + '</small>';
    case 'date': return '<input type="date" value="' + E(val || '') + '"' + dis + '>';
    case 'yes_no': return '<div class="choice-row">' + ['Yes', 'No'].map(o => '<label><input type="radio" name="' + name + '"' + (val === o ? ' checked' : '') + dis + '> ' + o + '</label>').join('') + '</div>';
    case 'scale': { const out = []; for (let i = q.min; i <= q.max; i++) out.push('<label><input type="radio" name="' + name + '"' + dis + '> ' + i + '</label>'); return '<div class="choice-row">' + out.join('') + '</div>'; }
    case 'single_choice': return q.display === 'radio' ? '<div class="choice-col">' + q.options.map(o => '<label><input type="radio" name="' + name + '"' + (val === o ? ' checked' : '') + dis + '> ' + E(o) + '</label>').join('') + '</div>' : '<select' + dis + '><option value="">Choose…</option>' + q.options.map(o => '<option' + (val === o ? ' selected' : '') + '>' + E(o) + '</option>').join('') + '</select>';
    case 'multi_choice': return '<div class="choice-col">' + q.options.map(o => '<label><input type="checkbox"' + ((val || []).includes(o) ? ' checked' : '') + dis + '> ' + E(o) + '</label>').join('') + '</div>';
    case 'file': return '<input type="file"' + (q.multiple ? ' multiple' : '') + dis + '>';
    case 'eligibility': {
      const rows = eligRows(p, q), v = val?.rows || {};
      return countsOnly + '<p class="period-line">' + i15(I.calendar) + ' ' + E(periodText(p.scope)) + (q.mode === 'funnel' ? ' · each row counts patients who meet it and every row above it' : ' · count each criterion on its own') + '</p><table class="answer-table elig"><thead><tr><th></th><th>Criterion</th><th class="num">Patients</th><th></th></tr></thead><tbody>' +
        rows.map(r => '<tr class="' + (r.final ? 'final' : r.lead ? 'lead' : '') + '"><td class="code">' + (r.code || '') + '</td><td>' + E(r.text) + (r.kind === 'Exclusion' ? '<small class="row-sub">Count the patients who are not excluded</small>' : '') + '</td><td class="num"><input type="number" min="0" aria-label="Patients" value="' + E(v[r.id]?.n ?? '') + '"' + dis + '></td><td>' + rowComment(q.id, r.id, v[r.id]?.comment, dis) + '</td></tr>' + rowCommentBox(q.id, r.id, 4, v[r.id]?.comment, dis)).join('') + '</tbody></table>';
    }
    case 'grid': {
      const rows = gridRows(p, q), v = val?.rows || {};
      return (q.rows_from === 'variables' ? countsOnly : '') + '<div class="scroll"><table class="answer-table grid-q"><thead><tr><th>' + (q.rows_from === 'variables' ? 'Variable' : 'Item') + '</th>' + q.columns.map(c => '<th>' + E(c.text) + (c.required === false ? ' <small class="muted">(optional)</small>' : '') + '</th>').join('') + '<th></th></tr></thead><tbody>' +
        rows.map(r => '<tr><td>' + E(r.text) + ' ' + levelTag(r.level) + (r.def ? '<small class="row-sub">' + E(r.def) + '</small>' : '') + '</td>' + q.columns.map(c => '<td>' + cellInput(c, v[r.id]?.[c.id], dis) + '</td>').join('') + '<td>' + rowComment(q.id, r.id, v[r.id]?.comment, dis) + '</td></tr>' + rowCommentBox(q.id, r.id, q.columns.length + 2, v[r.id]?.comment, dis)).join('') + '</tbody></table></div>';
    }
    case 'budget': {
      const v = val?.lines || {};
      return '<table class="answer-table budget"><thead><tr><th>Line</th><th>Basis</th><th class="num">Amount (' + E(q.currency || 'EUR') + ')</th><th></th></tr></thead><tbody>' +
        q.lines.map(l => '<tr><td>' + E(l.text) + (l.required === false ? ' <small class="muted">(optional)</small>' : '') + '</td><td>' + E(l.basis === 'other' ? l.basis_text || 'Other' : BASIS[l.basis]) + '</td><td class="num"><input type="number" min="0" inputmode="decimal" aria-label="Amount" value="' + E(v[l.id]?.amount ?? '') + '"' + dis + '></td><td>' + rowComment(q.id, l.id, v[l.id]?.comment, dis) + '</td></tr>' + rowCommentBox(q.id, l.id, 4, v[l.id]?.comment, dis)).join('') +
        '</tbody></table>' + (q.site_lines && !ro ? '<div class="budget-add" data-budget-lines="' + q.id + '"></div><button type="button" data-budget-add="' + q.id + '">＋ Add a line</button>' : '');
    }
  }
  return '';
}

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
  const files = panel('Files · ' + allFiles.length, allFiles.length ? table(['File', 'From', ''], allFiles.map(([f, src]) => '<tr><td><a href="#" class="file-chip plain" data-file="' + E(f.name) + '">' + i15(I.file) + '<span>' + E(f.name) + '</span></a></td><td>' + E(src) + '</td><td>' + E(f.size || '') + '</td></tr>')) + '<div class="subhead"><button type="button" data-file="all">' + i15(I.download) + ' Download all</button></div>' : '<p class="pad" style="padding-top:0">No files.</p>');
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
  return panel('Assessment', '<div class="pad" style="padding-top:0">' +
    '<div class="verdict"><div class="crit-name">Overall verdict</div><p class="muted" style="margin:0 0 6px;font-size:13px">' + c.done + ' of ' + c.total + ' required questions answered' + (c.missing.length ? ' · missing: ' + c.missing.map(q => E(q.text)).join('; ') : '') + '</p>' + sel('data-verdict="' + resp.id + '" aria-label="Overall verdict"', vd[0]) + '<textarea class="note-input" rows="2" placeholder="Comment" data-verdict-note="' + resp.id + '">' + E(vd[1]) + '</textarea>' + (vd[2] ? meta(vd[2], vd[3]) : '') + '</div>' +
    (crits(p).length ? crits(p).map(cr => { const [rt, note, by, d] = a[cr.id] || ['', '', '', '']; return '<div class="crit"><div class="crit-name">' + E(cr.text) + '</div>' + sel('data-rate="' + resp.id + '|' + cr.id + '" aria-label="Rating for ' + E(cr.text) + '"', rt) + '<textarea class="note-input" rows="2" placeholder="Comment" data-rate-note="' + resp.id + '|' + cr.id + '">' + E(note) + '</textarea>' + (by ? meta(by, d, A[by] ? 'draft' : '') : '') + '</div>'; }).join('') : '<p class="muted">Add assessment criteria in Scope.</p>') +
    '<p style="margin:14px 0 0"><button type="button" class="text-link" data-handoff-kind="assess">' + i15(I.spark) + ' Ask an assistant to draft ratings</button></p></div>');
}

/* ---------- Assessment ---------- */
function renderAssessment(p) {
  const head = title('Assessment', p.selection || !submitted(p).length ? '' : '<button class="primary" data-select>Record selection</button>');
  if (!submitted(p).length) return head + '<section class="panel empty-panel"><div><h2>Nothing to assess yet</h2><p>Once sites respond, their indicators appear here and you rate them against the scope’s assessment criteria from the response page.</p></div></section>';
  if (!Q(p, S.atQ)) S.atQ = p.questionnaires.find(fq => submitted(p, fq.id).length).id;
  const toggle = '<div class="view-toggle"><div class="segmented" role="group" aria-label="View"><button type="button" data-atab="Table" aria-pressed="' + (S.atab === 'Table') + '">Table</button><button type="button" data-atab="Custom views" aria-pressed="' + (S.atab === 'Custom views') + '">Custom views' + (p.views.length ? ' · ' + p.views.length : '') + '</button></div></div>';
  const f = S.af, opt = (k, label, vals, attr = 'data-af') => '<label style="--control-width: 160px;">' + label + '<select ' + attr + '="' + k + '">' + (k === 'fq' ? '' : '<option value="">All</option>') + vals.map(([v, l]) => '<option value="' + E(v) + '"' + ((k === 'fq' ? S.atQ : f[k]) === v ? ' selected' : '') + '>' + E(l) + '</option>').join('') + '</select></label>';
  const pair = a => a.map(x => [x, x]);
  const filters = '<div class="filters adaptive-bar"><div class="filter-line">' + (p.questionnaires.length > 1 ? opt('fq', 'Questionnaire', p.questionnaires.filter(r => r.recipients.length).map(r => [r.id, r.title])) : '') +
    opt('segment', 'Stage', pair(SEGMENTS.filter(sg => submitted(p).some(r => stageOf(p, V(p, r.siteId)) === sg)))) + opt('show', 'Assessment', [['complete', 'Fully assessed'], ['open', 'Not fully assessed']]) + opt('verdict', 'Overall verdict', pair([...RATINGS, 'Not assessed'])) + '<button type="button" data-af-reset>Reset</button><button type="button" data-acols>' + i15(I.settings) + ' Columns' + (S.ahide.length ? ' · ' + S.ahide.length + ' removed' : '') + '</button></div></div>';
  return head + (p.selection ? selectionPanel(p) : panel('Projection', projectionPanel(p), 'proj-panel')) + toggle + (S.atab === 'Table' ? filters + assessmentTable(p) : renderViews(p));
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
  return {id: 'q:' + q.id, label: '<span class="qlab" title="' + E(q.text) + '">Q' + n + ' · ' + E(q.text) + '</span>', sub, cell: i => { const c = cell(i); return (c ? c + rankTag(vals, i, dir) : '<small class="muted">No answer</small>') + note(i); }};
}
const TYPE_LABEL = {short_text: 'Text', long_text: 'Text', number: 'Number', scale: 'Scale', date: 'Date', single_choice: 'Choice', multi_choice: 'Choices', yes_no: 'Yes or no', file: 'Files', eligibility: 'Patients per criterion', grid: 'Grid', budget: 'Budget'};
// Sites as rows, with the stage beside the name; every question as a column, grouped by section; groups open and close.
function assessmentTable(p) {
  const fq = Q(p, S.atQ), f = S.af;
  const subs = submitted(p, fq.id).filter(s => (!f.segment || stageOf(p, V(p, s.siteId)) === f.segment) && (!f.show || (f.show === 'complete') === !needsAssessing(p, s)) && (!f.verdict || (verdictOf(p, s)?.[0] || 'Not assessed') === f.verdict));
  if (!subs.length) return '<section class="panel"><p class="pad">' + (submitted(p, fq.id).length ? 'No responses match these filters.' : 'No responses to this questionnaire yet.') + '</p></section>';
  const groups = assessGroups(p, fq, subs), hidden = S.ahide;
  const shown = groups.map(g => { const cols = g.cols.filter(c => !hidden.includes(c.id)); return {...g, cols, open: !!S.agroups[g.id]}; }).filter(g => g.cols.length);
  const span = g => g.open ? g.cols.length : 1;
  const gh = shown.map(g => '<th class="ghead gstart" colspan="' + span(g) + '"><button type="button" class="group-toggle" data-agroup="' + g.id + '" aria-expanded="' + g.open + '" title="' + (g.open ? 'Close ' : 'Open ') + E(g.name) + '">' + i15(g.open ? I.minus : I.plus) + '<span>' + E(g.name) + '</span><small>' + g.cols.length + '</small></button></th>').join('');
  const ch = shown.map(g => g.open ? g.cols.map((c, k) => '<th class="' + (k ? '' : 'gstart') + (c.edit ? ' ecol' : '') + '">' + c.label + (c.sub ? '<small class="row-sub">' + c.sub + '</small>' : '') + '</th>').join('') : '<th class="gstart shut"><small class="row-sub">' + E(g.shutLabel) + '</small></th>').join('');
  const rows = subs.map((s, i) => { const v = V(p, s.siteId);
    return '<tr' + (s.siteId === S.atHighlight ? ' class="hl"' : '') + '><th scope="row" class="c-site">' + siteName(p, s.siteId) + '<small class="row-sub">' + E(v.loc) + '</small><button type="button" class="mini-btn" data-open-resp="' + s.siteId + '">' + i15(I.responses) + ' View response</button></th>' +
      '<td class="c-stage">' + segSelect(p, v, 'data-segment') + '</td>' +
      shown.map(g => g.open ? g.cols.map((c, k) => '<td class="' + (k ? '' : 'gstart') + (c.edit ? ' ecol' : '') + '">' + c.cell(i) + '</td>').join('') : '<td class="gstart shut">' + g.shut(i) + '</td>').join('') + '</tr>'; }).join('');
  const nHidden = groups.flatMap(g => g.cols).filter(c => hidden.includes(c.id)).length;
  return '<section class="panel asm-panel" style="margin-top:0"><div class="scroll" data-keep-scroll="asm"><table class="asm"><thead><tr><th rowspan="2" class="corner c-site">Site</th><th rowspan="2" class="corner c-stage">Stage</th>' + gh + '</tr><tr>' + ch + '</tr></thead><tbody>' + rows + '</tbody></table></div><p class="pad muted" style="font-size:12px;margin:0">' + (nHidden ? plural(nHidden, 'column') + ' removed · ' + link('Show all columns', 'data-acols-all') + ' · ' : '') + 'Highest, Lowest and the 25% and 50% bands are worked out from the answers given, for any answer that is a quantity; green marks the better end where one is known. Ratings drafted by an assistant are marked draft until a person changes them.</p></section>';
}
// Column groups: the assessment (editable), the calculated indicators, then one group per questionnaire section.
function assessGroups(p, fq, subs) {
  const ind = subs.map(s => indicators(p, s));
  const numCol = (id, label, sub, get, fmt, dir) => { const vals = ind.map(get); if (!vals.some(x => x != null)) return null; return {id: 'i:' + id, label, sub, cell: i => vals[i] == null ? '<small class="muted">—</small>' : '<span class="num">' + fmt(vals[i]) + '</span>' + rankTag(vals, i, dir)}; };
  const sel = (attr, val, lab) => '<select class="mark ' + (val ? 'mark-' + val.split(' ')[0] : 'mark-none') + '" ' + attr + ' aria-label="' + E(lab) + '"><option value="">Not assessed</option>' + RATINGS.map(x => '<option' + (x === val ? ' selected' : '') + '>' + x + '</option>').join('') + '</select>';
  const editCell = (selAttr, noteAttr, lab, [rt, note, by, d], draft) => sel(selAttr, rt, lab) + '<textarea class="note-input cell-input" rows="2" placeholder="Comment" ' + noteAttr + ' aria-label="Comment on ' + E(lab) + '">' + E(note || '') + '</textarea>' + (by ? meta(by, d, draft) : '');
  const assess = [...crits(p).map(c => ({id: 'c:' + c.id, label: E(c.text), sub: 'Rating', edit: true, cell: i => { const r = assessOf(p, subs[i])[c.id] || []; return editCell('data-rate="' + subs[i].id + '|' + c.id + '"', 'data-rate-note="' + subs[i].id + '|' + c.id + '"', c.text, r, A[r[2]] ? 'draft' : ''); }})),
    {id: 'verdict', label: 'Overall verdict', sub: '', edit: true, cell: i => editCell('data-verdict="' + subs[i].id + '"', 'data-verdict-note="' + subs[i].id + '"', 'Overall verdict', verdictOf(p, subs[i]) || [])}];
  const indicatorsCols = [
    {id: 'i:completion', label: 'Completion', sub: 'Required questions', cell: i => { const c = completion(p, subs[i]); return c.done + ' of ' + c.total + (c.missing.length ? '<small class="row-sub">Missing: ' + c.missing.map(q => E(q.text)).join('; ') + '</small>' : ''); }},
    numCol('eligible', 'Eligible patients', 'Meeting all criteria, ' + periodShort(p.scope), x => x.eligible, num, 'max'),
    numCol('enrolment', 'Enrolment', 'Patients a month, the site’s estimate', x => x.enrolment_rate, num, 'max'),
    numCol('screen', 'Screen failure', 'Expected, %', x => x.screen_failure, x => x + '%', 'min'),
    numCol('start', 'Weeks to start', 'From the final protocol', x => x.startup_weeks, String, 'min'),
    numCol('facilities', 'Required facilities on site', 'From the facilities grid', x => x.facilities?.met, String, 'max'),
    {id: 'i:checked', label: 'Requirements checked', sub: 'On Sites, by your team', cell: i => { const q = qualSummary(p, V(p, subs[i].siteId)); return 'Required ' + q.met + ' of ' + q.total + ' met' + (q.part ? '<small class="row-sub">' + q.part + ' partly</small>' : ''); }},
    numCol('oneoff', 'Budget, one-off', 'Start-up and other one-off lines', x => x.budget?.one_off, money, 'min'),
    numCol('perpatient', 'Budget, per patient', '', x => x.budget?.per_patient, money, 'min')].filter(Boolean);
  let n = 0;
  const sections = fq.sections.map(sec => ({id: 's:' + sec.id, name: sec.name, cols: sec.questions.map(q => questionColumn(p, q, ++n, subs)), shutLabel: 'Answered', shut: i => { const qs = sec.questions, d = qs.filter(q => isAnswered(q, subs[i])).length; return d + ' of ' + qs.length + (subs[i].comments && qs.some(q => subs[i].comments[q.id]) ? ' <span class="cell-comment" title="Has comments">' + i15(I.comment) + '</span>' : ''); }}));
  return [{id: 'assess', name: 'Assessment', cols: assess, shutLabel: 'Overall verdict', shut: i => ratingTag((verdictOf(p, subs[i]) || [])[0]) || '<small class="muted">Not assessed</small>'},
    {id: 'ind', name: 'Indicators', cols: indicatorsCols, shutLabel: 'Eligible patients', shut: i => ind[i].eligible != null ? '<span class="num">' + num(ind[i].eligible) + '</span> ' + periodShort(p.scope) : '<small class="muted">—</small>'}, ...sections];
}
// Choose the columns of the assessment table.
function columnsDrawer() {
  const p = P(), fq = Q(p, S.atQ), groups = assessGroups(p, fq, submitted(p, fq.id));
  drawer('Columns', '<p style="font-size:14px">Untick a column to remove it from the table. Open or close a whole group from its heading in the table.</p>' +
    groups.map(g => '<fieldset class="col-group"><legend>' + E(g.name) + '</legend>' + g.cols.map(c => '<label class="toggle"><input type="checkbox" data-acol="' + E(c.id) + '"' + (S.ahide.includes(c.id) ? '' : ' checked') + '> ' + c.label + '</label>').join('') + '</fieldset>').join(''),
    '<button type="button" data-acols-all>Show all columns</button><button type="button" class="primary" data-close>Done</button>');
}
function selectionPanel(p) {
  const s = p.selection, group = sg => p.sites.filter(v => v.segment === sg);
  const siteLine = v => { const cl = v.checklist || [], dn = cl.filter(c => c[1]).length, n = s.notices[v.id]; return '<div class="sel-site">' + segDot(v.segment) + siteName(p, v.id) + '<small class="muted">' + E(v.loc) + (cl.length ? ' · checklist ' + dn + ' of ' + cl.length : '') + '</small><span class="sel-notice">' + (n ? (n[1] ? tag(n[0] + ' notice sent ' + day(n[1]), 'good') : link('Send ' + n[0].toLowerCase() + ' notice', 'data-send-notice="' + v.id + '"')) : '') + '</span></div>'; };
  return '<section class="panel award"><div class="pad"><div class="line"><h2>' + icon(I.select) + ' ' + plural(group('Selected').length, 'site') + ' selected' + (group('Backup').length ? ', ' + group('Backup').length + ' backup' : '') + '</h2>' + tag('Sites selected', 'good') + '</div><dl class="grid3"><div><dt>Decided</dt><dd>' + dayY(s.date) + ' · ' + E(s.approver) + '</dd></div><div><dt>Projection</dt><dd>' + (() => { const x = projection(p, ['Selected']); return num(x.eligible) + ' eligible ' + periodShort(p.scope) + ' against a target of ' + p.scope.design.target; })() + '</dd></div><div><dt>Not selected</dt><dd>' + (group('Not selected').map(v => E(v.name) + (s.notices[v.id] && !s.notices[v.id][1] ? ' · ' + link('Send notice', 'data-send-notice="' + v.id + '"') : '')).join('<br>') || '—') + '</dd></div></dl><p style="margin-top:12px"><strong>Rationale.</strong> ' + E(s.rationale) + '</p></div>' +
    '<h2 style="border-top:1px solid #e1e6ec">Selected and backup sites</h2><div class="pad" style="padding-top:0">' + [...group('Selected'), ...group('Backup')].map(siteLine).join('') + '<p class="muted" style="font-size:13px;margin:10px 0 0">Feasibility ends here. Files and a checklist for each site, such as contracts and approvals, are kept in its site panel.</p></div></section>';
}
function renderViews(p) {
  if (S.viewId) {
    const v = p.views.find(x => x.id === S.viewId);
    return '<div style="margin:0 0 12px"><button class="link crumb" data-view-back>All custom views</button><h2 style="font-size:20px;margin:0">' + E(v.title) + '</h2>' + meta(v.by, v.date, 'live data') + '</div>' + panel('', '<div class="view-frame">' + viewBody(p, v) + '</div>');
  }
  const cols = 'grid-template-columns: minmax(240px, 2fr) 110px minmax(160px, 1fr);';
  return list(cols, ['View', 'Type', 'Created'], p.views.map(v => row(cols, ['<button type="button" class="item-link" data-open-view="' + v.id + '">' + E(v.title) + '</button><small class="row-sub">' + E(v.summary) + '</small>', E(v.kind), meta(v.by, v.date)])), 600) +
    '<section class="panel" style="margin-top:16px"><div class="pad"><p style="margin:0 0 10px;font-size:14px">Ask an assistant for any view of this project, such as an enrolment projection, a CDA tracker, a variable completeness heat map or a budget comparison, and save it here.</p>' + assistants('Create with', 'view') + '</div></section>';
}
function viewBody(p, v) {
  const subs = submitted(p);
  if (v.id === 'v1') { const max = Math.max(...subs.map(s => indicators(p, s).eligible || 0)); return '<h3 style="margin:8px 0 6px">Eligible patients a year</h3>' + subs.map(s => { const x = indicators(p, s); return '<div class="hbar"><span>' + E(V(p, s.siteId).name) + '</span><span class="track2"><i style="--c:#3354ac;width:' + ((x.eligible || 0) / max * 100) + '%"></i></span><span style="text-align:right">' + num(x.eligible) + '</span></div>'; }).join('') + '<h3 style="margin:18px 0 6px">Realistic randomisations a month</h3>' + subs.map(s => { const x = indicators(p, s); return '<div class="hbar"><span>' + E(V(p, s.siteId).name) + '</span><span class="track2"><i style="--c:#2f8a64;width:' + ((x.enrolment_rate || 0) / 2 * 100) + '%"></i></span><span style="text-align:right">' + num(x.enrolment_rate) + '</span></div>'; }).join(''); }
  if (v.id === 'v4') {
    // Assumptions from the scope, not answers: half of eligible patients agree; the site's screen failure, or 35%.
    const rows = subs.map(s => { const x = indicators(p, s), sf = x.screen_failure != null ? +x.screen_failure : 35, r = x.eligible != null ? x.eligible * .5 * (1 - sf / 100) : null; return [s, x, sf, r]; });
    const tot = rows.reduce((n, r) => n + (r[3] || 0), 0), target = p.scope.design.target;
    return '<p class="muted" style="font-size:14px">Assumptions, from the scope: half of eligible patients agree to take part; screen failure is the site’s own estimate, or 35% where it gave none. These are not the sites’ answers, so they are kept out of the projection on Assessment.</p>' +
      table(['Site', 'Eligible a year', 'Agree (50%)', 'Screen failure', 'Randomised a year'], rows.map(([s, x, sf, r]) => '<tr><td>' + E(V(p, s.siteId).name) + '</td><td class="num">' + num(x.eligible) + '</td><td class="num">' + num(x.eligible != null ? x.eligible * .5 : null) + '</td><td class="num">' + sf + '%' + (x.screen_failure == null ? ' <small class="muted">assumed</small>' : '') + '</td><td class="num"><strong>' + num(r) + '</strong></td></tr>').concat('<tr class="total"><td>All responding sites</td><td></td><td></td><td></td><td class="num"><strong>' + num(tot) + '</strong></td></tr>')) +
      '<p style="font-size:14px;margin:12px 0 0">At ' + num(tot) + ' a year, the target of ' + target + ' takes about ' + (tot ? plural(Math.ceil(target / tot * 12), 'month') : '—') + '.</p>';
  }
  if (v.id === 'v2') return table(['Site', 'Status', 'Sent', 'Downloaded', 'Returned', 'Final'], p.questionnaires.flatMap(fq => fq.recipients.filter(() => fq.cda).map(rec => { const c = rec.cda || {}, st = cdaStatus(fq, rec); return '<tr><td>' + E(V(p, rec.siteId).name) + '</td><td>' + (rec.declined ? tag('Site declined', 'risk') : tag(st, CDA_CLS[st])) + '</td><td>' + day(rec.sent) + '</td><td>' + day(c.downloaded) + '</td><td>' + (c.returned ? day(c.returned.date) + '<small class="row-sub">' + E(c.returned.by) + '</small>' : '—') + '</td><td>' + (c.final ? day(c.final.date) + '<small class="row-sub">' + E(c.final.by) + (c.final.note ? ' · ' + E(c.final.note) : '') + '</small>' : '—') + '</td></tr>'; })));
  const fq = p.questionnaires[0], grid = allQs(fq).find(q => q.type === 'grid' && q.rows_from === 'facilities');
  return table(['Site', 'Facility', 'Answer', 'Details'], subs.flatMap(s => p.scope.facilities.filter(f => f.level === 'Required').map(f => [s, f, s.answers[grid.id]?.rows?.[f.id]]).filter(([, , a]) => a && a.av !== 'On site').map(([s, f, a]) => '<tr><td>' + E(V(p, s.siteId).name) + '</td><td>' + E(f.text) + '</td><td>' + tag(a.av, a.av === 'Not available' ? 'risk' : 'warn') + '</td><td>' + E(a.dt || '—') + '</td></tr>')));
}
