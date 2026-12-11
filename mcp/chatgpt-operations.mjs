// ChatGPT tools (docs/ASSISTANTS.md › ChatGPT: one tool per operation): one tool per operation, each with narrow inputs
// and its own annotations, as Pipeline and CTIS give ChatGPT. Named like Outsource's (<verb>_feasibility_<noun>); built
// like CTIS: a fixed map onto the shared handlers in tools.mjs, so permissions, plan limits, retries and the audit log
// stay one code path with Claude's four tools. Emailing sites stays one tool of its own, send_feasibility_email, never
// folded into an edit. Copied from TrialAgents Outsource.
export const operations = new Map()
// read: read-only. add: a write that only adds. change: a write that replaces or deletes. world: may email someone.
function define(name, {handler, selector = {}, title, description, required = [], optional = [], effect = 'read', world = false, describe = {}}) {
  operations.set(name, {handler, selector, title, description, required, optional, effect, world, describe, files: optional.filter(k => fileParams.has(k))})
}
// Files the user attached in ChatGPT, declared as openai/fileParams: ChatGPT replaces the value with
// {download_url, file_id, mime_type, file_name}, and the server downloads it from ChatGPT's file store (tools.mjs).
export const fileParams = new Map([
  ['file', 'A file the user attached in this conversation: pass the attachment itself, never its name or text. One file per call.'],
])

const read = (name, what, title, description, required = [], optional = [], describe = {}) =>
  define(name, {handler: 'read_feasibility', selector: {what}, title, description, required, optional: ['workspace', ...optional], describe})
read('list_feasibility_projects', 'projects', 'List Feasibility projects', 'Your projects and workspaces, with each project\'s status, sites, questionnaires sent and responses.')
read('read_feasibility_project', 'project', 'Read a Feasibility project', 'One project: scope, sites with their stage (automatic or decided), CDA status, deadline and late flag, questionnaires, selection and custom views.', ['project'])
read('read_feasibility_site', 'site', 'Read a site', 'One site in a project: contacts, stage, qualification checks, checklist, comments, log, questionnaire and CDA status, deadline, answers, ratings and questions.', ['project', 'site'], [], {site: 'The site ID.'})
read('read_feasibility_responses', 'responses', 'Read responses', 'Every submitted answer in a project: indicators, eligibility counts, facility grids, budgets, other answers, ratings and site questions.', ['project'])
read('read_feasibility_logs', 'logs', 'Read the activity log', 'Settings › Logs: the workspace activity log, 10 entries a page, with the same filters (project, member, source, action, dates, words).', [], ['project', 'member', 'source', 'action', 'from', 'to', 'search', 'page'],
  {search: 'Words to find.', member: 'A member\'s name or user ID.', source: 'web, or an assistant name.', action: 'An action such as questionnaire.send.', from: 'YYYY-MM-DD.', to: 'YYYY-MM-DD.', page: 'Default 1.'})
read('read_feasibility_screen', 'screen', 'Read what the user sees', 'What the user is looking at in the Feasibility workspace: project, screen, selection, filters and any draft open in the send drawer.', ['workspace', 'panel_instance'], [],
  {workspace: 'The workspace ID from the latest open_feasibility result.', panel_instance: 'The panel_instance from the latest open_feasibility result.'})
read('search_feasibility_directory', 'directory', 'Search the site directory', 'Ranked sites or investigators from TrialAgents Intel, recorded on EU/EEA clinical-trial applications (CTIS) for matching therapeutic areas, diseases, countries, phases and modalities. EU/EEA interventional work only: use web search and the user\'s lists for the rest. Counts are recorded experience, not capability or availability; recorded contacts are unverified. A search can take minutes: when the answer is running, ask again with the same criteria.',
  ['therapeutic_areas', 'disease_terms'], ['countries', 'phases', 'modalities', 'paediatric_relevant', 'list', 'page', 'size'],
  {therapeutic_areas: '1 to 4 from read_feasibility_directory_guide, e.g. ["Respiratory"].', disease_terms: 'E.g. ["idiopathic pulmonary fibrosis"].', countries: 'EU/EEA two-letter codes, e.g. ["DE", "ES"].',
    phases: 'E.g. [2, 3].', modalities: 'From read_feasibility_directory_guide, e.g. ["Small molecule"].', list: 'sites (default) or investigators.'})
