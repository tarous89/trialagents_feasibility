/* ---------- Render and navigation ---------- */
function render() {
  document.body.classList.toggle('supplier', S.surface === 'supplier');
  renderHeader();
  if (S.surface === 'supplier') { $('#rail').innerHTML = ''; $('#app').innerHTML = renderSupplier(); return; }
  renderRail();
  const p = P(), keep = Object.fromEntries($$('[data-keep-scroll]').map(x => [x.dataset.keepScroll, x.scrollLeft]));
  $('#app').innerHTML = {projects: renderProjects, overview: () => renderOverview(p), scope: () => renderScope(p), sites: () => renderSites(p), questionnaires: () => renderQuestionnaires(p), responses: () => S.respId && respOf(p, S.respId) ? renderResponse(p, S.respId) : renderSites(p), assessment: () => renderAssessment(p), settings: renderSettings}[S.view]();
  // Tables wider than their panel scroll sideways instead of being cut off.
  $$('#app table').forEach(t => { if (!t.closest('.scroll')) { const w = document.createElement('div'); w.className = 'scroll'; t.before(w); w.append(t); } });
  $$('[data-keep-scroll]').forEach(x => { if (keep[x.dataset.keepScroll]) x.scrollLeft = keep[x.dataset.keepScroll]; });
}
function go(patch) { Object.assign(S, patch); render(); $('#app').scrollTop = 0; }
const draftQ = k => { const [si, qi] = k.split(':').map(Number); return [S.draft.sections[si], qi]; };
const draftCol = k => { const [si, qi, ci] = k.split(':').map(Number); return [S.draft.sections[si].questions[qi], ci]; };
const fileOf = f => ({name: f.name, size: Math.max(1, Math.round(f.size / 1024)) + ' KB', by: D.user.name, date: D.today});
const newId = pre => pre + Date.now().toString(36).slice(-5);
const later = fn => requestAnimationFrame(() => requestAnimationFrame(fn));
const log = (v, kind, text) => (v.log = v.log || []).push({date: D.today, kind, text, by: D.user.name});

