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
const fileChips = (files, locked) => (files || []).length ? '<div class="files">' + files.map(f => (locked?.(f) ? '<span class="file-chip locked" title="Available once the CDA is final">' + i15(I.lock) + '<span>' + E(f.name) + '</span><small>After CDA</small></span>' : '<a class="file-chip" href="#" data-file="' + E(f.name) + '">' + i15(I.file) + '<span>' + E(f.name) + '</span><small>' + E(f.size || '') + '</small></a>')).join('') + '</div>' : '';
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
const assistantButton = (name, verb, kind) => '<button type="button" class="assistant-link" data-handoff="' + name + '" data-kind="' + E(kind || '') + '">' + (A[name] || '') + '<span>' + E(verb) + ' ' + name + '</span></button>';
const assistants = (verb, kind) => '<div class="assistant-actions">' + assistantButton('ChatGPT', verb, kind) + assistantButton('Claude', verb, kind) + '</div>';
const panel = (heading, body, cls = '') => '<section class="panel' + (cls ? ' ' + cls : '') + '">' + (heading ? '<h2>' + heading + '</h2>' : '') + body + '</section>';
const table = (heads, rows, cls = '') => '<div class="scroll"><table' + (cls ? ' class="' + cls + '"' : '') + '><thead><tr>' + heads.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
const intel = html => '<div class="intel-app root combined-workspace combined-extension-surface project-scope">' + html + '</div>';
const list = (cols, heads, rows, min, cls) => intel('<div class="SiteAgentWorkspace_tableViewport combined-entity-viewport' + (cls ? ' ' + cls : '') + '" tabindex="0" style="margin-top:0"><div class="SiteAgentWorkspace_tableCanvas combined-entity-canvas" style="min-width:' + min + 'px;--combined-table-width:' + min + 'px"><div class="SiteAgentWorkspace_listHeader combined-entity-header" style="' + cols + '">' + heads.map(h => '<span>' + h + '</span>').join('') + '</div><div class="SiteAgentWorkspace_resultList">' + (rows.join('') || '<p class="pad">Nothing matches.</p>') + '</div></div></div>');
const row = (cols, cells, cls = '') => '<article class="SiteAgentWorkspace_resultRow combined-entity-row ' + cls + '" style="' + cols + '">' + cells.map(c => '<div class="cell">' + c + '</div>').join('') + '</article>';
const siteName = (p, id) => '<button type="button" class="site-link" data-site="' + id + '">' + E(V(p, id).name) + '</button>';
const title = (h, actions = '', sub = '', crumb = '') => '<div class="title"><div>' + (crumb || '<small class="title-project">' + E(P().name) + '</small>') + '<h1>' + h + (P().example ? '<small class="example-label">Example data</small>' : '') + '</h1>' + (sub ? '<small class="title-sub">' + sub + '</small>' : '') + '</div><div class="title-actions">' + actions + '</div></div>';
const teamNames = () => (teamPlan() ? D.team : D.team.slice(0, 1)).map(m => m.name);
const ownerInput = (attrs, value) => '<input list="team-list" ' + attrs + ' value="' + E(value) + '" placeholder="Choose a team member or type a name"><datalist id="team-list">' + teamNames().map(n => '<option value="' + E(n) + '">').join('') + '</datalist>';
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
    '<small class="row-sub">Sent ' + day(s.rec.sent) + (['Closed', 'Deactivated'].includes(s.label) ? '' : (s.rec.opened ? ' · opened ' + day(s.rec.opened) : ' · not opened') + ' · deadline ' + day(expiry(s.fq, s.rec)) + (own ? ' (extended)' : '')) + '</small>' + (s.label === 'Response received' ? doneTag(v.id) : state ? tag(state[0], state[1]) : '');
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
function estimateCell(p, v) {
  const resp = respOf(p, v.id);
  if (!resp?.submitted) return '<small class="muted">—</small>';
  const i = indicators(p, resp), parts = [i.enrolment_rate != null ? num(i.enrolment_rate) + ' a month' : '', i.screen_failure != null ? i.screen_failure + '% screen failure' : '', i.startup_weeks != null ? i.startup_weeks + ' weeks to start' : ''].filter(Boolean);
  return '<span class="estimate"><strong>' + num(i.eligible) + '</strong> eligible ' + periodShort(p.scope) + '</span>' + (parts.length ? '<small class="row-sub">' + parts.join(' · ') + '</small>' : '');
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
  const root = $('#pipeline-header').shadowRoot; if (!root) return;
  const nav = root.querySelector('.assistant-actions'), tg = root.querySelector('.rail-toggle');
  if (tg) { tg.hidden = S.surface === 'supplier'; setRail(railHidden()); tg.onclick = () => setRail(!railHidden(), true); }
  const c = contact(SUP, V(SUP, SUP_SITE).contacts[0].id);
  nav.innerHTML = S.surface === 'supplier'
    ? (S.sup.step === 'signin' ? '' : '<span style="color:#d8e6dd;font-size:14px">' + E(c.name) + ' · ' + E(c.site.name) + '</span><button type="button" class="assistant-link" data-sup-colleague>Add a colleague</button><button type="button" class="assistant-link" data-sup-signout>Sign out</button>')
    : ['ChatGPT', 'Claude'].map(n => '<a class="assistant-link" href="#" data-handoff="' + n + '">' + (A[n] || '') + '<span>Open in ' + n + '</span></a>').join('');
  nav.onclick = e => {
    const b = e.target.closest('[data-handoff],[data-sup-signout],[data-sup-colleague]'); if (!b) return; e.preventDefault();
    if (b.dataset.supSignout != null) { S.sup.step = 'signin'; render(); } else if (b.dataset.supColleague != null) colleagueDrawer(); else handoff(b.dataset.handoff, '');
  };
}
function renderRail() {
  const on = k => S.view === k || (k === 'sites' && S.view === 'responses');
  const btn = (k, t) => '<button data-tab="' + t + '" data-nav="' + k + '" class="' + (on(k) ? 'active' : '') + '" aria-label="' + t + '" title="' + t + '">' + icon(I[k]) + '<span>' + (k === 'questionnaires' ? 'FQs' : t) + '</span></button>';
  $('#rail').innerHTML = '<nav class="rail-nav" aria-label="Workspace tabs">' + btn('projects', 'Projects') + '<div class="rail-sep"></div>' + PAGES.map(([k, t]) => btn(k, t)).join('') + '</nav>' +
    btn('settings', 'Settings') + '<div class="sidebar-identity" title="' + E(D.user.email) + '"><span class="account-initials" aria-hidden="true">' + D.user.initials + '</span><small>' + E(D.user.email) + '</small></div>';
}

