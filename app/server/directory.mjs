// The site directory: ranked sites and investigators for EU/EEA interventional work, from the same TrialAgents Intel
// search as Site Agent (intel_mcp POST /internal/site-agent/search, Bearer REPORT_PLAN_SERVICE_TOKEN). Only the
// assistants use it (read_feasibility directory); the app adds sites by hand.
//
// The Intel search can take minutes on a large cohort and runs two at a time, while the MCP ingress allows 120 s. So a
// search runs as a job, kept in feasibility.directory_job by the hash of its criteria for an hour:
//   1. the first call starts it (Intel answers at once when its 90-minute result cache has the cohort);
//   2. if it is not done within 90 s, the call returns {status: 'running'} and the assistant asks again with the same
//      criteria, which waits on the same job;
//   3. a busy answer (429) becomes "The site directory is busy; try again in a minute" and is not kept.
// Counts are recorded experience on CTIS trial applications, not capability or availability. Recorded contact emails
// pass through, labelled as unverified (decision D1, 10 Dec 2026); an assistant adds one only once the user approves.
// fetch is injected, so the tests use a stub.
import {createHash} from 'node:crypto'
import {FeasibilityError, check} from './rules.mjs'

export const THERAPEUTIC_AREAS = ['Solid Tumor Oncology', 'Haematological Malignancies', 'Blood Disorders', 'Cardiology', 'Neurology', 'Immunology', 'Rheumatology', 'Allergy',
  'Infectious Disease', 'Endocrinology', 'Metabolic Disorders', 'Respiratory', 'Gastroenterology', 'Hepatology', 'Dermatology', 'Musculoskeletal', 'Ophthalmology', 'Otolaryngology',
  'Oral Health and Dentistry', 'Nephrology', 'Psychiatry', 'Pain Medicine', 'Gynecology', 'Obstetrics', 'Reproductive Medicine', 'Urology', 'Emergency Medicine', 'Critical Care',
  'Surgery and Perioperative Care', 'Transplantation', 'Trauma and Injury', 'Genetic and Congenital Disorders', 'Nutrition', 'Other']
export const MODALITIES = ['Small molecule', 'Monoclonal antibody', 'Bispecific antibody', 'ADC', 'Other antibody', 'Cell therapy', 'Gene therapy', 'mRNA', 'Oligonucleotide', 'Other RNA',
  'Peptide/protein/enzyme', 'Vaccine', 'Radiopharmaceutical', 'Diagnostic agent', 'Other biologic', 'Medical device', 'Procedure', 'Other']
export const COUNTRIES = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IS', 'IE', 'IT', 'LV', 'LI', 'LT', 'LU', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE']
export const COVERAGE = 'TrialAgents Intel: sites and investigators recorded on EU/EEA clinical-trial applications in CTIS. It does not cover other regions, non-interventional work or sites never named on an application. Trial counts are recorded experience, not capability or availability. Use web search and the user’s own lists for the rest.'
export const CONTACT_NOTE = 'recorded on a CTIS trial application; not verified as a current contact'
export const BUSY = 'The site directory is busy; try again in a minute'
export const SEARCH_PATH = '/internal/site-agent/search'
const KEEP_MS = 3600000

export function directoryGuide() {
  return {therapeutic_areas: THERAPEUTIC_AREAS, modalities: MODALITIES, countries: COUNTRIES, phases: [1, 2, 3, 4], lists: ['sites', 'investigators'], sizes: [10, 25, 50],
    coverage: COVERAGE, contacts: 'Contact emails come from CTIS trial applications: ' + CONTACT_NOTE + '. Offer them to the user as unverified and add one as a site contact only once the user approves it; never search elsewhere for people’s contact details.',
    how: 'Give 1 to 4 therapeutic_areas from the list and at least one disease term; countries are EU/EEA two-letter codes. A search can take a few minutes: when the answer is {status: "running"}, ask again with the same criteria.'}
}