document.addEventListener('click', e => {
  const t = e.target.closest('button,a'); if (!t) return;
  const d = t.dataset, p = S.surface === 'sponsor' ? P() : SUP;
  if (t.tagName === 'A') e.preventDefault();
  // Anything that emails a site needs Premium.
  const gate = {sendSite: 'Questionnaires are sent', send: 'Questionnaires are sent', message: 'Reminders, resends and deactivation notices are emailed to sites, so they are sent', followup: 'Follow-ups are sent', answer: 'Answers to site questions are sent', confirmSend: 'Questionnaires are sent', sendNotice: 'Selection notices are sent'};
  const gated = Object.keys(gate).find(k => d[k] != null);
  if (gated && !canSend()) return planGate(gate[gated] + ' from Premium.');
  if (d.supCdaDownload != null) { const {rec} = recipientOf(SUP, SUP_SITE); rec.cda = rec.cda || {}; if (!rec.cda.downloaded) rec.cda.downloaded = D.today; notify('Prototype: the CDA would download. ' + org() + ' now sees Downloaded.'); return render(); }
  if (d.file) { notify(d.file === 'all' ? 'Prototype: all files would download as a ZIP' : 'Prototype: ' + d.file + ' would download'); return; }
  if (d.nav) { closeDrawer(); return go({view: d.nav, qId: null, building: null, draft: null, respId: null, viewId: null, atHighlight: null}); }
  if (d.openProject) return go({projectId: d.openProject, view: 'overview', qId: null, building: null, draft: null, respId: null, viewId: null, atQ: null});
  if (d.newProject != null) return newProjectDrawer();
  if (d.createProject != null) {
    const copy = $('[name=np-sites]:checked').value === 'copy', from = copy ? D.projects.find(x => x.id === $('#np-from').value) : null, id = 'p' + Date.now() % 100000;
    const carried = v => { const r = from.questionnaires.flatMap(q => q.recipients).find(x => x.siteId === v.id && x.cda?.final); return r ? {project: from.name, date: r.cda.final.date, by: r.cda.final.by, file: r.cda.returned?.file || null} : undefined; };
    const sites = from ? from.sites.map(v => ({...structuredClone(v), segment: 'Longlist', cdaCarried: carried(v) || v.cdaCarried, fit: {}, comments: [], log: [{date: D.today, kind: 'Note', text: 'Copied from ' + from.name, by: D.user.name}], files: [], checklist: [], copiedFrom: from.id})) : [];
    D.projects.unshift({id, created: D.today, name: $('#np-name').value.trim() || 'Untitled feasibility', description: $('#np-desc').value, owner: $('#np-owner').value || D.user.name, status: 'Scoping',
      scope: {summary: '', design: {type: 'Interventional', collection: 'Prospective'}, period: {kind: 'year'}, milestones: [], eligibility: [], facilities: [], qualifications: [], variables: [], assumptions: '', criteria: [], notes: []},
      sites, questionnaires: [], responses: [], assessments: {}, verdicts: {}, views: []});
    const nc = sites.filter(v => v.cdaCarried).length; closeDrawer(); notify('Project created' + (sites.length ? ' with ' + plural(sites.length, 'site') + (nc ? ', ' + nc + ' with a final CDA' : '') : '')); return go({projectId: id, view: 'scope'});
  }
  if (d.editScope != null) return scopeDrawer();
  if (d.rowAdd) { $('[data-rows="' + d.rowAdd + '"]').insertAdjacentHTML('beforeend', rowInput(d.rowAdd, '', LEVELS[d.rowAdd]?.[0])); $('[data-rows="' + d.rowAdd + '"] .row-input:last-child input').focus(); return; }
  if (d.rowRemove != null) { t.closest('.row-input').remove(); return; }
  if (d.saveScope != null) {
    const rows = k => $$('[data-rows="' + k + '"] .row-input').map(r => { const inputs = r.querySelectorAll('input'); return {text: inputs[0].value.trim(), level: r.querySelector('select')?.value, second: inputs[1]?.value.trim()}; }).filter(x => x.text);
    const b = p.scope, keep = (arr, x, pre) => arr.find(o => o.text === x.text)?.id || newId(pre), val = id => $('#' + id).value, n = id => val(id) === '' ? null : +val(id);
    Object.assign(p, {name: val('s-name').trim() || p.name, description: val('s-desc'), owner: val('s-owner').trim() || p.owner});
    const kind = val('s-period');
    Object.assign(b, {summary: val('s-summary'), assumptions: val('s-assume'),
      design: {...b.design, type: val('s-type'), collection: val('s-coll'), phase: val('s-phase'), indication: val('s-ind'), countries: val('s-countries'), population: val('s-pop'), target: n('s-target'), sites: n('s-sites')},
      period: kind === 'lookback' ? {kind, from: val('s-from'), to: val('s-to')} : {kind},
      milestones: rows('mile').map(x => ({text: x.text, date: x.second})).sort((x, y) => (x.date || '').localeCompare(y.date || '')),
      eligibility: (() => { const used = new Set(b.eligibility.map(o => o.id)), next = pre => { let n = 1; while (used.has(pre + n)) n++; used.add(pre + n); return pre + n; }; return rows('elig').map(x => ({id: b.eligibility.find(o => o.text === x.text && o.kind === x.level)?.id || next(x.level === 'Exclusion' ? 'e' : 'i'), kind: x.level, text: x.text})); })(),
      facilities: rows('fac').map(x => ({id: keep(b.facilities, x, 'f'), text: x.text, level: x.level})), qualifications: rows('qual').map(x => ({id: keep(b.qualifications, x, 'q'), text: x.text, level: x.level})),
      variables: rows('var').map(x => ({id: keep(b.variables, x, 'v'), text: x.text, def: x.second})), criteria: rows('crit').map(x => ({id: keep(b.criteria, x, 'c'), text: x.text}))});
    closeDrawer(); notify('Scope saved'); return render();
  }
  if (d.addNote != null) { const v = $('#new-note').value.trim(); if (!v) return notify('Write a note first'); p.scope.notes.push({by: D.user.name, date: D.today, text: v}); notify('Note added'); return render(); }
  if (d.handoff) return handoff(d.handoff, d.kind);
  if (d.handoffKind) return handoff('', d.handoffKind);
  if (d.copy != null) { navigator.clipboard?.writeText($('#editform textarea')?.value || '').then(() => notify('Copied'), () => notify('Copy is not available here — select the text instead')); return; }
  if (d.done) { closeDrawer(); notify(d.done); return; }
  if (d.close != null) return closeDrawer();
  if (d.site) return siteDrawer(d.site);
  if (d.sfReset != null) { S.sf = {q: '', segment: '', cda: '', fq: '', response: '', assessment: ''}; return render(); }
  if (d.afReset != null) { S.af = {segment: '', show: '', verdict: ''}; return render(); }
  if (d.settingsSection) return go({view: 'settings', settingsTab: d.settingsSection});
  if (d.settingsGo) { closeDrawer(); return go({view: 'settings', settingsTab: d.settingsGo}); }
  if (d.plan) { D.plan = d.plan; closeDrawer(); notify('Prototype: checkout would open. Switched to ' + d.plan + ' for this preview.'); return render(); }
  if (d.returnApp != null) { const back = S.returnTo || {view: 'questionnaires', qId: 'r1', qTab: 'overview'}; S.surface = 'sponsor'; S.returnTo = null; if (location.hash.startsWith('#site')) history.replaceState(null, '', '#' + S.projectId + '/' + back.view); return go(back); }
  if (d.supFirst != null) { S.sup.step = 'signin'; return render(); }
  if (d.supCdaToggle != null) { S.sup.cdaFinal = !S.sup.cdaFinal; return render(); }
  if (d.qComment) { const box = $('#qc-' + d.qComment), open = box.hidden; box.hidden = !open; t.setAttribute('aria-expanded', open); t.classList.toggle('on', open || !!box.querySelector('textarea').value); if (open) box.querySelector('textarea').focus(); return; }
  if (d.rowComment) { const box = $('#rc-' + d.rowComment), open = box.hidden; box.hidden = !open; t.classList.toggle('on', open || !!box.querySelector('textarea').value); if (open) box.querySelector('textarea').focus(); return; }
  if (d.budgetAdd) { $('[data-budget-lines="' + d.budgetAdd + '"]').insertAdjacentHTML('beforeend', '<div class="col-edit"><input placeholder="e.g. Pharmacy set-up" aria-label="Line"><select aria-label="Basis">' + Object.entries(BASIS).map(([k, l]) => '<option value="' + k + '">' + l + '</option>').join('') + '</select><span class="unit-input"><input type="number" min="0" aria-label="Amount"><span>EUR</span></span><button type="button" data-row-remove-line aria-label="Remove line">✕</button></div>'); $('[data-budget-lines="' + d.budgetAdd + '"] .col-edit:last-child input').focus(); return; }
  if (d.rowRemoveLine != null) { t.closest('.col-edit').remove(); return; }
  if (d.emailPreview) return emailPreview(d.emailPreview, d.emailSite, d.emailQuestionnaire);
  if (d.sendSite) { closeDrawer(); if (recipientOf(p, d.sendSite)) return notify(V(p, d.sendSite).name + ' already has a questionnaire in this project'); if (!p.questionnaires.length) return newQuestionnaireDrawer(); return sendDrawer(null, [d.sendSite], d.sendSite); }
  if (d.send) return sendDrawer(d.send);
  if (d.confirmSend != null) {
    const vs = $$('[data-send-v]:checked').map(b => b.dataset.sendV).filter(id => $('[data-of="' + id + '"]:checked')), dl = $('[data-send-deadline]').value || defaultDeadline();
    if (dl <= D.today) return notify('Choose a deadline after today');
    let fq = Q(p, d.confirmSend);
    if (d.confirmSend === 'draft') { fq = {...structuredClone(S.draft), id: 'r' + (p.questionnaires.length + 1) + Date.now() % 1000, created: D.today, recipients: []}; p.questionnaires.push(fq); }
    const carry = !!$('[data-send-carry]')?.checked;
    const cdaFor = v => !fq.cda ? {} : carry && v.cdaCarried ? {cda: {final: {date: D.today, by: D.user.name, note: 'Final CDA carried over from ' + v.cdaCarried.project}, carried: v.cdaCarried}} : {cda: {}};
    const recs = vs.map(id => ({siteId: id, to: $$('[data-of="' + id + '"]:checked').map(c => c.dataset.sendC), sent: D.today, ...cdaFor(V(p, id))}));
    if (!fq.recipients.length || !fq.deadline) fq.deadline = dl; else if (dl > fq.deadline) recs.forEach(r => { r.deadline = dl; });
    fq.recipients.push(...recs);
    if (p.status === 'Scoping') p.status = 'Collecting';
    closeDrawer(); notify('Prototype: sent to ' + plural(recs.length, 'site')); return go({view: 'questionnaires', building: null, draft: null, qId: null});
  }
  if (d.copyLink != null) { notify('Prototype: a share link would be created. You confirm which site it belongs to when it is used.'); return; }
  if (d.agroup) { S.agroups[d.agroup] = S.agroups[d.agroup] === false; return render(); }
  if (d.acols != null) return columnsDrawer();
  if (d.acolsReset != null) { S.ahideFor = null; render(); return columnsDrawer(); }
  if (d.acolsAll != null) { S.ahide = []; render(); if ($('#drawer').open) columnsDrawer(); return; }
  if (d.message) { const [k, qid, sid] = d.message.split('|'); return messageDrawer(k, qid, sid); }
  if (d.sendMessage) {
    const [k, qid, sid] = d.sendMessage.split('|'), rec = Q(p, qid).recipients.find(x => x.siteId === sid);
    if (k === 'remind') rec.reminded = D.today;
    if (k === 'cdaRemind') { rec.cda = rec.cda || {}; rec.cda.reminded = D.today; }
    if (k === 'deactivate') rec.deactivated = [D.today, $('#msg-body').value];
    if (k === 'resend') { const fq = Q(p, qid), nd = resendDeadline(fq, rec); Object.assign(rec, {sent: D.today, opened: '', resent: true}); if (nd > fq.deadline) Object.assign(rec, {deadline: nd, extended: D.today}); delete rec.declined; delete rec.deactivated; }
    closeDrawer(); notify({remind: 'Reminder sent', cdaRemind: 'CDA reminder sent', deactivate: 'Questionnaire deactivated and the site told', resend: 'Questionnaire resent'}[k] + ' to ' + V(p, sid).name); return render();
  }
  // CDA: only a person marks it final; undo puts it back to Returned, Downloaded or Sent.
  if (d.cdaFinal) return cdaFinalDrawer(d.cdaFinal);
  if (d.confirmCdaFinal) {
    const sid = d.confirmCdaFinal, v = V(p, sid), {rec} = recipientOf(p, sid), mail = !!$('[data-outcome-email]')?.checked;
    if (mail && !canSend()) return planGate('The CDA-final email is sent from Premium. Untick it to mark the CDA final without emailing.');
    rec.cda = rec.cda || {}; rec.cda.final = {date: D.today, by: D.user.name, note: $('#cda-note').value.trim()};
    if ($('[data-cda-extend]')?.checked && $('#cda-extend-date').value > D.today) Object.assign(rec, {deadline: $('#cda-extend-date').value, extended: D.today});
    if (mail) log(v, 'CDA', 'Questionnaire-open email sent');
    closeDrawer(); notify('CDA final for ' + v.name + (mail ? '; email sent' : '')); render(); if (S.view === 'sites') siteDrawer(sid); return;
  }
  if (d.cdaUndo) { const v = V(p, d.cdaUndo), {rec} = recipientOf(p, d.cdaUndo); delete rec.cda.final; log(v, 'CDA', 'CDA final undone'); notify('CDA no longer final for ' + v.name + '. What waits for the CDA is locked again.'); render(); return siteDrawer(d.cdaUndo); }
  // Deadline: extend for everyone (or reopen), extend for one site, or close.
  if (d.extend) { const [qid, sid] = d.extend.split('|'); return deadlineDrawer(qid, sid); }
  if (d.closeFq) return closeFqDrawer(d.closeFq);
  if (d.confirmExtend) {
    const [qid, sid] = d.confirmExtend.split('|'), fq = Q(p, qid), to = $('[data-new-deadline]').value, mail = !!$('[data-outcome-email]')?.checked;
    if (!to || to <= D.today) return notify('Choose a date after today');
    if (mail && !canSend()) return planGate('The new deadline is emailed from Premium. Untick the email to extend without it.');
    const reopened = !!fq.closed && !sid, from = sid ? expiry(fq, fq.recipients.find(r => r.siteId === sid)) : fq.deadline;
    if (sid) Object.assign(fq.recipients.find(r => r.siteId === sid), {deadline: to, extended: D.today});
    else { fq.deadline = to; delete fq.closed; fq.recipients.forEach(r => { if (r.deadline && r.deadline <= to) delete r.deadline; }); }
    (fq.extensions = fq.extensions || []).push({date: D.today, by: D.user.name, from, to, sites: sid ? [sid] : null, emailed: mail, reopened});
    closeDrawer(); notify((reopened ? 'Reopened until ' : 'Deadline extended to ') + dayY(to) + (sid ? ' for ' + V(p, sid).name : '') + (mail ? '; email sent' : '')); return render();
  }
  if (d.confirmCloseFq) {
    const fq = Q(p, d.confirmCloseFq), mail = !!$('[data-outcome-email]')?.checked;
    if (mail && !canSend()) return planGate('The closing email is sent from Premium. Untick it to close without emailing.');
    fq.closed = {date: D.today, by: D.user.name, emailed: mail, open: outstanding(p, fq).map(r => V(p, r.siteId).name)};
    closeDrawer(); notify(fq.title + ' closed' + (mail ? '; sites without an answer emailed' : '')); return render();
  }
  if (d.openQuestionnaire) { closeDrawer(); return go({view: 'questionnaires', qId: d.openQuestionnaire, qTab: 'overview', building: null, draft: null}); }
  if (d.qTab) return go({qTab: d.qTab});
  if (d.backQuestionnaires != null) return go({qId: null});
  if (d.newQuestionnaire != null) return newQuestionnaireDrawer();
  if (d.start) { if (d.start === 'assistant') return handoff('', 'questionnaire'); closeDrawer(); return go({view: 'questionnaires', qId: null, building: d.start, draft: null, showInstructions: false}); }
  if (d.duplicate) return go({view: 'questionnaires', building: 'dup:' + d.duplicate, draft: null});
  if (d.build) return go({view: 'questionnaires', building: 'edit:' + d.build, draft: null});
  if (d.cancelBuild != null) return go({building: null, draft: null});
  if (d.saveDraft != null) { const fq = Q(p, S.draft.id); if (fq) Object.assign(fq, S.draft); else p.questionnaires.push({...S.draft, id: 'r' + (p.questionnaires.length + 1) + Date.now() % 1000, created: D.today, recipients: []}); notify('Draft saved. It is not sent to anyone yet.'); return go({building: null, draft: null, qId: null}); }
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
  if (d.previewSupplier != null) { S.returnTo = {view: S.view, qId: S.qId, qTab: S.qTab, building: S.building, draft: S.draft}; S.surface = 'supplier'; S.sup.step = 'respond'; S.sup.tab = 'overview'; render(); $('#app').scrollTop = 0; return; }
  if (d.openResp) { closeDrawer(); go({view: 'responses', respId: d.openResp}); if (d.focus) later(() => $('#' + d.focus)?.scrollIntoView({block: 'start'})); return; }
  if (d.stageComment) return stageNoteDrawer(d.stageComment);
  if (d.saveStageNote) { const v = V(p, d.saveStageNote), text = $('#stage-note-text').value.trim(); if (!text && !v.stageNote) return closeDrawer();
    if (text) { v.stageNote = {text, by: D.user.name, date: D.today}; (v.comments = v.comments || []).push({date: D.today, by: D.user.name, text: 'Stage ' + stageOf(p, v) + ': ' + text}); } else delete v.stageNote;
    closeDrawer(); notify((text ? 'Comment saved on ' : 'Comment removed from ') + v.name); return render(); }
  if (d.openAssess) { closeDrawer(); go({view: 'responses', respId: d.openAssess}); later(() => $('#assessment')?.scrollIntoView({block: 'start'})); return; }
  if (d.openAssessment) { closeDrawer(); return go({view: 'assessment', atab: 'Table', atQ: recipientOf(p, d.openAssessment)?.fq.id, atHighlight: d.openAssessment}); }
  if (d.answer) {
    const [sid, cid] = d.answer.split('|'), c = respOf(p, sid).siteQuestions.find(x => x.id === cid), v = $('#ans-' + cid).value.trim();
    if (!v) return notify('Write an answer first');
    Object.assign(c, {a: v, aBy: D.user.name, aDate: D.today}); notify('Answer sent to ' + V(p, sid).name); return render();
  }
  if (d.followup) { const text = $('#new-followup').value.trim(); if (!text) return notify('Write a follow-up first'); respOf(p, d.followup).followups.push({id: 'f' + Date.now(), q: text, by: D.user.name, date: D.today, files: []}); notify('Follow-up sent to ' + V(p, d.followup).name); return render(); }
  if (d.atab) return go({atab: d.atab, viewId: null});
  if (d.sendNotice) return outcomeDrawer(d.sendNotice, p.selection?.notices?.[d.sendNotice]?.[0] || V(p, d.sendNotice).segment, true);
  if (d.confirmOutcome) {
    const [sid, seg, only] = d.confirmOutcome.split('|'), v = V(p, sid), mail = $('[data-outcome-email]').checked;
    if (mail && !canSend()) return planGate('Selection notices are sent from Premium. You can still change the stage without emailing.');
    if (only) { p.selection.notices[sid] = [seg, D.today]; log(v, 'Sent', seg + ' notice emailed'); closeDrawer(); notify(seg + ' notice sent to ' + v.name); return render(); }
    v.segment = seg; if (p.selection && recipientOf(p, sid)) p.selection.notices[sid] = [seg, mail ? D.today : ''];
    log(v, 'Selection', 'Marked ' + seg + (mail ? '; notice emailed' : ''));
    closeDrawer(); notify(v.name + ' marked ' + seg + (mail ? '; email sent' : '; no email sent')); return render();
  }
  if (d.openView) { closeDrawer(); return go({view: 'assessment', atab: 'Custom views', viewId: d.openView}); }
  if (d.viewBack != null) return go({viewId: null});
  if (d.addSite != null) return addSiteDrawer();
  if (d.addContact) return drawer('Add contact', '<div class="grid"><label class="field">Name<input></label><label class="field">Title<input></label></div><label class="field">Email<input type="email"></label>', '<button type="button" class="primary" data-done="Prototype: contact would be added">Save</button>');
  if (d.comment) { const v = $('#new-comment').value.trim(); if (!v) return; V(p, d.comment).comments.push({date: D.today, by: D.user.name, text: v}); return siteDrawer(d.comment); }
  if (d.log) { const text = $('#log-text').value.trim(); if (!text) return notify('Describe the entry first'); const v = V(p, d.log); (v.log = v.log || []).push({date: $('#log-date').value || D.today, kind: $('#log-kind').value, text, by: D.user.name}); return siteDrawer(d.log); }
  if (d.logPage) { S.logPage = +d.logPage; render(); return $('.audit-panel')?.scrollIntoView({block: 'start'}); }
  if (d.logReset != null) { S.logF = {q: '', project: '', member: '', source: '', action: '', from: '', to: ''}; S.logPage = 1; return render(); }
  if (d.checkDel) { const [sid, i] = d.checkDel.split(':'); V(p, sid).checklist.splice(+i, 1); render(); return siteDrawer(sid); }
  if (d.checkAdd) { const text = $('#new-check').value.trim(); if (!text) return notify('Name the step first'); (V(p, d.checkAdd).checklist = V(p, d.checkAdd).checklist || []).push([text, false, '']); return siteDrawer(d.checkAdd); }
  if (d.accept) { delete V(p, d.accept).suggested; notify('Kept on the longlist'); render(); return siteDrawer(d.accept); }
  if (d.dismiss) { p.sites = p.sites.filter(v => v.id !== d.dismiss); closeDrawer(); notify('Removed'); return render(); }
  // Site page
  if (d.supTab) { S.sup.tab = d.supTab; return render(); }
  if (d.supSubmit != null) { S.sup.submitted = true; notify('Prototype: response submitted. The site gets a receipt' + (D.prefs.response ? '; ' + D.user.name + ' is emailed' : '') + '.'); return render(); }
  if (d.supDecline != null) { S.sup.declined = true; notify('Prototype: ' + org() + ' sees Site declined with your reason' + (D.prefs.declined ? '; ' + D.user.name + ' is emailed' : '') + '.'); return render(); }
  if (d.supExisting != null) { S.sup.step = 'respond'; return render(); }
  if (d.addColleague != null) {
    const name = $('#col-name').value.trim(), email = $('#col-email').value.trim(); if (!name || !email) return notify('Add a name and an email');
    const v = V(SUP, SUP_SITE); if (!v.contacts.some(c => c.email === email)) v.contacts.push({id: newId('k'), name, title: $('#col-title').value.trim(), email, addedBy: v.contacts[0].name});
    closeDrawer(); notify('Prototype: ' + name + ' is invited and ' + org() + ' is told'); return render();
  }
});