read('read_feasibility_directory_guide', 'directory_guide', 'Read the site directory guide', 'The therapeutic areas, modalities and countries the site directory accepts, and what it covers.')
read('list_feasibility_templates', 'templates', 'List questionnaire templates', 'The questionnaire templates (full feasibility Phase 2/3, early phase, pre-screen, retrospective chart review, prospective registry or NIS), each a scope sketch and a questionnaire to adapt to the project\'s scope. With template, one in full.', [], ['template'],
  {template: 'A template ID, for that template in full.'})
read('list_feasibility_views', 'views', 'List custom views', 'A project\'s custom views.', ['project'])
read('read_feasibility_view', 'view', 'Read a custom view', 'One custom view with its content and current data.', ['project', 'view'], [], {view: 'The view ID.'})
read('read_feasibility_view_guide', 'view_guide', 'Read the custom view guide', 'Before creating or revising a custom view: the project\'s datasets and fields with row counts, the view kinds, the theme and the save procedure.', ['project'], ['view'], {view: 'The view to revise, if any.'})

const edit = (name, action, title, description, required, optional = [], {effect = 'change', world = false, describe = {}} = {}) =>
  define(name, {handler: 'edit_feasibility_project', selector: {action}, title, description, required: ['request_id', ...required], optional: ['workspace', ...optional], effect, world, describe})
const site = {site: 'The site ID.'}
edit('create_feasibility_project', 'create_project', 'Create a project', 'Create a feasibility project, optionally with its scope and with the sites of another project (without their responses; final CDAs carry over).', ['name'], ['description', 'scope', 'copy_sites_from'], {effect: 'add'})
edit('update_feasibility_project', 'update_project', 'Update a project', 'Change a project\'s name, description, status, owner or scope. Given fields replace the current ones. Changing the owner emails the new owner.', ['project', 'revision'], ['name', 'description', 'status', 'owner', 'scope'],
  {world: true, describe: {revision: 'The project revision you read.', owner: 'The new owner: a member of the workspace, by email address or full name.'}})
edit('delete_feasibility_project', 'delete_project', 'Delete a project', 'Delete a project and everything in it.', ['project'])
edit('archive_feasibility_project', 'archive_project', 'Archive a project', 'Archive a project when the user asks: it is listed apart and read-only until restored. Questionnaires still open for sites are closed (sites can no longer answer; nobody is emailed), only with close_open_questionnaires once the user agreed.', ['project'], ['close_open_questionnaires'],
  {describe: {close_open_questionnaires: 'true only after the user agreed to close the project\'s open questionnaires.'}})
edit('restore_feasibility_project', 'restore_project', 'Restore a project', 'Restore an archived project so it can be changed again. Questionnaires that archiving closed stay closed until reopened.', ['project'])
edit('add_feasibility_note', 'add_note', 'Add a project note', 'Add an internal note to a project.', ['project', 'text'], [], {effect: 'add'})
edit('add_feasibility_site', 'save_site', 'Add a site', 'Add a site the user approved to a project, saved with the source of each claim. New sites start on the Longlist unless stage is Shortlist. Contacts only as the user approved them. No email is sent.', ['project', 'details'], ['stage'],
  {effect: 'add', describe: {stage: 'Longlist (default) or Shortlist.'}})