// The Site Agent criteria, cleaned as Intel expects them (intel_mcp site_search.Criteria). Unknown values are refused
// with the accepted list, rather than silently widening the search.
export function criteria(input = {}) {
  const list = v => Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : [v]
  const pick = (values, allowed, what) => list(values).map(x => {
    const hit = allowed.find(a => String(a).toLowerCase() === String(x).trim().toLowerCase())
    check(hit !== undefined, 'Unknown ' + what + ' "' + x + '"; use ' + allowed.join(', '))
    return hit
  })
  const therapeutic_areas = pick(input.therapeutic_areas, THERAPEUTIC_AREAS, 'therapeutic area')
  check(therapeutic_areas.length >= 1 && therapeutic_areas.length <= 4, 'Give 1 to 4 therapeutic_areas (read_feasibility directory_guide lists them)')
  const disease_terms = list(input.disease_terms).map(x => String(x).trim())
  check(disease_terms.length >= 1 && disease_terms.length <= 10 && disease_terms.every(x => x.length >= 2 && x.length <= 120), 'Give 1 to 10 disease_terms of 2 to 120 characters')
  const countries = pick(list(input.countries).map(c => String(c).toUpperCase()), COUNTRIES, 'country (EU/EEA two-letter code)')
  const phases = list(input.phases).map(p => Number(String(p).replace(/^phase\s*/i, '')))
  check(phases.every(p => [1, 2, 3, 4].includes(p)), 'Phases are 1, 2, 3 or 4')
  const modalities = pick(input.modalities, MODALITIES, 'modality')
  return {sufficient_context: true, therapeutic_areas, disease_terms, countries: [...new Set(countries)], phases: [...new Set(phases)].sort(), modalities, paediatric_relevant: input.paediatric_relevant === true}
}
const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(y => [y, x[y]])) : x)
export const jobKey = request => createHash('sha256').update(canon(request)).digest('hex')

const contact = c => c && c.email ? {name: c.name || '', email: c.email, note: CONTACT_NOTE} : c && c.name ? {name: c.name, email: null} : null
const evidence = m => (m?.evidence || []).slice(0, 3).map(e => ({trial: e.id, title: e.title}))
// Intel's rows, as assistants read them: counts, evidence trials, and recorded contacts labelled.
export function present(raw, {kind, page, size, premium}) {
  const m = r => r.metrics || {}
  const sites = (raw.sites || []).map(r => ({id: r.id, name: r.name, country: r.country, rank: r.rank ?? null,
    trials_in_therapeutic_area: m(r).therapeuticAreaTrials ?? null, trials_in_disease: m(r).diseaseMatchedTrials ?? null, phase_matched_trials: m(r).phaseMatchedTrials ?? null,
    latest_trial_year: m(r).latestTrialYear ?? null, top_sponsors: (m(r).sponsors || []).slice(0, 3).map(s => s.name), evidence: evidence(m(r)),
    recorded_contact: contact(r.contact),
    investigators: (r.matchedPIs || []).map(p => ({name: p.name, department: p.department || '', email: p.email || null, ...(p.email ? {email_note: CONTACT_NOTE} : {}), trials_in_therapeutic_area: p.taTrials ?? null, trials_in_disease: p.indicationTrials ?? null}))}))
  const investigators = (raw.pis || []).map(r => ({id: r.id, name: r.name, department: r.department || '', email: r.email || null, ...(r.email ? {email_note: CONTACT_NOTE} : {}),
    sites: (r.sites || []).map(s => ({name: s.name, country: s.country})), trials_in_therapeutic_area: m(r).therapeuticAreaTrials ?? null, trials_in_disease: m(r).diseaseMatchedTrials ?? null,
    latest_trial_year: m(r).latestTrialYear ?? null, evidence: evidence(m(r))}))
  const pg = raw.page || {}, total = pg.total ?? (kind === 'sites' ? raw.counts?.sites : raw.counts?.pis) ?? (kind === 'sites' ? sites.length : investigators.length)
  const out = {status: 'done', list: kind === 'sites' ? 'sites' : 'investigators', page: pg.page ?? page, size: pg.size ?? size, pages: pg.pages ?? Math.max(1, Math.ceil(total / size)), total,
    rows: kind === 'sites' ? sites : investigators, coverage: COVERAGE + (raw.coverage?.scope ? ' Intel: ' + raw.coverage.scope : ''), contacts: 'Contact emails are ' + CONTACT_NOTE + '.'}
  // Beyond the first 10 rows needs a paid workspace, as in Intel and Site Agent; the answer says more exist without
  // naming a plan.
  if (!premium && total > 10) out.more = 'More results exist (' + total + ' in all); this workspace shows the first 10.'
  return out
}

