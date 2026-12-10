// TrialAgents Feasibility questionnaire templates, for the assistants only (read_feasibility templates): the app shows
// no template picker and a new project starts blank (docs/SCOPE.md › Templates). Each template is a scope sketch and
// one questionnaire in the schema of docs/QUESTIONNAIRE_SCHEMA.md. The assistant adapts both to the project's scope:
// eligibility rows come from the scope's criteria, grid rows from its facilities or variables, budget lines from the
// visit schedule. Every questionnaire here validates against its own scope sketch (tests/shared.test.mjs).
(() => {
const facilities = [
  {id: 'f1', text: 'Equipment the protocol needs at every visit (for example spirometry, ECG, imaging)', level: 'Required'},
  {id: 'f2', text: '−80 °C freezer with continuous temperature monitoring', level: 'Required'},
  {id: 'f3', text: 'Temperature-controlled storage for the investigational product, with alarms', level: 'Required'},
  {id: 'f4', text: 'Refrigerated centrifuge', level: 'Preferred'},
];
const availability = {id: 'av', text: 'Availability', type: 'choice', options: ['On site', 'Through a partner', 'Not available']};
const details = {id: 'dt', text: 'Details (model, certification, partner)', type: 'text', required: false};
const funnel = (extra = {}) => ({id: 'el', type: 'eligibility', text: 'How many patients would meet each criterion?', mode: 'funnel',
  lead_rows: [{id: 'seen', text: 'Patients with the condition seen at your site'}], final_row: 'Patients meeting all criteria',
  help: 'Each row counts the patients who meet it and every row above it. Count from your records where you can and say in a comment where you estimated.', required: true, ...extra});
const team = {id: 'team', name: 'Site and team', questions: [
  {id: 'pi', type: 'short_text', text: 'Principal investigator: name and role', required: true},
  {id: 'fte', type: 'number', text: 'Study coordinator time available for this study', min: 0, max: 3, step: 0.1, unit: 'FTE', required: true},
  {id: 'gcp', type: 'yes_no', text: 'Do the investigators hold GCP training from the last 3 years?', required: true},
  {id: 'cv', type: 'file', text: 'Principal investigator’s CV, signed and dated in the last 2 years', required: false},
]};
const competing = {id: 'comp', type: 'long_text', text: 'Competing studies: studies in the same population recruiting or planned at your site', required: true};
const startup = {id: 'start', name: 'Start-up', questions: [
  {id: 'weeks', type: 'number', text: 'Weeks from the final protocol to site activation', min: 2, max: 52, unit: 'weeks', metric: 'startup_weeks', required: true},
  {id: 'local', type: 'long_text', text: 'Local requirements: ethics committee, contracts, other approvals and how long each takes', required: true},
]};
const budget = (lines, extra = {}) => ({id: 'bud', name: 'Budget', questions: [{id: 'budget', type: 'budget', text: 'Expected site budget', currency: 'EUR', site_lines: true, required: true, lines, ...extra}]});

const TEMPLATES = [
  {id: 'full_phase23', name: 'Full feasibility, interventional Phase 2/3',
    use: 'A full feasibility for an interventional Phase 2 or 3 study, usually with a CDA that holds the questions until it is final. Adapt the eligibility rows to the scope’s criteria, the facilities grid to the scope’s facilities and the budget lines to the visit schedule.',
    scope: {design: {type: 'Interventional', collection: 'Prospective', phase: 'Phase 2'}, period: {kind: 'year'},
      eligibility: [{id: 'i1', kind: 'Inclusion', text: 'Main diagnosis, as the protocol defines it'}, {id: 'i2', kind: 'Inclusion', text: 'Age and disease-severity criteria'}, {id: 'e1', kind: 'Exclusion', text: 'Main exclusion criterion'}],
      facilities, criteria: [{id: 'c1', text: 'Patient population and recruitment plan'}, {id: 'c2', text: 'Facilities and equipment'}, {id: 'c3', text: 'Investigator and team experience'}, {id: 'c4', text: 'Start-up speed'}, {id: 'c5', text: 'Budget expectations'}]},
    questionnaire: {title: 'Full feasibility questionnaire', cda: {files: [], hold: {overview: false, documents: true, questions: true}},
      instructions: 'Please answer from your own records where you can and say in a comment where you estimated. Enter counts only: never send patient-level data. Questions about the study are welcome until you submit.',
      sections: [team,
        {id: 'exp', name: 'Experience', questions: [
          {id: 'trials', type: 'number', text: 'Interventional trials in this indication at your site in the last 5 years', min: 0, max: 100, unit: 'trials', required: true}, competing,
          {id: 'last', type: 'single_choice', text: 'In your last comparable trial, how did enrolment compare with the target?', options: ['Above target', 'On target', 'Below target', 'No comparable trial'], display: 'radio', required: true}]},
        {id: 'pop', name: 'Patient population', questions: [funnel(),
          {id: 'rate', type: 'number', text: 'Realistic number of patients you could randomise per month', min: 0, max: 20, step: 0.1, unit: 'patients / month', metric: 'enrolment_rate', required: true},
          {id: 'sf', type: 'number', text: 'Expected screen failure', min: 0, max: 100, unit: '%', metric: 'screen_failure', required: true},
          {id: 'from', type: 'multi_choice', text: 'Where would patients come from?', options: ['Own clinic', 'Referrals from other hospitals', 'Patient registry or database', 'Patient organisations', 'Advertising'], required: true}]},
        {id: 'fac', name: 'Facilities and equipment', questions: [{id: 'grid', type: 'grid', text: 'Which of these do you have?', rows_from: 'facilities', columns: [availability, details], required: true}]},
        startup,
        budget([{id: 'b1', text: 'Start-up fee', basis: 'one_off'}, {id: 'b2', text: 'Pharmacy set-up', basis: 'one_off', required: false}, {id: 'b3', text: 'Per completed patient (all visits)', basis: 'per_patient'},
          {id: 'b4', text: 'Screen failure', basis: 'other', basis_text: 'per screen failure'}, {id: 'b5', text: 'Additional procedures not in standard care', basis: 'per_procedure', required: false}, {id: 'b6', text: 'Close-out and archiving', basis: 'one_off'}])]}},
  {id: 'early_phase', name: 'Early phase (Phase 1 or 1b)',
    use: 'For first-in-human, Phase 1 or 1b work: phase 1 unit capacity, overnight stays, intensive PK sampling and safety readiness. Ask about healthy volunteers or patients as the scope says.',
    scope: {design: {type: 'Interventional', collection: 'Prospective', phase: 'Phase 1'}, period: {kind: 'year'},
      eligibility: [{id: 'i1', kind: 'Inclusion', text: 'Population the protocol enrols (healthy volunteers or patients)'}, {id: 'e1', kind: 'Exclusion', text: 'Main exclusion criterion'}],
      facilities: [{id: 'f1', text: 'Phase 1 unit with overnight beds', level: 'Required'}, {id: 'f2', text: 'Resuscitation equipment and ICU access within the hospital', level: 'Required'}, {id: 'f3', text: 'Processing of intensive PK samples within 30 minutes', level: 'Required'}, ...facilities.slice(1, 3)],
      criteria: [{id: 'c1', text: 'Phase 1 capacity and safety readiness'}, {id: 'c2', text: 'Population access'}, {id: 'c3', text: 'Start-up speed'}, {id: 'c4', text: 'Budget expectations'}]},
    questionnaire: {title: 'Early phase feasibility questionnaire', cda: {files: [], hold: {overview: false, documents: true, questions: true}},
      instructions: 'Answer for your Phase 1 unit. Enter counts only: never send patient-level data.',
      sections: [team,
        {id: 'unit', name: 'Phase 1 unit', questions: [
          {id: 'beds', type: 'number', text: 'Overnight beds available for this study', min: 0, max: 200, unit: 'beds', required: true},
          {id: 'fih', type: 'number', text: 'First-in-human studies run in the last 5 years', min: 0, max: 200, unit: 'studies', required: true},
          {id: 'sentinel', type: 'yes_no', text: 'Can you run sentinel dosing with the review period the protocol needs?', required: true},
          {id: 'grid', type: 'grid', text: 'Which of these do you have?', rows_from: 'facilities', columns: [availability, details], required: true}]},
        {id: 'pop', name: 'Population', questions: [funnel({lead_rows: [{id: 'panel', text: 'People on your volunteer or patient panel who could be approached'}]}),
          {id: 'rate', type: 'number', text: 'Participants you could dose per month', min: 0, max: 100, step: 0.5, unit: 'participants / month', metric: 'enrolment_rate', required: true}]},
        startup,
        budget([{id: 'b1', text: 'Start-up fee', basis: 'one_off'}, {id: 'b2', text: 'Per participant (all visits and overnight stays)', basis: 'per_patient'}, {id: 'b3', text: 'Per PK profile', basis: 'per_procedure'}, {id: 'b4', text: 'Close-out and archiving', basis: 'one_off'}])]}},
  {id: 'pre_screen', name: 'Pre-screen',
    use: 'A short first questionnaire, usually sent in parallel with the CDA (nothing waits), to find out whether a site sees the population and is interested before a full feasibility months later.',
    scope: {design: {type: 'Interventional', collection: 'Prospective'}, period: {kind: 'year'},
      eligibility: [{id: 'i1', kind: 'Inclusion', text: 'Main diagnosis'}, {id: 'e1', kind: 'Exclusion', text: 'Main exclusion criterion'}],
      criteria: [{id: 'c1', text: 'Patient population'}, {id: 'c2', text: 'Interest and capacity'}]},
    questionnaire: {title: 'Pre-screen questionnaire', cda: {files: [], hold: {overview: false, documents: false, questions: false}},
      instructions: 'A few questions to see whether the study fits your site. A full feasibility questionnaire follows for interested sites. Enter counts only.',
      sections: [
        {id: 'fit', name: 'Interest and population', questions: [
          {id: 'interest', type: 'single_choice', text: 'Would your site be interested in this study?', options: ['Yes', 'Possibly, depending on the protocol', 'No'], display: 'radio', required: true},
          {id: 'el', type: 'eligibility', text: 'Roughly how many patients would meet these criteria?', mode: 'per_criterion', final_row: 'Patients meeting all criteria', required: true},
          competing,
          {id: 'capacity', type: 'yes_no', text: 'Do you have a study coordinator who could support this study?', required: true}]}]}},
  {id: 'retrospective', name: 'Retrospective chart review (non-interventional)',
    use: 'For non-interventional work on existing records: counts over a look-back window and how each variable is recorded. Set the scope’s period to the look-back window and its variables to what the study extracts.',
    scope: {design: {type: 'Non-interventional', collection: 'Retrospective'}, period: {kind: 'lookback', from: '2021-01-01', to: '2025-12-31'},
      eligibility: [{id: 'i1', kind: 'Inclusion', text: 'Diagnosis recorded in the look-back window'}, {id: 'i2', kind: 'Inclusion', text: 'At least 12 months of follow-up recorded'}, {id: 'e1', kind: 'Exclusion', text: 'Enrolled in an interventional trial during follow-up'}],
      variables: [{id: 'v1', text: 'Date of diagnosis'}, {id: 'v2', text: 'Treatment lines and dates'}, {id: 'v3', text: 'Main outcome measure', def: 'As the protocol defines it'}],
      criteria: [{id: 'c1', text: 'Patients in the look-back window'}, {id: 'c2', text: 'Data completeness'}, {id: 'c3', text: 'Approvals and timelines'}]},
    questionnaire: {title: 'Chart review feasibility questionnaire',
      instructions: 'Count from your records over the look-back window shown. Enter counts only: never send patient-level data.',
      sections: [
        {id: 'pop', name: 'Patients in the look-back window', questions: [{id: 'el', type: 'eligibility', text: 'How many patients would meet each criterion in the look-back window?', mode: 'funnel', final_row: 'Patients meeting all criteria', required: true}]},
        {id: 'data', name: 'Data', questions: [
          {id: 'vars', type: 'grid', text: 'How is each variable recorded?', rows_from: 'variables', required: true, columns: [
            {id: 'rec', text: 'Recorded routinely', type: 'yes_no'}, {id: 'where', text: 'Where', type: 'choice', options: ['Structured EHR', 'Free text', 'Paper', 'Registry', 'Lab system']},
            {id: 'pct', text: 'Completeness', type: 'percent'}, {id: 'coding', text: 'Coding', type: 'text', required: false}]},
          {id: 'ehr', type: 'short_text', text: 'Electronic health record system', required: true}]},
        {id: 'approvals', name: 'Approvals', questions: [
          {id: 'weeks', type: 'number', text: 'Weeks to obtain the approvals needed for a chart review', min: 1, max: 52, unit: 'weeks', metric: 'startup_weeks', required: true},
          {id: 'local', type: 'long_text', text: 'Approvals needed (ethics, data protection, data access committee) and who extracts the data', required: true}]},
        budget([{id: 'b1', text: 'Set-up and approvals', basis: 'one_off'}, {id: 'b2', text: 'Per patient record extracted', basis: 'per_patient'}])]}},
  {id: 'registry_nis', name: 'Prospective registry or non-interventional study',
    use: 'For a prospective registry or non-interventional study: the population seen per year or per month, routine care visits, variables captured in routine practice and recruitment capacity.',
    scope: {design: {type: 'Non-interventional', collection: 'Prospective'}, period: {kind: 'year'},
      eligibility: [{id: 'i1', kind: 'Inclusion', text: 'Patients treated in routine care for the condition'}, {id: 'e1', kind: 'Exclusion', text: 'Taking part in an interventional trial'}],
      variables: [{id: 'v1', text: 'Disease activity score'}, {id: 'v2', text: 'Patient-reported outcome', def: 'As the protocol defines it'}, {id: 'v3', text: 'Adverse events'}],
      criteria: [{id: 'c1', text: 'Patients seen in routine care'}, {id: 'c2', text: 'Data captured in routine practice'}, {id: 'c3', text: 'Recruitment capacity'}]},
    questionnaire: {title: 'Registry feasibility questionnaire',
      instructions: 'Answer for routine care at your site. Enter counts only: never send patient-level data.',
      sections: [
        {id: 'pop', name: 'Population', questions: [funnel({mode: 'per_criterion'}),
          {id: 'rate', type: 'number', text: 'Patients you could enrol per month', min: 0, max: 100, step: 0.5, unit: 'patients / month', metric: 'enrolment_rate', required: true}]},
        {id: 'data', name: 'Data captured in routine practice', questions: [
          {id: 'vars', type: 'grid', text: 'How is each variable recorded today?', rows_from: 'variables', required: true, columns: [
            {id: 'rec', text: 'Recorded routinely', type: 'yes_no'}, {id: 'where', text: 'Where', type: 'choice', options: ['Structured EHR', 'Free text', 'Paper', 'Registry']},
            {id: 'pct', text: 'Completeness', type: 'percent'}]},
          {id: 'visits', type: 'number', text: 'Routine visits a year for a typical patient', min: 0, max: 52, unit: 'visits', required: true}]},
        startup,
        budget([{id: 'b1', text: 'Set-up', basis: 'one_off'}, {id: 'b2', text: 'Per patient per year of follow-up', basis: 'per_patient'}, {id: 'b3', text: 'Per visit documented', basis: 'per_visit', required: false}])]}},
];

const api = {TEMPLATES, list: () => TEMPLATES.map(t => ({id: t.id, name: t.name, use: t.use})), get: id => TEMPLATES.find(t => t.id === id)};
if (typeof window !== 'undefined') window.FEASIBILITY_TEMPLATES = api;
if (typeof globalThis !== 'undefined') globalThis.FEASIBILITY_TEMPLATES = api;
})();