edit('update_feasibility_site', 'save_site', 'Update a site', 'Change a site\'s details; what is not given is kept. The contact list, when given, replaces the current one.', ['project', 'site', 'details'], [], {describe: site})
edit('remove_feasibility_site', 'remove_site', 'Remove a site', 'Remove a site that has not been sent a questionnaire.', ['project', 'site'], [], {describe: site})
edit('set_feasibility_site_stage', 'set_stage', 'Set a site\'s stage', 'Set the team\'s stage for a site (Longlist or Shortlist before sending, or a decision), or null for the automatic stage, with an optional comment. Nobody is emailed; selection notices go through send_feasibility_email.', ['project', 'site', 'stage'], ['note'], {describe: site})
edit('comment_feasibility_site', 'comment_site', 'Comment on a site', 'Add an internal comment to a site.', ['project', 'site', 'text'], [], {effect: 'add', describe: site})
edit('log_feasibility_site_activity', 'log_site', 'Log site activity', 'Log a meeting, call, note or other activity with a site.', ['project', 'site', 'kind', 'text', 'date'], [], {effect: 'add', describe: {...site, date: 'YYYY-MM-DD.'}})
edit('check_feasibility_qualifications', 'check_qualifications', 'Record qualification checks', 'Record how a site meets the scope\'s facilities and qualifications, with the evidence and its source. Leave what you cannot verify as Unknown.', ['project', 'site', 'fit'], [], {describe: {...site, fit: 'By facility or qualification ID.'}})
edit('update_feasibility_checklist', 'update_checklist', 'Update a site checklist', 'Replace the team\'s own checklist for a site (budget, contract, ethics, initiation visit). Never shown to the site.', ['project', 'site', 'items'], [], {describe: site})
edit('mark_feasibility_cda_final', 'mark_cda_final', 'Mark a CDA final', 'Mark a site\'s returned or agreed CDA final when the user asks; a CDA never becomes final by itself. What waited for it opens to the site. The site is not emailed: to email it, use send_feasibility_email with action mark_cda_final after showing the user the message.', ['project', 'site'], ['note', 'extend_to'],
  {describe: {...site, note: 'A note kept with the final CDA (up to 1000 characters).', extend_to: 'A later deadline for that site, when it has not answered (YYYY-MM-DD).'}})
edit('undo_feasibility_cda_final', 'undo_cda_final', 'Undo a final CDA', 'Undo a site\'s final CDA when the user asks: the CDA is no longer final and what waits for it is held again. Nobody is emailed.', ['project', 'site'], [], {describe: site})
edit('save_feasibility_questionnaire', 'save_questionnaire', 'Save a draft questionnaire', 'Save a draft feasibility questionnaire (not sent), with its CDA settings and deadline. To revise a draft, give questionnaire and its revision. A file the user attached is added to the documents sites receive.', ['project', 'questionnaire_body'], ['questionnaire', 'revision', 'file'],
  {describe: {questionnaire: 'The draft questionnaire ID, to revise it.', revision: 'The draft\'s revision, when revising.'}})
edit('delete_feasibility_questionnaire', 'delete_questionnaire', 'Delete a draft questionnaire', 'Delete a draft questionnaire that has not been sent.', ['project', 'questionnaire'], [], {describe: {questionnaire: 'The draft questionnaire ID.'}})
edit('rate_feasibility_response', 'rate', 'Draft a rating', 'Draft a rating of a submitted response, by assessment criterion or overall, with a comment. It stays a draft until a person changes it.', ['project', 'site', 'criterion', 'rating'], ['comment'], {describe: {...site, criterion: 'A scope assessment criterion ID, or overall.'}})
edit('record_feasibility_selection', 'record_selection', 'Record the selection', 'Record the selection\'s rationale and approver. The selected sites are their stages. Nobody is emailed.', ['project'], ['rationale', 'approver'])
edit('save_feasibility_settings', 'save_settings', 'Save workspace settings', 'Workspace owner: the sender name sites see, the default deadline and the CDA reminder delay.', [], ['org_name', 'settings'])
const viewFields = ['summary', 'view_kind', 'query', 'presentation']
const viewDescribe = {title: 'The view title.', summary: 'One line on what it shows.', view: 'The view ID.', version: 'The version you read.'}
edit('create_feasibility_view', 'create_view', 'Create a custom view', 'Save a custom view in Assessment › Custom views (read_feasibility_view_guide first). Checked: no scripts, frames, forms, event handlers or external resources; up to 200 KB. The save is verified.', ['project', 'title', 'renderer'], viewFields, {effect: 'add', describe: viewDescribe})
edit('update_feasibility_view', 'update_view', 'Revise a custom view', 'Revise a custom view at the version you read. The save is verified.', ['project', 'view', 'version', 'title', 'renderer'], viewFields, {describe: viewDescribe})
edit('save_feasibility_view_values', 'save_view_values', 'Save view values', 'Save an interactive view\'s control values.', ['project', 'view', 'version', 'values'], [], {describe: viewDescribe})
edit('delete_feasibility_view', 'delete_view', 'Delete a custom view', 'Delete a custom view.', ['project', 'view'], [], {describe: viewDescribe})

export const chatgptOperations = operations