document.addEventListener('change', e => {
  const t = e.target, d = t.dataset, p = S.surface === 'sponsor' ? P() : SUP;
  if (d.sf && t.tagName === 'SELECT') { S.sf[d.sf] = t.value; return render(); }
  if (d.segment) {
    const v = V(p, d.segment), target = t.value;
    if (['Selected', 'Backup', 'Not selected'].includes(target) && recipientOf(p, v.id)) { t.value = STAGE_DECISION.includes(v.segment) ? v.segment : '__auto'; return outcomeDrawer(v.id, target); }
    if (target === '__auto') { v.segment = 'Shortlist'; notify('Stage now follows the questionnaire'); } else { v.segment = target; notify('Stage updated'); } render(); if ($('#drawer').open) siteDrawer(d.segment); return;
  }
  if (d.outcomeEmail != null) { const on = t.checked, b = $('[data-confirm-outcome],[data-confirm-cda-final],[data-confirm-extend],[data-confirm-close-fq]'); $$('[data-outcome-part]').forEach(x => { x.hidden = !on; }); if (b) b.textContent = b.dataset.label + (on ? ' and email' : ''); return; }
  if (d.fit) { const [o, q] = d.fit.split(':'), v = V(p, o); v.fit[q] = [t.value, D.user.name + ' · ' + day(D.today)]; if ([...p.scope.facilities, ...p.scope.qualifications].every(x => fitOf(v, x) !== 'Unknown')) v.qualDone = v.qualDone || {by: D.user.name, date: D.today}; else delete v.qualDone; render(); return siteDrawer(o); }
  if (d.check) { const [sid, i] = d.check.split(':'), row = V(p, sid).checklist[+i]; row[1] = t.checked; row[2] = t.checked ? D.today : ''; render(); return siteDrawer(sid); }
  if (d.siteFile) { const v = V(p, d.siteFile); (v.files = v.files || []).push(...[...t.files].map(fileOf)); notify(plural(t.files.length, 'file') + ' added to ' + v.name); render(); return siteDrawer(d.siteFile); }
  if (d.cdaUpload) { const v = V(p, d.cdaUpload), {rec} = recipientOf(p, d.cdaUpload), f = t.files[0]; if (!f) return; rec.cda = rec.cda || {}; rec.cda.returned = {date: D.today, by: D.user.name, side: 'sponsor', file: fileOf(f)}; notify('Signed copy saved. The CDA shows Returned until you mark it final.'); render(); return siteDrawer(d.cdaUpload); }
  if (d.supCdaUpload != null) { const {rec} = recipientOf(SUP, SUP_SITE), f = t.files[0], who = contact(SUP, V(SUP, SUP_SITE).contacts[0].id); if (!f) return; rec.cda = rec.cda || {}; rec.cda.downloaded = rec.cda.downloaded || D.today; rec.cda.returned = {date: D.today, by: who.name, side: 'site', file: fileOf(f)}; notify('Prototype: signed CDA uploaded. ' + org() + ' sees Returned' + (D.prefs.cda ? ' and ' + D.user.name + ' is emailed' : '') + '.'); return render(); }
  if (d.logf) { S.logF[d.logf] = t.value; S.logPage = 1; return render(); }
  if (d.acol) { S.ahide = t.checked ? S.ahide.filter(x => x !== d.acol) : [...S.ahide, d.acol]; render(); return columnsDrawer(); }
  if (d.acolgroup) { const g = assessGroups(p, Q(p, S.atQ), submitted(p, S.atQ)).find(x => x.id === d.acolgroup), ids = g.cols.map(c => c.id); S.ahide = t.checked ? S.ahide.filter(x => !ids.includes(x)) : [...new Set([...S.ahide, ...ids])]; if (t.checked) S.agroups[g.id] = true; render(); return columnsDrawer(); }
  if (d.af) { if (d.af === 'questionnaire') S.atQ = t.value; else S.af[d.af] = t.value; return render(); }
  if (d.qAttach) { $('#qf-' + d.qAttach).innerHTML = fileChips([...t.files].map(fileOf)); return; }
  if (d.owner != null) { p.owner = t.value.trim() || p.owner; notify('Owner set to ' + p.owner); return render(); }
  if (d.rate) { const [sid, cid] = d.rate.split('|'), a = assessOf(p, respById(p, sid)); a[cid] = [t.value, a[cid]?.[1] || '', t.value ? D.user.name : '', t.value ? D.today : '']; return render(); }
  if (d.rateNote) { const [sid, cid] = d.rateNote.split('|'), a = assessOf(p, respById(p, sid)); a[cid] = [a[cid]?.[0] || '', t.value, D.user.name, D.today]; return render(); }
  if (d.verdict) { const v = p.verdicts[d.verdict] || ['', '', '', '']; p.verdicts[d.verdict] = [t.value, v[1], D.user.name, D.today]; return render(); }
  if (d.verdictNote) { const v = p.verdicts[d.verdictNote] || ['', '', '', '']; p.verdicts[d.verdictNote] = [v[0], t.value, D.user.name, D.today]; return render(); }
  if (d.qc && S.draft) {
    const [s, qi] = draftQ(d.qc), q = s.questions[qi], k = d.k;
    if (['required', 'multiple', 'site_lines'].includes(k)) q[k] = t.checked;
    else if (k === 'options') q.options = t.value.split('\n').map(x => x.trim()).filter(Boolean);
    else if (k === 'lead_rows') q.lead_rows = t.value.split('\n').map(x => x.trim()).filter(Boolean).map((x, i) => ({id: (q.lead_rows?.[i]?.id) || 'l' + (i + 1), text: x}));
    else if (k === 'min' || k === 'max') q[k] = t.value === '' ? null : +t.value;
    else if (k === 'metric' || k === 'rows_from') { if (t.value) q[k] = t.value; else delete q[k]; }
    else q[k] = t.value;
    if (k === 'type') { typeDefaults(p, q); return render(); }
    if (['mode', 'rows_from', 'metric', 'display'].includes(k)) return render();
    return;
  }
  if (d.gc && S.draft) { const [q, ci] = draftCol(d.gc), c = q.columns[ci]; if (d.k === 'options') c.options = t.value.split('/').map(x => x.trim()).filter(Boolean); else c[d.k] = t.value; if (d.k === 'type') { if (c.type === 'choice' && !c.options) c.options = ['Yes', 'No']; return render(); } return; }
  if (d.bl && S.draft) { const [q, li] = draftCol(d.bl), l = q.lines[li]; l[d.k] = d.k === 'required' ? t.checked : t.value; if (d.k === 'basis') return render(); return; }
  if (d.sec != null && S.draft) { S.draft.sections[+d.sec].name = t.value; return; }
  if (d.d && S.draft) { S.draft[d.d] = t.value; return; }
  if (d.cdaHold && S.draft) { S.draft.cda.hold[d.cdaHold] = t.checked; return render(); }
  if (d.docLock && S.draft) { S.draft.attachments[+d.docLock].cda = t.checked; return render(); }
  if (d.cdaFile != null && S.draft) { if (t.files[0]) S.draft.cda.files = [fileOf(t.files[0])]; return render(); }
  if (d.attachFile != null && S.draft) { S.draft.attachments.push(...[...t.files].map(fileOf)); return render(); }
  if (d.sendV || d.sendC) return updateSend();
  if (d.sendPick) { const btn = $('[data-confirm-send]'), fq = Q(p, d.sendPick), m = $('#send-msg'); btn.dataset.confirmSend = d.sendPick; $('[data-email-preview="siteInvite"]').dataset.emailQuestionnaire = d.sendPick; m.value = m.value.replace(/our .+? for /, 'our ' + fq.title + ' for '); return; }
});
document.addEventListener('input', e => { if (e.target.dataset.sf === 'q') { S.sf.q = e.target.value; const pos = e.target.selectionStart; render(); const i = $('[data-sf="q"]'); i.focus(); i.setSelectionRange(pos, pos); } });
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target;
  if (f.matches('[data-sup-signin]')) { S.sup.step = 'respond'; S.sup.tab = 'overview'; render(); }
  if (f.matches('[data-invite]')) notify(teamPlan() ? 'Prototype: invitation would be sent' : 'Team members need Premium');
  if (f.matches('[data-filter-logs]')) { S.logF.q = f.query.value; S.logPage = 1; render(); }
  if (f.matches('[data-save-settings]')) notify('Settings saved');
  if (f.matches('[data-save-prefs]')) { f.querySelectorAll('[data-pref]').forEach(x => { D.prefs[x.dataset.pref] = x.checked; }); notify('Preferences saved'); }
  if (f.matches('[data-save-sender]')) { D.sponsor = f.org.value.trim(); notify('Sender name saved'); render(); }
  if (f.closest('.acct')) notify('Prototype: your TrialAgents account would be updated');
});
$('#drawer').addEventListener('click', e => { if (e.target === $('#drawer')) closeDrawer(); });

