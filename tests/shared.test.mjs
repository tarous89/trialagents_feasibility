// Step 1: the shared modules (app/shared/*.js), against the schema document and the prototype's example data.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {FIXTURE, snapshot, ST, QN, V, T} from './fixture.mjs'

const doc = readFileSync(new URL('../docs/QUESTIONNAIRE_SCHEMA.md', import.meta.url), 'utf8')
const blocks = [...doc.matchAll(/```json\n([\s\S]*?)```/g)].map(m => m[1])
// The scope the schema's examples refer to (criteria i1–i3, e1–e2; facilities; variables).
const SCOPE = {eligibility: [{id: 'i1', kind: 'Inclusion', text: 'Aged 40 or over'}, {id: 'i2', kind: 'Inclusion', text: 'IPF diagnosed in the last 5 years'}, {id: 'i3', kind: 'Inclusion', text: 'FVC 45% or more'},
  {id: 'e1', kind: 'Exclusion', text: 'Airway obstruction'}, {id: 'e2', kind: 'Exclusion', text: 'Recent exacerbation'}],
  facilities: [{id: 'f1', text: 'Spirometry', level: 'Required'}], variables: [{id: 'v1', text: 'Date of diagnosis'}]}
const wrap = q => ({title: 'Test', sections: [{id: 's1', name: 'Section', questions: [q]}]})
const refuses = (body, pattern, scope = SCOPE) => assert.throws(() => QN.validate(body, scope), e => { assert.equal(e.status, 400); assert.match(e.message, pattern); assert.ok(/^[A-Z]/.test(e.message) && !/undefined|\[object/.test(e.message), 'readable: ' + e.message); return true })

test('every JSON example in QUESTIONNAIRE_SCHEMA.md validates', () => {
  assert.ok(blocks.length >= 4, 'the schema has its examples')
  const [questionnaire, ...questions] = blocks
  const fq = JSON.parse(questionnaire.replace('/* questions, see below */', ''))
  fq.sections[0].questions = questions.map(b => JSON.parse(b))
  const v = QN.validate(fq, SCOPE)
  assert.equal(v.title, 'Full feasibility questionnaire')
  assert.deepEqual(v.cda.hold, {overview: false, documents: true, questions: true})
  assert.deepEqual(QN.questions(v).map(q => q.type), ['eligibility', 'grid', 'budget'])
  // And their answers, in the shapes the schema gives.
  const [el, grid, budget] = QN.questions(v)
  assert.equal(QN.answerError(el, {rows: {seen: {n: 410}, i1: {n: 42, comment: 'From the registry'}, all: {n: 30}}}, SCOPE), null)
  assert.equal(QN.answerError(grid, {rows: {f1: {av: 'On site', dt: 'Certified', comment: 'Since 2025'}, r9: {av: 'Not available'}}}, SCOPE), null)
  assert.equal(QN.answerError(budget, {lines: {b1: {amount: 4500, comment: '…'}}, added: [{text: 'Radiation protection', basis: 'one_off', amount: 900}]}, SCOPE), null)
  assert.ok(QN.answered(el, {rows: {all: {n: 0}}}) && !QN.answered(el, {rows: {}}))
})

test('each broken variant is refused with a readable message', () => {
  const [, elB, gridB, budB] = blocks.map(b => b.includes('/*') ? null : JSON.parse(b))
  refuses(wrap({...elB, criteria: ['i1', 'x9']}), /criterion "x9" is not an eligibility criterion/)
  refuses(wrap({...elB, mode: 'cascade'}), /mode is per_criterion or funnel/)
  refuses(wrap({...elB, lead_rows: [{id: 'i1', text: 'Duplicate'}]}), /row ids must be unique; "i1"/)
  refuses(wrap({...gridB, rows_from: 'variables', rows: []}), /grid|columns|rows/, {...SCOPE, variables: []})
  refuses(wrap({...gridB, columns: [{id: 'av', text: 'A', type: 'choice', options: ['Only one']}]}), /choice column needs at least two options/)
  refuses(wrap({...gridB, columns: [...gridB.columns, gridB.columns[0]]}), /column ids must be unique/)
  refuses(wrap({...gridB, columns: Array.from({length: 13}, (_, i) => ({id: 'c' + i, text: 'C', type: 'text'}))}), /1 to 12 columns/)
  refuses(wrap({...budB, lines: [{id: 'b1', text: 'Fee', basis: 'per_hour'}]}), /basis \(one_off/)
  refuses(wrap({...budB, lines: [{id: 'b1', text: 'Archiving', basis: 'other'}]}), /needs basis_text/)
  refuses(wrap({...budB, lines: [{id: 'b1', text: 'A', basis: 'one_off'}, {id: 'b1', text: 'B', basis: 'one_off'}]}), /line ids must be unique/)
  refuses(wrap({id: 'q', type: 'matrix', text: 'Unknown'}), /unknown type "matrix"/)
  refuses(wrap({id: 'q', type: 'single_choice', text: 'One', options: ['A']}), /at least two options/)
  refuses(wrap({id: 'q', type: 'number', text: 'N', min: 5, max: 1}), /minimum must not exceed/)
  refuses(wrap({id: 'q', type: 'short_text', text: 'Rate', metric: 'enrolment_rate'}), /goes on a number question/)
  refuses({title: 'T', sections: [{id: 's', name: 'S', questions: [{id: 'a', type: 'number', text: 'A', metric: 'startup_weeks'}, {id: 'b', type: 'number', text: 'B', metric: 'startup_weeks'}]}]}, /use it once per questionnaire/)
  refuses({title: 'T', sections: [{id: 's', name: 'S', questions: [{id: 'a', type: 'yes_no', text: 'A'}, {id: 'a', type: 'yes_no', text: 'B'}]}]}, /Question ids must be unique/)
  refuses({title: 'T', cda: {preset: 'Sometimes'}}, /preset is one of/)
  refuses({title: '', sections: []}, /Name the questionnaire/)
  refuses({title: 'T', deadline: '2026-02-30'}, /deadline is a date/)
  refuses({title: 'T', colour: 'red'}, /does not take colour/)
  // Answers
  const el = QN.validate(wrap(elB), SCOPE).sections[0].questions[0]
  assert.match(QN.answerError(el, {rows: {i1: {n: -1}}}, SCOPE), /whole number of patients/)
  assert.match(QN.answerError(el, {rows: {zz: {n: 1}}}, SCOPE), /each row/)
  const bud = QN.validate(wrap({...budB, site_lines: false}), SCOPE).sections[0].questions[0]
  assert.match(QN.answerError(bud, {lines: {}, added: [{text: 'X', basis: 'one_off', amount: 1}]}, SCOPE), /takes no added lines/)
})

test('the CDA presets and the limits', () => {
  for (const [name, hold] of Object.entries(QN.PRESETS)) {
    assert.deepEqual(QN.validate({title: 'T', cda: {preset: name}}, SCOPE).cda.hold, hold)
    assert.equal(QN.presetOf(hold), name)
  }
  assert.equal(QN.validate({title: 'T'}, SCOPE).cda, null)
  refuses({title: 'T', sections: Array.from({length: 31}, (_, i) => ({id: 's' + i, name: 'S', questions: []}))}, /At most 30 sections/)
  refuses(wrap({id: 'q', type: 'grid', text: 'G', rows: Array.from({length: 51}, (_, i) => ({id: 'r' + i, text: 'R'})), columns: [{id: 'c', text: 'C', type: 'text'}]}), /at most 50 rows/)
})

test('every template validates against its own scope sketch', () => {
  assert.equal(T.TEMPLATES.length, 5)
  for (const t of T.TEMPLATES) {
    const v = QN.validate(t.questionnaire, t.scope)
    assert.ok(QN.questions(v).length >= 3, t.id)
    assert.ok(t.use.length > 40, t.id)
  }
  const types = new Set(T.TEMPLATES.flatMap(t => QN.questions(t.questionnaire).map(q => q.type)))
  for (const k of ['eligibility', 'grid', 'budget']) assert.ok(types.has(k), k)
})

test('the prototype questionnaires validate against their scopes', () => {
  for (const p of FIXTURE.projects) for (const fq of p.questionnaires) {
    const {id, title, instructions, sections, cda} = fq
    assert.doesNotThrow(() => QN.validate({id, title, instructions, sections, cda: cda ? {files: [], hold: cda.hold} : null}, p.scope), p.id + '/' + fq.id)
  }
})

// The stages the prototype showed before the rule moved to app/shared/stages.js (computed from its 1-model.js).
const SHOWN = {p1: {s1: 'Pre-selected', s2: 'FQ received', s3: 'FQ received', s4: 'CDA pending', s5: 'FQ sent', s6: 'CDA pending', s7: 'On hold', s8: 'Longlist'},
  p2: {s21: 'Selected', s22: 'Selected', s23: 'Backup', s24: 'Not selected'}}
test('stageOf() gives the stage the prototype shows for every site of the fixture', () => {
  // The prototype's own model, which now imports the shared rule.
  globalThis.window = globalThis
  globalThis.document = {querySelector() {}, querySelectorAll() { return [] }}
  const model = readFileSync(new URL('../prototype/src/app/1-model.js', import.meta.url), 'utf8')
  const {D, stageOf} = new Function(model + '\nreturn {D, stageOf};')()
  for (const p of D.projects) for (const v of p.sites) {
    assert.equal(stageOf(p, v), SHOWN[p.id][v.id], p.id + '/' + v.id + ' in the prototype')
    // And from the server's snapshot of the same records.
    const s = snapshot(p)
    assert.equal(ST.ofSnapshot(s, s.sites.find(x => x.id === v.id)), SHOWN[p.id][v.id], p.id + '/' + v.id + ' from the snapshot')
  }
  assert.equal(ST.stage({stored: 'Shortlist'}), 'Shortlist')
  assert.equal(ST.stage({stored: null}), 'Longlist')
  assert.equal(ST.stage({stored: 'Shortlist', sent: true, cda: 'Returned'}), 'CDA pending')
  assert.equal(ST.stage({stored: 'Backup', sent: true, declined: true}), 'Backup')
  assert.equal(ST.stage({sent: true, noResponse: true}), 'No response')
})

test('every dataset produces rows from the example project', () => {
  const s = snapshot(FIXTURE.projects.find(p => p.id === 'p1'))
  for (const [k, d] of Object.entries(V.DATASETS)) {
    const rows = d.rows(s)
    assert.ok(rows.length > 0, k + ' has rows')
    for (const r of rows) assert.deepEqual(Object.keys(r), d.fields, k + ' rows carry exactly the listed fields')
  }
  const ind = V.run(s, {dataset: 'indicators', fields: ['site', 'eligible_patients', 'enrolment_per_month', 'weeks_to_activation'], sort: 'eligible_patients', descending: true})
  assert.deepEqual(ind.rows[0], {site: 'CHU Val-de-Saône', eligible_patients: 120, enrolment_per_month: 1.5, weeks_to_activation: 22})
  assert.deepEqual(V.run(s, {dataset: 'sites', group: 'stage'}).groups.find(g => g.key === 'CDA pending').count, 2)
  const cda = V.run(s, {dataset: 'cda', where: [{field: 'status', op: 'eq', value: 'Returned'}], fields: ['site']}).rows
  assert.deepEqual(cda, [{site: 'Ospedale San Lorenzo'}])
  const budget = V.DATASETS.budget.rows(s).filter(r => r.added_by_site)
  assert.deepEqual(budget.map(r => [r.site, r.line, r.amount]), [['Klinikum Nordstadt', 'Radiation protection application', 900]])
  assert.throws(() => V.checkQuery({dataset: 'vendors'}), /Unknown dataset; use one of sites, eligibility/)
})
