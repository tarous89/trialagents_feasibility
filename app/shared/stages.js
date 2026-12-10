// TrialAgents Feasibility stages, shared by the prototype, the web app, the server (logs, tool results) and custom
// views (app/shared/views.js), so every place shows the same stage for a site.
//
// One Stage per site (docs/SCOPE.md › Stages):
//   before sending   Longlist, Shortlist                                   set by the team
//   automatic        FQ sent, CDA pending, FQ received, Declined, No response   follow the records; never stored
//   decision         Pre-selected, Selected, Backup, On hold, Not selected  set by the team; wins over the records
// The server stores only the team's choice (site.stage): Longlist, Shortlist, a decision, or null for automatic.
(() => {
const STAGE_BEFORE = ['Longlist', 'Shortlist'];
const STAGE_AUTO = ['FQ sent', 'CDA pending', 'FQ received', 'Declined', 'No response'];
const STAGE_DECISION = ['Pre-selected', 'Selected', 'Backup', 'On hold', 'Not selected'];
const STAGES = [...STAGE_BEFORE, ...STAGE_AUTO, ...STAGE_DECISION];
// What the team may store: before sending, a decision, or null (automatic).
const STORED = [...STAGE_BEFORE, ...STAGE_DECISION];
// Decisions that offer an optional email to the site (site.stage with notice, selection.notice).
const NOTICE_STAGES = ['Selected', 'Backup', 'Not selected'];
const CDA_STEPS = ['Sent', 'Downloaded', 'Returned', 'Final'];

// A site's CDA status: '' without a CDA or before sending; Final only when a person marked it.
// rec: {downloaded, returned, final} with any truthy value for each step that happened.
function cdaStatus(hasCda, rec) {
  if (!hasCda || !rec) return '';
  return rec.final ? 'Final' : rec.returned ? 'Returned' : rec.downloaded ? 'Downloaded' : 'Sent';
}

// The stage, from the stored choice and what the records show.
//   stored     the team's choice (Longlist, Shortlist, a decision) or null
//   sent       a questionnaire went to the site
//   submitted, declined, noResponse (deactivated, or closed without an answer)
//   cda        cdaStatus(): '' when the questionnaire has no CDA
function stage({stored = null, sent = false, submitted = false, declined = false, noResponse = false, cda = ''} = {}) {
  if (STAGE_DECISION.includes(stored)) return stored;
  if (!sent) return STAGE_BEFORE.includes(stored) ? stored : 'Longlist';
  if (submitted) return 'FQ received';
  if (declined) return 'Declined';
  if (noResponse) return 'No response';
  return cda && cda !== 'Final' ? 'CDA pending' : 'FQ sent';
}

// The same from the server's project snapshot (project.read in app/server/store.mjs). Submitted wins over a
// later deactivation, as on the site panel; a closed questionnaire leaves sites without an answer at No response.
function ofSnapshot(s, site) {
  const rec = (s.recipients || []).find(r => r.site_id === site.id);
  if (!rec) return stage({stored: site.stage});
  const fq = (s.questionnaires || []).find(x => x.id === rec.questionnaire_id) || {};
  const resp = (s.responses || []).find(r => r.site_id === site.id);
  return stage({stored: site.stage, sent: true, submitted: Boolean(resp && resp.submitted_at), declined: Boolean(rec.declined_at),
    noResponse: Boolean(rec.deactivated_at || rec.closed_at || fq.closed), cda: cdaStatus(Boolean(fq.cda), rec.cda || {})});
}

const api = {STAGE_BEFORE, STAGE_AUTO, STAGE_DECISION, STAGES, STORED, NOTICE_STAGES, CDA_STEPS, cdaStatus, stage, ofSnapshot};
if (typeof window !== 'undefined') window.FEASIBILITY_STAGES = api;
if (typeof globalThis !== 'undefined') globalThis.FEASIBILITY_STAGES = api;
})();
