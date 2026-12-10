/* ---------- Settings: the same sections, markup and icons as TrialAgents Pipeline ---------- */
const SETTINGS = ['Personal', 'App', 'Team', 'Logs', 'Billing', 'Notifications', 'Support'];
const SETTINGS_ICONS = {Personal: 'M3 21h18 M6 21V7l6-4 6 4v14 M9 9h1 M14 9h1 M9 13h1 M14 13h1 M10 21v-4h4v4', App: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.7 1.7 0 0 0 .3 1.9l-2.8 2.8a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6h-4a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3L4.2 17a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14v-4a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L7 4.2a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3h4a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3L19.8 7a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1.1v4a1.7 1.7 0 0 0-1.6 1z',
  Team: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3.5 20a5.5 5.5 0 0 1 11 0 M16 5.5a3 3 0 0 1 0 5.8 M18 20a5 5 0 0 0-3.2-4.7', Logs: 'M3 12h4l2-7 4 14 2-7h6', Billing: 'M3 5h18v14H3z M3 10h18 M7 15h3',
  Notifications: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4', Support: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.5 9a2.7 2.7 0 0 1 5.2 1c0 2-2.7 2.2-2.7 4 M12 18h.01'};
const field = (label, input) => '<label class="field">' + label + input + '</label>';
const opts = (arr, v) => arr.map(([k, l]) => '<option value="' + E(k) + '"' + (k === v ? ' selected' : '') + '>' + E(l) + '</option>').join('');
function planCard(pl) {
  const cur = pl.name === D.plan, up = pl.name === 'Premium';
  return '<div class="plan-card' + (cur ? ' current' : '') + (up ? ' featured' : '') + '"><span class="plan-head"><span class="combined-premium-eyebrow">' + E(pl.name) + '</span>' + (cur ? '<span class="tag good">Current plan</span>' : up ? '<span class="tag info">Needed to send</span>' : '') + '</span><strong>' + E(pl.price) + ' <small>/ month</small></strong><p>' + E(pl.note) + '</p><ul>' + pl.features.map(x => '<li>' + icon(I.check) + E(x) + '</li>').join('') + '</ul>' +
    (cur ? '<button type="button" disabled>Your plan</button>' : '<button type="button"' + (up ? ' class="primary"' : '') + ' data-plan="' + pl.name + '">' + (up ? 'Upgrade to ' : 'Switch to ') + pl.name + '</button>') + '</div>';
}
// Audit history, built from the records: who did what, from the app or through an assistant.
const LOG_PAGE = 10;
function auditLog() {
  const out = [], add = (d, by, action, target, details) => d && out.push({d, member: A[by] ? D.user.name : by, source: A[by] ? by : 'App', action, target, details});
  for (const p of D.projects) {
    const from = out.length;
    const vn = id => V(p, id)?.name || id;
    for (const fq of p.questionnaires) for (const rec of fq.recipients) {
      add(rec.sent, D.user.name, rec.resent ? 'Resent questionnaire' : 'Sent questionnaire', fq.title + ' · ' + vn(rec.siteId), {project: p.name, questionnaire: fq.title, site: vn(rec.siteId), deadline: expiry(fq, rec), cda: holdText(fq)});
      add(rec.reminded, D.user.name, 'Sent reminder', fq.title + ' · ' + vn(rec.siteId), {site: vn(rec.siteId)});
      const c = rec.cda || {};
      if (c.returned?.side === 'sponsor') add(c.returned.date, c.returned.by, 'Uploaded signed CDA', vn(rec.siteId), {file: c.returned.file?.name});
      if (c.final) add(c.final.date, c.final.by, 'Marked CDA final', vn(rec.siteId), {note: c.final.note || '', document: c.returned?.file?.name || 'none'});
      if (rec.deactivated) add(rec.deactivated[0], D.user.name, 'Deactivated questionnaire', fq.title + ' · ' + vn(rec.siteId), {site: vn(rec.siteId)});
    }
    for (const fq of p.questionnaires) {
      for (const x of fq.extensions || []) add(x.date, x.by, x.reopened ? 'Reopened questionnaire' : 'Extended deadline', fq.title + (x.sites ? ' · ' + x.sites.map(vn).join(', ') : ''), {from: x.from, to: x.to, emailed: !!x.emailed});
      if (fq.closed) add(fq.closed.date, fq.closed.by, 'Closed questionnaire', fq.title, {withoutAnswer: fq.closed.open || [], emailed: !!fq.closed.emailed});
    }
    for (const sp of p.responses) {
      for (const c of sp.siteQuestions) if (c.a) add(c.aDate, c.aBy, 'Answered site question', vn(sp.siteId), {question: c.q});
      for (const f of sp.followups) add(f.date, f.by, 'Sent follow-up', vn(sp.siteId), {followUp: f.q});
      for (const [cid, a] of Object.entries(p.assessments[sp.id] || {})) if (a[0]) add(a[3], a[2], A[a[2]] ? 'Drafted rating' : 'Rated criterion', vn(sp.siteId) + ' · ' + (p.scope.criteria.find(c => c.id === cid)?.text || cid), {rating: a[0], comment: a[1]});
      const vd = p.verdicts[sp.id]; if (vd?.[0]) add(vd[3], vd[2], 'Gave overall verdict', vn(sp.siteId), {verdict: vd[0], comment: vd[1]});
    }
    for (const n of p.scope.notes) add(n.date, n.by, 'Added internal note', p.name, {note: n.text});
    for (const v of p.sites) { if (v.suggested) add(v.suggested.date, v.suggested.by, 'Suggested site', v.name, {sources: v.suggested.sources}); for (const c of v.comments || []) add(c.date, c.by, 'Commented on site', v.name, {comment: c.text}); }
    if (p.selection) add(p.selection.date, p.owner, 'Recorded selection', p.name, {approver: p.selection.approver, rationale: p.selection.rationale});
    out.slice(from).forEach(e => { e.project = p.name; });
  }
  return out.sort((a, b) => b.d.localeCompare(a.d));
}
function renderSettings() {
  const tab = S.settingsTab, si = d => '<svg aria-hidden="true" fill="none" height="18" viewBox="0 0 24 24" width="18" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="' + d + '"></path></svg>';
  const menu = '<div class="pipeline-settings"><nav class="settings-tabs" aria-label="Settings sections">' + SETTINGS.map(n => '<button type="button" data-settings-section="' + n + '" aria-pressed="' + (tab === n) + '" class="' + (tab === n ? 'active' : '') + '">' + si(SETTINGS_ICONS[n]) + n + '</button>').join('') + '</nav></div>';
  let body = '';
  if (tab === 'Personal' || tab === 'Support') body = '<div class="acct">' + (window.FEASIBILITY_ACCOUNT?.[tab] || '') + '</div>';
  if (tab === 'App') body = panel('Sender name', '<form class="pad gearform" data-save-sender>' + field('Organization name', '<input name="org" data-org-name value="' + E(D.sponsor || '') + '" placeholder="' + E(D.user.name) + '">') + '<p class="muted mail-from" data-from-line>Emails come from <strong>' + E(MAIL().senderName(D.sponsor, D.user.name)) + '</strong> &lt;' + MAIL().ADDRESS + '&gt;. Without an organization name, your name is used.</p><button class="primary">Save sender name</button></form>') + panel('Questionnaire defaults', '<form class="pad gearform" data-save-settings>' + field('Currency', '<select>' + opts(['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'AUD', 'JPY'].map(x => [x, x]), 'EUR') + '</select>') + field('Date format', '<select>' + opts([['short', '23 Nov'], ['dmy', 'DD/MM/YYYY'], ['mdy', 'MM/DD/YYYY'], ['iso', 'YYYY-MM-DD']], 'short') + '</select>') +
      field('Default deadline (weeks after you create a questionnaire)', '<input type="number" min="1" value="3">') + '<p class="muted" style="font-size:13px;margin:-4px 0 12px">Sites without an answer are reminded automatically 1 week and 1 day before the deadline. When it passes, the project owner is notified to close the questionnaire or extend the deadline.</p>' + field('Remind sites about an unreturned CDA after (days)', '<input type="number" min="0" value="7">') + '<button class="primary">Save settings</button></form>') +
    '<div class="assistant-settings-cards">' + ['ChatGPT', 'Claude'].map(n => panel(n, '<div class="pad"><p>Connect to use Feasibility inside ' + n + '. With your permission, ' + n + ' can draft a scope from a synopsis, build questionnaires, find sites with TrialAgents Intel or from your own lists, draft ratings for you to review and save custom views. You approve anything sent to sites; only you can mark a CDA final.</p>' + assistantButton(n, 'Connect to') + '</div>')).join('') + '</div>';
  if (tab === 'Team') {
    const invite = teamPlan() ? '<form class="pad gearform" data-invite>' + field('Email', '<input type="email" required>') + field('Access', '<select><option>Editor</option><option>Read only</option></select>') + '<div class="composer-row">' + emailPreviewLink('teamInvite') + '<button class="primary">Send invitation</button></div></form>'
      : '<div class="pad"><p>Invite unlimited team members with Premium, ' + D.plans[1].price + ' per month.</p><button class="primary team-upgrade" data-plan="Premium">Upgrade · ' + D.plans[1].price + ' / month</button></div>';
    const roster = teamPlan() ? D.team : D.team.slice(0, 1);
    body = panel('Members', table(['Member', 'Access'], roster.map(m => '<tr><td>' + meta(m.name) + '<small class="row-sub">' + E(m.email) + '</small></td><td>' + (m.role === 'Owner' ? 'Owner' : '<select class="stage-select">' + opts([['Editor', 'Editor'], ['Read only', 'Read only'], ['remove', 'Remove member']], m.role) + '</select>') + '</td></tr>'))) +
      panel('Invite team members', invite) + panel('Pending invitations', teamPlan() && D.invitations.length ? table(['Recipient', 'Role', ''], D.invitations.map(i => '<tr><td>' + E(i.email) + '<small class="row-sub">Sent ' + day(i.sent) + '</small></td><td>' + E(i.role) + '</td><td><button type="button">Revoke</button></td></tr>')) : '<p class="pad">No pending invitations.</p>');
  }
  if (tab === 'Logs') {
    const all = auditLog(), f = S.logF, q = f.q.toLowerCase(), uniq = k => [...new Set(all.map(e => e[k]))].sort();
    const rows = all.filter(e => (!q || [e.member, e.source, e.action, e.target, e.project].join(' ').toLowerCase().includes(q)) && (!f.member || e.member === f.member) && (!f.source || e.source === f.source) && (!f.action || e.action === f.action) && (!f.project || e.project === f.project) && (!f.from || e.d >= f.from) && (!f.to || e.d <= f.to));
    const pages = Math.max(1, Math.ceil(rows.length / LOG_PAGE)), pg = Math.min(S.logPage, pages), shown = rows.slice((pg - 1) * LOG_PAGE, pg * LOG_PAGE);
    const pick = (k, label, all_) => '<label>' + label + '<select data-logf="' + k + '"><option value="">' + all_ + '</option>' + uniq(k).map(x => '<option' + (x === f[k] ? ' selected' : '') + '>' + E(x) + '</option>').join('') + '</select></label>';
    const nums = [...Array(pages)].map((_, i) => i + 1).filter(n => pages <= 7 || n === 1 || n === pages || Math.abs(n - pg) <= 1);
    const pager = pages > 1 ? '<nav class="pager" aria-label="Log pages"><button type="button" data-log-page="' + (pg - 1) + '"' + (pg === 1 ? ' disabled' : '') + '>‹ Previous</button>' +
      nums.map((n, i) => (i && n - nums[i - 1] > 1 ? '<span class="pager-gap">…</span>' : '') + '<button type="button" data-log-page="' + n + '"' + (n === pg ? ' class="on" aria-current="page"' : '') + '>' + n + '</button>').join('') +
      '<button type="button" data-log-page="' + (pg + 1) + '"' + (pg === pages ? ' disabled' : '') + '>Next ›</button></nav>' : '';
    const active = Object.values(f).some(Boolean);
    body = '<form class="filters" data-filter-logs><label>Search<input name="query" value="' + E(f.q) + '" placeholder="Member, action or record"></label>' + pick('project', 'Project', 'All projects') + pick('member', 'Member', 'Everyone') + pick('source', 'Source', 'App and assistants') + pick('action', 'Action', 'All actions') +
      '<label>From<input type="date" data-logf="from" value="' + E(f.from) + '"></label><label>To<input type="date" data-logf="to" value="' + E(f.to) + '"></label><button type="button" data-log-reset' + (active ? '' : ' disabled') + '>Reset</button></form>' +
      panel('Audit history <span class="count">' + rows.length + '</span>', rows.length ? table(['Time', 'Member', 'Source', 'Action', 'Project', 'Details'], shown.map(e => '<tr><td>' + dayY(e.d) + '</td><td>' + E(e.member) + '</td><td>' + (e.source === 'App' ? 'App' : tag(e.source, 'ai')) + '</td><td>' + E(e.action) + '</td><td>' + E(e.project || '') + '</td><td><details class="log-detail"><summary>' + E(e.target) + '</summary><pre>' + E(JSON.stringify(e.details, null, 2)) + '</pre></details></td></tr>'), 'audit-table') +
        '<div class="log-foot"><small class="muted">Showing ' + ((pg - 1) * LOG_PAGE + 1) + '–' + ((pg - 1) * LOG_PAGE + shown.length) + ' of ' + rows.length + '</small>' + pager + '</div>' : '<p class="pad">No activity matches.' + (active ? ' ' + link('Reset filters', 'data-log-reset') : '') + '</p>', 'audit-panel');
  }
  if (tab === 'Billing') {
    body = (D.plan === 'Free'
      ? '<section class="combined-premium-banner pipeline-team-offer" aria-label="Feasibility plans"><div class="combined-premium-pitch"><span class="combined-premium-eyebrow">Feasibility Premium</span><h2>Send questionnaires to sites.</h2><p>Planning is free. Sending needs Premium.</p><ul><li>Send questionnaires, CDAs, reminders and follow-ups</li><li>Collect responses, site questions and files</li><li>Unlimited team members</li></ul></div><div class="combined-premium-offers"><p class="combined-offers-heading">Monthly subscription</p>' +
        '<button type="button" data-plan="Premium"><span>Premium</span><strong>' + D.plans[1].price + ' <small>/ month</small></strong><span class="combined-offer-action">Upgrade to Premium</span></button><p>Projects, scope and draft questionnaires stay free. Premium renews monthly and can be canceled in Billing.</p></div></section>'
      : '<section class="sub-card" aria-label="Your subscription"><div class="sub-main"><span class="sub-eyebrow">' + icon(I.check) + ' Current plan</span><h2>Feasibility Premium</h2>' +
        '<p class="sub-price"><strong>' + D.plans[1].price + '</strong><span>/ month · billed monthly</span></p>' +
        '<dl class="sub-facts"><div><dt>Renews</dt><dd>' + dayY(D.renews) + '</dd></div><div><dt>Team</dt><dd>' + plural(D.team.length, 'member') + ' · unlimited</dd></div><div><dt>Payment</dt><dd>Card ending 4242</dd></div></dl></div>' +
        '<div class="sub-side"><ul class="sub-incl">' + D.plans[1].features.filter(x => x !== 'Everything in Free').map(x => '<li>' + icon(I.check) + E(x) + '</li>').join('') + '</ul>' +
        '<div class="sub-actions"><button type="button" class="primary" data-done="Prototype: the billing portal would open">Manage billing</button><button type="button" class="link" data-done="Prototype: invoices would open in the billing portal">Invoices</button></div>' +
        '<small class="muted">Cancel any time in Manage billing; Premium stays on until ' + dayY(D.renews) + '.</small></div></section>') +
      panel('Plans', '<p class="pad muted panel-lead">Sending anything to sites needs Premium. In this prototype, choosing a plan switches to it at once so you can see both versions.</p><div class="plan-grid two">' + D.plans.map(planCard).join('') + '</div>');
  }
  if (tab === 'Notifications') {
    const T = MAIL().T, mrow = (key, ctrl) => '<div class="mail-pref"><span><strong>' + E(T[key].label) + '</strong><small>' + E(T[key].when) + '</small></span><span class="mail-ctrl">' + emailPreviewLink(key, '', 'Preview') + ctrl + '</span></div>';
    const fixed = key => mrow(key, '<small class="mail-always">Always sent</small>');
    body = '<section class="panel"><p class="pad mail-sender">' + icon(I.mail) + '<span>Every email comes from <strong>' + E(MAIL().senderName(D.sponsor, D.user.name)) + '</strong> &lt;' + MAIL().ADDRESS + '&gt;. Emails to sites reply to the person who sent them. ' + link('Change the sender name', 'data-settings-section="App"') + '</span></p></section>' +
      panel('Email me when', '<form class="pad gearform" data-save-prefs>' + PREFS.map(([k, key]) => mrow(key, '<input type="checkbox" role="switch" data-pref="' + k + '"' + (D.prefs[k] ? ' checked' : '') + ' aria-label="' + E(T[key].label) + '">')).join('') + '<button type="submit" class="primary">Save preferences</button></form>') +
      panel('Emails to sites', '<p class="pad muted panel-lead">Sent when you or a site act, never on their own, except reminders at the lead times in Settings › App. You see the message before anything is sent.</p><div class="pad gearform mail-list">' + SITE_MAILS.map(fixed).join('') + '</div>') +
      panel('Emails to your team', '<div class="pad gearform mail-list">' + fixed('teamInvite') + '</div>');
  }
  return '<div class="title"><h1>Settings</h1></div><div class="settings-page">' + menu + '<div class="settings-sections">' + body + '</div></div>';
}

/* ---------- Site page (Szpital Wojewódzki Pomorze: CDA downloaded, documents and questions wait) ---------- */
const lockCard = (what, extra = '') => '<section class="panel lock-card"><div class="pad"><span class="lock-chip big">' + icon(I.lock) + '</span><div><h2>Available once the CDA is final</h2><p>' + E(org()) + ' shares ' + what + ' after the CDA is signed and confirmed. Download the CDA, have it signed by your institution and upload the signed copy. ' + E(org()) + ' then confirms it.' + extra + '</p></div></div></section>';
function supCda(fq, rec, final) {
  if (!fq.cda) return '';
  const c = rec.cda || {}, st = final ? 'Final' : cdaStatus(fq, rec);
  if (final) return '<div class="banner good"><span>' + icon(I.unlock) + ' <strong>CDA final' + (c.final ? ' since ' + dayY(c.final.date) : '') + '.</strong> Everything in this questionnaire is open to you.</span></div>';
  const step = (n, label, body, done) => '<li class="' + (done ? 'done' : '') + '"><i>' + (done ? icon(I.check, 2.4) : n) + '</i><div><strong>' + label + '</strong>' + body + '</div></li>';
  return '<section class="panel cda-panel"><div class="pad"><h2 style="padding:0;margin:0 0 4px">' + icon(I.sign) + ' Confidentiality agreement</h2><p class="muted" style="margin:0 0 12px;font-size:14px">' + E(holdText(fq)) + '. ' + E(org()) + ' confirms when the CDA is final.</p><ol class="site-steps">' +
    step(1, 'Download the CDA', fileChips(fq.cda.files).replace('data-file=', 'data-sup-cda-download data-file='), c.downloaded) +
    step(2, 'Have it signed by your institution', '<small class="muted">Your research or contracts office usually signs. If it asks for changes, write to ' + E(org()) + ' from the Questions tab.</small>', !!c.returned) +
    step(3, 'Upload the signed copy', c.returned ? fileChips([c.returned.file]) + '<small class="muted">Uploaded ' + dayY(c.returned.date) + ' by ' + E(c.returned.by) + '</small>' : '<label class="file-btn">' + i15(I.upload) + ' Upload signed CDA<input type="file" hidden data-sup-cda-upload></label>', !!c.returned) +
    step(4, E(org()) + ' confirms', '<small class="muted">' + (st === 'Returned' ? 'Waiting for ' + E(org()) + '. You are emailed when it is final.' : 'You are emailed when it is final.') + '</small>', false) + '</ol></div></section>';
}
function renderSupplier() {
  const p = SUP, v = V(p, SUP_SITE), {fq, rec} = recipientOf(p, SUP_SITE), resp = respOf(p, SUP_SITE) || {siteQuestions: [], comments: {}, draft: {}};
  const final = S.sup.cdaFinal || cdaStatus(fq, rec) === 'Final', held = part => !!fq.cda?.hold?.[part] && !final;
  const close = expiry(fq, rec), past = pastDeadline(fq, rec), shut = !!fq.closed && !S.sup.submitted, who = contact(p, v.contacts[0].id);
  const bar = '<div class="preview-bar">' + i15(I.eye) + '<span>Site preview: what ' + E(v.name) + ' sees' + (S.sup.step === 'signin' ? ' the first time it opens the link' : '') + '.</span>' + (S.sup.step === 'signin' ? '' : link(S.sup.cdaFinal ? 'Show before the CDA is final' : 'Show after the CDA is final', 'data-sup-cda-toggle') + link('Show first sign-in', 'data-sup-first')) + '<button type="button" class="primary" data-return-app>' + i15(I.back) + ' Return to app</button></div>';
  if (S.sup.step === 'signin') return bar + '<div class="supplier-content"><section class="panel signin"><div class="pad"><h2 style="font-size:20px">' + E(fq.title) + '</h2><p>' + E(org()) + ' invited ' + E(v.name) + ' to a feasibility questionnaire for a ' + E(designLine(p.scope.design).toLowerCase()) + ' study in ' + E(p.scope.design.indication.toLowerCase()) + '.' + (fq.cda ? ' It comes with a CDA: ' + E(holdLower(fq)) + '.' : '') + ' Create a TrialAgents Feasibility account to open it. Returning users sign in with the same link.</p></div><form class="pad" style="padding-top:0" data-sup-signin><label class="field">Work email<input type="email" value="' + E(who.email) + '" readonly></label><label class="field">Password<input type="password" value="example-password"></label><div class="grid"><label class="field">Full name<input value="' + E(who.name) + '"></label><label class="field">Title<input value="' + E(who.title) + '"></label></div><label class="field">Institution<input value="' + E(v.name) + '"></label><div class="save" style="position:static;box-shadow:none"><button type="button" class="text-link" data-sup-existing>I already have an account</button><button type="submit" class="primary">Create account and open</button></div></form></section></div>';
  const done = S.sup.submitted || shut, declined = S.sup.declined;
  const tabs = [['overview', 'Overview', '', held('overview')], ...(fq.instructions ? [['instructions', 'Instructions']] : []), ...(fq.cda ? [['cda', 'CDA']] : []), ...fq.sections.map(s => [s.id, s.name, '', held('questions')]), ['questions', 'Questions', resp.siteQuestions.length || '']];
  if (!tabs.some(t => t[0] === S.sup.tab)) S.sup.tab = 'overview';
  let body = '';
  if (declined) body = '<div class="banner warn"><span>You declined this questionnaire on ' + dayY(D.today) + '. ' + E(org()) + ' has been told.</span></div>';
  else if (S.sup.tab === 'overview') body = (held('overview') ? lockCard('the study overview') : panel('', overviewSection(p, fq, a => held('documents') && a.cda !== false))) + (done ? '' : panel('Not able to take part?', '<div class="pad" style="padding-top:0"><label class="field">Reason, shared with ' + E(org()) + '<textarea id="decline-reason"></textarea></label><button type="button" data-sup-decline>Decline this questionnaire</button></div>'));
  else if (S.sup.tab === 'instructions') body = panel('', '<p class="pad">' + E(fq.instructions) + '</p>');
  else if (S.sup.tab === 'cda') body = panel('What waits for the CDA', '<div class="pad" style="padding-top:0">' + HOLD_PARTS.map(([k, l]) => '<div class="hold-row view"><span class="item-name">' + l + '</span>' + (fq.cda.hold[k] ? (final ? tag('Open', 'good') : tag('Waits for the CDA', 'warn')) : tag('Open', 'good')) + '</div>').join('') + '</div>');
  else if (S.sup.tab === 'questions') body = (done ? '' : panel('Ask ' + E(org()) + ' a question', '<div class="pad" style="padding-top:0"><label class="field">Your question<textarea placeholder="Ask about the study, the CDA, a criterion or how to count"></textarea></label><div class="composer-row"><input type="file" multiple aria-label="Attach files"><button class="primary" data-done="Prototype: your question would be sent to ' + E(org()) + (D.prefs.question ? '; ' + E(D.user.name) + ' is emailed' : '') + '">Send question</button></div><p class="muted" style="font-size:13px">You can ask questions until you submit, also before the CDA is final. After that, ' + E(org()) + ' may send you follow-ups.</p></div>')) +
    panel('Your questions', resp.siteQuestions.map((c, k) => qaBlock('S' + (k + 1), c.q, c.by, c.date, c.files, c.a, org(), c.aDate, [])).join('') || '<p class="pad">None yet.</p>');
  else if (held('questions')) body = lockCard('the questions', ' You can already ask questions from the Questions tab.');
  else {
    const idx = fq.sections.findIndex(s => s.id === S.sup.tab), sec = fq.sections[idx], offset = fq.sections.slice(0, idx).reduce((n, x) => n + x.questions.length, 0), dis = done ? ' disabled' : '';
    body = panel('', sec.questions.map((q, i) => { const cm = resp.comments?.[q.id] || '';
      return '<div class="qa vq' + (['eligibility', 'grid', 'budget'].includes(q.type) ? ' wide-q' : '') + '"><div class="vq-head"><span class="qn">' + (offset + i + 1) + '</span><span class="vq-text">' + E(q.text) + (q.required ? '' : ' <small class="muted">(optional)</small>') + (q.help ? '<small class="type-line">' + E(q.help) + '</small>' : '') + '</span><span class="vq-tools">' +
        (q.type !== 'file' ? '<label class="icon-btn" title="Attach files"><input type="file" multiple hidden data-q-attach="' + q.id + '"' + dis + '>' + icon(I.clip) + '<span class="sr">Attach files</span></label>' : '') +
        '<button type="button" class="icon-btn' + (cm ? ' on' : '') + '" title="Add a comment" aria-expanded="' + !!cm + '" data-q-comment="' + q.id + '"' + dis + '>' + icon(I.comment) + '<span class="sr">Add a comment</span></button></span></div>' +
        '<div class="vq-input">' + inputFor(p, q, resp.draft?.[q.id], done) + '<div class="q-files" id="qf-' + q.id + '"></div><label class="q-comment" id="qc-' + q.id + '"' + (cm ? '' : ' hidden') + '><span class="label">Comment</span><textarea rows="2" placeholder="Add context for ' + E(org()) + ', for example an assumption behind your answer or why the question does not fit your site"' + dis + '>' + E(cm) + '</textarea></label></div></div>'; }).join(''));
  }
  const dock = declined ? '' : '<div class="workspace-access-dock"><div class="workspace-access workspace-access-docked"><p>' + (shut ? 'Closed ' + dayY(fq.closed.date) : done ? 'Submitted ' + dayY(D.today) : held('questions') ? 'The questions open once the CDA is final' : past ? 'The deadline was ' + dayY(close) + ' · you can still submit' : 'Draft saved · deadline ' + dayY(close)) + '</p><button type="button" data-sup-submit' + (done || held('questions') ? ' disabled' : '') + '>' + (shut ? 'Closed' : done ? 'Submitted' : 'Submit response') + '</button></div></div>';
  const status = (shut && !declined ? '<div style="margin-bottom:16px" class="banner info"><span><strong>' + E(org()) + ' closed this questionnaire on ' + dayY(fq.closed.date) + '.</strong> It can no longer be answered. Reply to the invitation email if you still want to take part.</span></div>' : done && !declined ? '<div style="margin-bottom:16px" class="banner good"><span><strong>Submitted ' + dayY(D.today) + '.</strong> ' + E(org()) + ' can now see your answers and may send follow-ups.</span></div>' : past && !declined ? '<div style="margin-bottom:16px" class="banner warn"><span><strong>The deadline was ' + dayY(close) + '.</strong> You can still submit until ' + E(org()) + ' closes the questionnaire; your answers will be marked late.</span></div>' : '');
  return bar + intel('<div class="supplier-content"><h2 class="combined-table-title">' + E(fq.title) + '</h2><p class="supplier-meta">From ' + E(org()) + ' · ' + E(p.name) + ' · Responding as ' + E(v.name) + (v.contacts.length > 1 ? ' with ' + plural(v.contacts.length - 1, 'colleague') : '') + '</p>' + status + (declined || shut ? '' : supCda(fq, rec, final)) + tabStrip(tabs, S.sup.tab, 'data-sup-tab') + '<div style="margin-top:16px">' + body + '</div>' + dock + '</div>');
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
function drawer(heading, body, actions) {
  const d = $('#drawer');
  d.innerHTML = '<div class="grip"></div><form id="editform"><div class="line"><h2>' + heading + '</h2><button type="button" data-close aria-label="Close">✕</button></div>' + body + (actions ? '<div class="save"><button type="button" class="cancel" data-close>Cancel</button>' + actions + '</div>' : '') + '</form>';
  if (!d.open) d.showModal();
}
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
// Only a person marks a CDA final, at any time, with or without a document. Undo is on the site panel.
function cdaFinalDrawer(sid) {
  const p = P(), v = V(p, sid), {fq, rec} = recipientOf(p, sid), c = rec.cda || {}, held = HOLD_PARTS.some(([k]) => fq.cda.hold[k]);
  const first = contact(p, rec.to[0]).name.split(' ')[0];
  drawer('Mark the CDA final · ' + E(v.name), cdaSteps(fq, rec) + (c.returned?.file ? '<h3 class="sub-h">Signed copy</h3>' + fileChips([c.returned.file]) + '<small class="muted">' + (c.returned.side === 'sponsor' ? 'Uploaded by ' : 'Uploaded by the site · ') + E(c.returned.by) + ' · ' + dayY(c.returned.date) + '</small>' : '<div class="banner info"><span>No signed copy has been uploaded. You can still mark the CDA final, for example when a master CDA covers it or the copy came another way.</span></div>') +
    '<label class="field">Note <small class="muted">(optional, kept in the log)</small><input id="cda-note" placeholder="e.g. Covered by the 2025 master CDA"></label>' +
    (held ? '<label class="toggle outcome-opt"><input type="checkbox" data-outcome-email checked> Email ' + E(v.name) + ' that the questionnaire is now fully open</label><div data-outcome-part>' + toList(v, rec.to) + '<label class="field">Message<textarea rows="7" id="msg-body">' + E('Dear ' + first + ',\n\nThank you for returning the CDA. It is now final, and our ' + fq.title + ' is fully open to you' + (fq.cda.hold.questions ? '. The deadline is ' + dayY(expiry(fq, rec)) : '') + '.' + sign()) + '</textarea></label>' + emailPreviewLink('siteCdaFinal', ' data-email-site="' + sid + '"') + fromLine() + '</div>' : '') +
    '<p class="muted" style="font-size:13px">' + (heldParts(fq) ? 'Marking it final opens ' + E(heldParts(fq)) + ' to the site.' : E(holdText(fq)) + '.') + (fq.cda.hold.questions && daysTo(expiry(fq, rec)) < 14 ? '</p><label class="toggle outcome-opt"><input type="checkbox" data-cda-extend' + (daysTo(expiry(fq, rec)) < 7 ? ' checked' : '') + '> ' + (expiry(fq, rec) < D.today ? 'The deadline passed on ' + day(expiry(fq, rec)) : 'Only ' + plural(Math.max(0, daysTo(expiry(fq, rec))), 'day') + ' left before the deadline') + '. Extend it for ' + E(v.name) + '</label><label class="field extend-date">New deadline for ' + E(v.name) + '<input type="date" id="cda-extend-date" value="' + addDays(D.today, 14) + '" min="' + D.today + '"></label><p class="muted" style="font-size:13px">' : '') + ' Only a person on your team can do this; assistants cannot. You can undo it from the site panel.</p>', '<button type="button" class="primary" data-confirm-cda-final="' + sid + '" data-label="Mark final">Mark final' + (held ? ' and email' : '') + '</button>');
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
function planGate(what) {
  drawer('Sending needs Premium', '<p style="font-size:14px">' + what + ' Projects, scope, site lists and draft questionnaires stay free; you can also preview any questionnaire as a site.</p><div class="plan-grid compact">' + planCard(D.plans[1]) + '</div>', '<button type="button" data-settings-go="Billing">See plans in Billing</button>');
}
function handoff(name, kind) {
  const p = P();
  const prompts = {
    sites: 'Suggest sites for “' + p.name + '”. Use TrialAgents Intel site and investigator rankings for the EU/EEA, web search for other regions and non-interventional work, and my own list if I paste or upload one. Check each against the scope’s facilities and qualifications, cite the source for every check and mark gaps Unknown. Add them to Sites on the longlist for my review.',
    scope: 'I will paste the protocol synopsis for “' + p.name + '”. Draft the scope from it: design, population, numbered inclusion and exclusion criteria, the counting period, facilities and equipment, site qualifications, variables if non-interventional, milestones and assessment criteria. Save it for my review.',
    assess: 'Draft ratings for the responses in “' + p.name + '” against the scope’s assessment criteria, each with a one-line comment that cites the answers and indicators. Leave ratings I have already made unchanged; I will review yours.',
    view: 'Create a custom view for “' + p.name + '” and save it to the project.',
    questionnaire: 'Draft a feasibility questionnaire for “' + p.name + '” from the scope: patients per eligibility criterion, a grid for facilities and equipment' + (p.scope.variables.length ? ', a grid for variable capture' : '') + ', experience, start-up and a budget with the lines this study needs. Save it as a draft for my review; do not send it.',
  };
  drawer('Continue in ' + (name || 'an assistant'), '<p style="font-size:14px">' + (name || 'The assistant') + ' opens with this request. What it drafts or rates comes back here under its name for your review. Nothing is sent to sites without your approval, and only you can mark a CDA final.</p><label class="field">Prepared request<textarea rows="6">' + E(prompts[kind] || 'Open TrialAgents Feasibility for “' + p.name + '”.') + '</textarea></label>' + (name ? '' : assistants('Open in', kind)), '<button type="button" data-copy>Copy</button>' + (name ? '<button type="button" class="primary" data-done="Prototype: ' + E(name) + ' would open here">Open ' + E(name) + '</button>' : ''));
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
    (fq.cda && free.some(v => v.cdaCarried) ? '<label class="toggle outcome-opt"><input type="checkbox" data-send-carry checked> Start the CDA as final for ' + plural(free.filter(v => v.cdaCarried).length, 'site') + ' with a final CDA from ' + E([...new Set(free.filter(v => v.cdaCarried).map(v => v.cdaCarried.project))].join(', ')) + '</label><small class="muted" style="display:block;margin:-4px 0 10px">Their questionnaire opens in full at once. You can undo it per site on Sites.</small>' : '') + '<p class="muted" style="font-size:14px" data-send-summary></p><label class="field">Message<textarea rows="5" id="send-msg">We would welcome your answers to our ' + E(fq.title) + ' for ' + E(p.name) + '.' + (fq.cda ? ' It comes with a CDA: please download it, have it signed and upload the signed copy.' : '') + '\n\nKind regards,\n' + E(D.user.name) + '</textarea></label>' + emailPreviewLink('siteInvite', ' data-email-questionnaire="' + E(qid) + '"' + (only ? ' data-email-site="' + only + '"' : '')) + fromLine(), '<button type="button" data-copy-link>' + icon(I.link) + ' Copy share link</button><button type="button" class="primary" data-confirm-send="' + E(qid) + '">Send</button>');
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
  drawer(b.summary ? 'Edit scope' : 'Write scope', '<label class="field">Project name *<input id="s-name" value="' + E(p.name) + '" class="plan-name"></label><label class="field">Description<textarea id="s-desc">' + E(p.description) + '</textarea></label><label class="field">Owner and contact for sites' + ownerInput('id="s-owner"', p.owner) + '</label>' +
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
  drawer('New questionnaire', '<p style="font-size:14px">A questionnaire has an overview filled in from the scope, an optional CDA, optional instructions and sections of questions. Each site receives one questionnaire in a project.</p><div class="newchoices"><button type="button" data-start="new">' + icon(I.scope) + '<span>Start a new questionnaire<small class="row-sub">Begins with patients per criterion and a facilities grid from the scope</small></span></button>' + p.questionnaires.map(r => '<button type="button" data-start="dup:' + r.id + '">' + icon(I.copy) + '<span>Duplicate ' + E(r.title) + '<small class="row-sub">' + plural(r.sections.length, 'section') + ', ' + plural(allQs(r).length, 'question') + ', for another group of sites</small></span></button>').join('') + '<button type="button" data-start="assistant">' + icon(I.spark) + '<span>Assistant draft<small class="row-sub">Claude or ChatGPT builds the sections and questions from the scope for your review</small></span></button></div>', '');
}
function newProjectDrawer() {
  drawer('New project', '<p style="font-size:14px">One project for each feasibility: a pre-screen or a full feasibility for one study. A full feasibility after a pre-screen is a new project.</p><label class="field">Project name *<input class="plan-name" placeholder="e.g. Full feasibility · EX-310 Phase 3" id="np-name"></label><label class="field">Description<textarea id="np-desc"></textarea></label><label class="field">Owner' + ownerInput('id="np-owner"', D.user.name) + '</label>' +
    '<h3 class="sub-h">Sites</h3><div class="radio-cards"><label><input type="radio" name="np-sites" value="" checked><span><strong>Start without sites</strong>Add them yourself or ask an assistant to find them.</span></label><label><input type="radio" name="np-sites" value="copy"><span><strong>Copy sites from another project</strong><select id="np-from">' + D.projects.map(x => '<option value="' + x.id + '">' + E(x.name) + '</option>').join('') + '</select>Sites and contacts come along, and each final CDA: when you send a questionnaire with a CDA, you choose whether those sites start with it final. Responses, ratings and notes stay in the other project.</span></label></div>' +
    '<p class="muted" style="font-size:13px">The scope starts empty. Paste your synopsis to Claude or ChatGPT to have it drafted.</p>', '<button type="button" class="primary" data-create-project>Create project</button>');
}
function addSiteDrawer() {
  drawer('Add site', '<label class="field">Institution *<input class="plan-name" placeholder="Hospital or clinic"></label><div class="grid"><label class="field">Department<input></label><label class="field">City and country<input placeholder="e.g. Lyon, FR"></label></div><label class="field">Principal investigator<input></label><details open><summary>Contact</summary><div class="grid"><label class="field">Name<input></label><label class="field">Title<input placeholder="e.g. Study coordinator"></label></div><label class="field">Email<input type="email"></label><button type="button">＋ Add another contact</button></details><p class="muted" style="font-size:13px">To add many sites from a list or spreadsheet, give it to Claude or ChatGPT.</p>', '<button type="button" class="primary" data-done="Prototype: site would be added to the longlist">Add to longlist</button>');
}
function colleagueDrawer() {
  const v = V(SUP, SUP_SITE);
  drawer('Add a colleague', '<p style="font-size:14px">Your colleague gets an email with their own link and can fill in the questionnaire with you, for example your study coordinator or research office. ' + E(org()) + ' is told who you added.</p><div class="grid"><label class="field">Name<input id="col-name" value="Anna Nowak"></label><label class="field">Title<input id="col-title" value="Study coordinator"></label></div><label class="field">Work email<input type="email" id="col-email" value="a.nowak@pomorze.example"></label>' + emailPreviewLink('siteColleague', ' data-email-site="' + v.id + '"'), '<button type="button" class="primary" data-add-colleague>Add and send invitation</button>');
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