/* ---------- Projects ---------- */
function renderProjects() {
  const cols = 'grid-template-columns: minmax(280px, 2.4fr) 130px 90px minmax(150px, 1fr) minmax(140px, 1fr);';
  const rows = D.projects.map(p => { const recs = p.questionnaires.reduce((n, r) => n + r.recipients.length, 0); return row(cols, ['<button type="button" class="item-link" data-open-project="' + p.id + '">' + E(p.name) + '</button><small class="row-sub">' + E(p.description) + '</small>', tag(p.status, projCls[p.status]), String(p.sites.length || '—'), recs ? submitted(p).length + ' of ' + recs + ' received' : '—', meta(p.owner)], p.id === S.projectId ? 'current' : ''); });
  return '<div class="title"><div><h1>Projects</h1><small class="title-sub">One project for each feasibility: a pre-screen or a full feasibility for one study.</small></div><div class="title-actions"><button class="primary" data-new-project>＋ New project</button></div></div>' + list(cols, ['Project', 'Status', 'Sites', 'Responses', 'Owner'], rows, 900);
}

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
  return title(E(p.name), tag(p.status, projCls[p.status]) + (p.selection ? '' : '<button class="primary" data-new-questionnaire>＋ New questionnaire</button>'), E(p.description), ' ') +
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
    panel('Project', '<div class="pad" style="padding-top:0"><label class="field">Owner and contact for sites' + ownerInput('data-owner', p.owner) + '</label><small class="muted">' + (teamPlan() ? 'Pick a team member or type any name.' : 'Invite team members with Premium in Settings › Billing, or type any name.') + '</small><dl class="details" style="padding:12px 0 0!important"><dt>Status</dt><dd>' + tag(p.status, projCls[p.status]) + '</dd><dt>Created</dt><dd>' + dayY(p.created) + '</dd></dl></div>');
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
  const cols = 'grid-template-columns: 48px 240px 150px 240px 220px 170px 200px 230px 210px 190px 250px;';
  const rows = p.sites.filter(match).sort((a, b) => a.rank - b.rank).map(v => row(cols, ['<span class="combined-rank">' + v.rank + '</span>', siteName(p, v.id) + '<small class="row-sub">' + E(v.loc) + ' · ' + E(v.pi) + '</small>' + (v.suggested ? '<small class="row-sub"><span class="tag ai">Suggested by ' + E(v.suggested.by) + '</span></small>' : ''),
    segSelect(p, v, 'data-segment'), latestCell(p, v), actionsCell(p, v), cdaCell(p, v), qualCell(p, v), fqCell(p, v), responseCell(p, v), estimateCell(p, v), assessCell(p, v)]));
  return head + filters + list(cols, ['Rank', 'Site', 'Stage', 'Latest update', 'Actions', 'CDA', 'Requirements', 'Questionnaire', 'Response', 'Estimate', 'Assessment'], rows, 2200, 'site-table') +
    '<p class="muted small-note">Scroll sideways for CDA, requirements, questionnaire, response, estimate and assessment; rank and site stay in view. Requirements are the scope’s facilities and site qualifications.</p>';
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
    '<label class="file-btn">' + i15(I.upload) + ' Upload a signed copy<input type="file" hidden data-cda-upload="' + v.id + '"></label></div><small class="muted">Only a person on your team can mark a CDA final; assistants cannot.</small>';
}
function siteDrawer(sid) {
  const p = P(), v = V(p, sid), s = reqStatus(p, sid);
  const fitRows = reqs(p).map(q => { const [val, src] = v.fit?.[q.id] || ['Unknown', '']; return '<div class="assess-row"><span>' + E(q.text) + ' ' + levelTag(q.level) + '<small class="row-sub">' + (src ? E(src) : 'No source yet') + '</small></span><select class="mark mark-' + val.split(' ')[0] + '" data-fit="' + sid + ':' + q.id + '" aria-label="Requirement">' + FIT.map(x => '<option' + (x === val ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></div>'; }).join('');
  const progress = '<div class="progress-grid"><span class="label">Latest update</span><span>' + latestCell(p, v) + '</span><span class="label">Actions</span><span>' + actionsCell(p, v) + '</span>' +
    '<span class="label">Questionnaire</span><span>' + fqCell(p, v) + (isOpen(s) ? '<small class="row-sub">' + (nextReminder(p, s.fq, s.rec) ? 'Next automatic reminder ' + day(nextReminder(p, s.fq, s.rec)) + ' · ' : '') + link(s.label === 'Past deadline' ? 'Extend deadline' : 'Change deadline for this site', 'data-extend="' + s.fq.id + '|' + v.id + '"') + '</small>' : '') + '</span><span class="label">Response</span><span>' + responseCell(p, v) + '</span><span class="label">Estimate</span><span>' + estimateCell(p, v) + '</span><span class="label">Assessment</span><span>' + assessCell(p, v) + '</span></div>';
  const comments = (v.comments || []).map(c => '<div class="note-entry">' + meta(c.by, c.date) + '<p>' + E(c.text) + '</p></div>').join('') || '<p class="muted" style="font-size:14px">No comments yet.</p>';
  const logKind = k => ({Scheduled: 'meeting', Meeting: 'meeting', Sent: 'questionnaire', Received: 'response'}[k] || (KIND[String(k).toLowerCase()] ? String(k).toLowerCase() : 'note'));
  const log = [...events(p, sid).map(([d, k, t]) => [d, k, t, '']), ...(v.log || []).map(l => [l.date, logKind(l.kind), l.text, l.by])].sort((a, b) => b[0].localeCompare(a[0]));
  const logRows = log.map(([d, k, t, by]) => '<div class="log-row' + (d > D.today ? ' future' : '') + '"><span class="log-date">' + dayY(d) + '</span><span class="latest">' + kindIcon(k, 'sm') + '<span>' + (d > D.today ? tag('Scheduled', 'info') + ' ' : '') + E(t) + (by ? ' ' + meta(by) : '') + '</span></span></div>').join('');
  const done = (v.checklist || []).filter(c => c[1]).length;
  const material = '<p class="muted" style="font-size:13px;margin:0 0 8px">Kept on the site for anything before or after selection: visit reports, budgets, contract drafts. Never shown to the site.</p>' +
    ((v.files || []).length ? '<div class="site-files">' + v.files.map(f => '<div class="site-file">' + fileChips([f]) + meta(f.by, f.date) + '</div>').join('') + '</div>' : '') +
    '<label class="file-btn">' + i15(I.upload) + ' Add files<input type="file" multiple hidden data-site-file="' + sid + '"></label>' +
    '<h3 class="sub-h" style="margin-top:14px">Checklist' + ((v.checklist || []).length ? ' · ' + done + ' of ' + v.checklist.length + ' done' : '') + '</h3><div class="checklist">' + (v.checklist || []).map(([t, dn, dt], i) => '<label><input type="checkbox" data-check="' + sid + ':' + i + '"' + (dn ? ' checked' : '') + '>' + E(t) + '<small>' + (dt ? day(dt) : '') + '</small></label>').join('') + '</div><div class="inline-add"><input placeholder="e.g. Site initiation visit" id="new-check"><button type="button" data-check-add="' + sid + '">Add</button></div>';
  drawer(E(v.name), (v.suggested ? '<div class="banner info"><span>' + E(v.suggested.by) + ' suggested this site on ' + day(v.suggested.date) + '. Sources: ' + v.suggested.sources.map(E).join('; ') + '. Check them before you keep it.</span><span class="example-actions"><button type="button" class="primary" data-accept="' + sid + '">Keep</button><button type="button" data-dismiss="' + sid + '">Remove</button></span></div>' : '') +
    '<p class="muted" style="margin:0 0 14px">' + E(v.dept) + ' · ' + E(v.loc) + ' · Investigator ' + E(v.pi) + '</p><div class="risk-summary">' + progress + '</div>' +
    '<label class="field">Stage' + segSelect(p, v, 'data-segment') + '</label>' +
    '<details open><summary>CDA</summary>' + cdaSection(p, v) + '</details>' +
    '<details open><summary>Requirements</summary><p class="muted" style="font-size:13px;margin:0 0 6px">The scope’s facilities and site qualifications, checked from answers, visits or sources.' + (v.qualDone ? ' All checked by ' + E(v.qualDone.by) + ' on ' + day(v.qualDone.date) + '.' : '') + '</p>' + fitRows + '</details>' +
    '<details open><summary>Contacts · ' + v.contacts.length + '</summary>' + (v.contacts.map(c => '<div class="contact-line"><span>' + E(c.name) + '<small>' + E(c.title) + (c.addedBy ? ' · added by ' + E(c.addedBy) : '') + '</small></span><span>' + E(c.email) + '</span></div>').join('') || '<p class="muted" style="font-size:14px">No contacts yet.</p>') + '<div class="inline-add"><button type="button" data-add-contact="' + sid + '">＋ Add contact</button></div><small class="muted">Site contacts can also add colleagues from the site page; you are told when they do.</small></details>' +
    '<details open><summary>Files and checklist</summary>' + material + '</details>' +
    '<details open><summary>Comments</summary>' + comments + '<div class="inline-add"><input placeholder="Add a comment" id="new-comment"><button type="button" data-comment="' + sid + '">Add</button></div></details>' +
    '<details open><summary>Communication log</summary>' + (logRows || '<p class="muted">Nothing yet.</p>') + '<div class="inline-add log-add"><input type="date" id="log-date" value="' + D.today + '" aria-label="Date"><select id="log-kind" aria-label="Kind"><option>Scheduled</option><option>Meeting</option><option>Sent</option><option>Received</option></select><input id="log-text" placeholder="e.g. Site qualification visit"><button type="button" data-log="' + sid + '">Add</button></div></details>', '');
}