// In-process jobs, so a second call waits on the same promise; other processes see the row and poll it.
const running = new Map()
const sleep = ms => new Promise(ok => { const t = setTimeout(ok, ms); t.unref?.() })

export async function directorySearch(db, input = {}, {fetch = globalThis.fetch, base = 'https://mcp.trialagents.com', token, premium = false, wait = 90000, poll = 2000} = {}) {
  check(token, 'The site directory is not configured', 503)
  const c = criteria(input)
  const kind = ['investigators', 'pis'].includes(input.list) ? 'pis' : 'sites'
  const page = premium && Number.isInteger(input.page) && input.page > 0 ? input.page : 1
  const size = premium && [10, 25, 50].includes(input.size) ? input.size : 10
  const request = {criteria: c, page: {kind, page, size}}, key = jobKey(request), shape = {kind, page, size, premium}
  const found = await db.transaction(async q => {
    await q("DELETE FROM feasibility.directory_job WHERE started_at<now()-interval '1 hour'", [])
    return (await q('SELECT status,result,error,started_at FROM feasibility.directory_job WHERE key=$1', [key]))[0]
  })
  if (found?.status === 'done') return present(found.result, shape)
  let job = running.get(key)
  if (!job && found?.status === 'running' && Date.now() - new Date(found.started_at).getTime() < 6 * 60000) {
    // Another process runs it: poll its row.
    const until = Date.now() + wait
    while (Date.now() < until) {
      await sleep(poll)
      const row = await db.transaction(async q => (await q('SELECT status,result FROM feasibility.directory_job WHERE key=$1', [key]))[0])
      if (row?.status === 'done') return present(row.result, shape)
      if (!row || row.status === 'failed') break
    }
    if (Date.now() >= until) return {status: 'running', message: 'The search is still running in TrialAgents Intel. Ask again with the same criteria in a minute.'}
  }
  if (!job) {
    await db.transaction(q => q(`INSERT INTO feasibility.directory_job(key,criteria,status) VALUES($1,$2,'running')
      ON CONFLICT(key) DO UPDATE SET status='running',result=NULL,error=NULL,started_at=now(),finished_at=NULL`, [key, JSON.stringify(request)]))
    job = (async () => {
      let res
      try {
        res = await fetch(base.replace(/\/+$/, '') + SEARCH_PATH, {method: 'POST', headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'}, body: JSON.stringify(request), signal: AbortSignal.timeout(330000)})
      } catch { throw new FeasibilityError(503, 'The site directory did not answer; try again shortly') }
      const body = await res.json().catch(() => ({}))
      if (res.status === 429) throw new FeasibilityError(429, BUSY)
      if (res.status === 400 || res.status === 422) throw new FeasibilityError(400, 'The site directory refused the search: ' + String(body.error || body.detail || 'invalid criteria').slice(0, 300))
      if (!res.ok) throw new FeasibilityError(503, 'The site directory could not complete the search; try again shortly')
      return body
    })().then(async result => {
      await db.transaction(q => q("UPDATE feasibility.directory_job SET status='done',result=$2,finished_at=now() WHERE key=$1", [key, JSON.stringify(result)]))
      return result
    }, async e => {
      // Failures are not kept: the next call tries again.
      await db.transaction(q => q('DELETE FROM feasibility.directory_job WHERE key=$1', [key])).catch(() => {})
      throw e
    }).finally(() => running.delete(key))
    running.set(key, job)
  }
  let timer
  const out = await Promise.race([job.then(r => ({r})), new Promise(ok => { timer = setTimeout(() => ok(null), wait); timer.unref?.() })])
  clearTimeout(timer)
  if (!out) { job.catch(() => {}); return {status: 'running', message: 'The search is still running in TrialAgents Intel. Ask again with the same criteria in a minute.'} }
  return present(out.r, shape)
}