// Deep links for review and screenshots, e.g. #p1/overview, #p1/sites/s4, #p1/questionnaires/r1/cda, #p1/questionnaires/new,
// #p1/responses/s1, #p1/assessment, #p1/assessment/views/v2, #p2/assessment, #projects, #settings/Billing,
// #site/signin, #site/respond/cda, #site/respond/sc, #site/final/sc (the site page after the CDA is final)
function fromHash() {
  const [a, b, c, x] = decodeURIComponent(location.hash.slice(1)).split('/');
  if (!a) return;
  closeDrawer();
  if (a === 'site') { S.surface = 'supplier'; S.sup.step = b === 'final' ? 'respond' : b || 'signin'; S.sup.cdaFinal = b === 'final'; S.sup.tab = c || 'overview'; S.returnTo = {view: 'questionnaires', qId: 'r1', qTab: 'overview', building: null, draft: null}; return; }
  S.surface = 'sponsor';
  if (a === 'projects') { S.view = a; return; }
  if (a === 'settings') { S.view = a; if (b) S.settingsTab = b; return; }
  Object.assign(S, {projectId: a, view: b || 'overview', qId: null, building: null, draft: null, respId: null, viewId: null, atab: 'Table', atQ: null, atHighlight: null});
  if (S.view === 'questionnaires' && c) { if (c.includes(':') || c === 'new') S.building = c; else { S.qId = c; S.qTab = x || 'overview'; } }
  if (S.view === 'responses') { if (c) S.respId = c; else S.view = 'sites'; }
  if (S.view === 'assessment' && c === 'views') { S.atab = 'Custom views'; S.viewId = x || null; }
  if (S.view === 'sites' && c) setTimeout(() => siteDrawer(c));
}
fromHash();
window.addEventListener('hashchange', () => { fromHash(); render(); });
window.feasibility = {S, D, render, planGate, emailPreview, sendDrawer, cdaFinalDrawer, columnsDrawer, stageNoteDrawer, deadlineDrawer, closeFqDrawer, handoff, newQuestionnaireDrawer, scopeDrawer, siteDrawer, newProjectDrawer, messageDrawer, colleagueDrawer, events};
render();
