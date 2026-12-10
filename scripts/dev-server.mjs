// Local server for development and the browser test (copied from TrialAgents Outsource's): the built page
// (npm run build), the APIs on the real server code with an in-memory PGlite database behind the host-db stand-in
// (as Intel's shared client behaves), a stand-in sign-in, and the outbox delivered to memory instead of Resend. Not used
// in production, where the Intel app serves Feasibility (integration/intel-app).
//   node scripts/dev-server.mjs [port]
// Sign in at /auth with any email. /dev/plan?plan=premium makes your workspace paid (plan=free lapses it);
// /dev/mail lists delivered emails (with site links) as JSON. The site directory answers from a fixed stub.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {PGlite} from '@electric-sql/pglite'
import {hostDb} from '../tests/host-db.mjs'
import {feasibility} from '../app/server/store.mjs'
import {respond} from '../app/server/respond.mjs'
import {deliverMail} from '../app/server/mail.mjs'
import {liveHub, openStream, streamHeaders, UUID} from '../app/server/live.mjs'

// A stand-in for the TrialAgents Intel site search (docs/PRODUCTION.md › Site directory).
const directoryStub = async () => ({ok: true, status: 200, json: async () => ({sites: [{id: 'x1', name: 'Example University Hospital', country: 'DE', rank: 1, contact: {name: 'Dr Example', email: 'trials@hospital.example'}, matchedPIs: [], metrics: {therapeuticAreaTrials: 5, diseaseMatchedTrials: 2, latestTrialYear: 2026, sponsors: [], evidence: []}}], pis: [], counts: {sites: 1, pis: 0}})})

export async function startDevServer(port = 4317) {
  const here = p => new URL(p, import.meta.url)
  const pg = new PGlite()
  await pg.exec(await readFile(here('../app/server/schema.sql'), 'utf8'))
  const db = hostDb(pg)
  const origin = 'http://localhost:' + port
  // Stand-in for the host's account records (Personal and Support in an assistant panel).
  const people = new Map(), support = []
  const account = {read: async u => people.get(u.id) ?? {email: u.email, firstName: u.firstName ?? '', lastName: u.lastName ?? '', organization: ''},
    save: async (u, x) => { people.set(u.id, {email: u.email, ...x}); return people.get(u.id) }, support: async (u, message) => { support.push({email: u.email, message}) }}
  const sponsor = feasibility(db, {origin, account, directory: {fetch: directoryStub, base: origin, token: 'dev'}}), site = respond(db, {origin})
  const hub = liveHub((channel, fn) => pg.listen(channel, fn))
  const mail = []
  const timer = setInterval(() => deliverMail(db, async m => { mail.push(m) }).catch(() => {}), 500)
  const userOf = req => {
    const email = /(?:^|;\s*)dev_user=([^;]+)/.exec(req.headers.cookie || '')?.[1]
    if (!email) return null
    const e = decodeURIComponent(email), [first, last = 'Example'] = e.split('@')[0].split(/[._]/).map(w => w.replace(/^./, c => c.toUpperCase()))
    return {id: 'dev:' + createHash('sha256').update(e).digest('hex').slice(0, 16), email: e, firstName: first, lastName: last}
  }
  const body = req => new Promise((ok, fail) => { let s = ''; req.on('data', c => { s += c; if (s.length > 30e6) fail(new Error('Too large')) }); req.on('end', () => ok(s)); req.on('error', fail) })
  const send = (res, status, type, data, headers = {}) => { res.writeHead(status, {'Content-Type': type, 'Cache-Control': 'no-store', ...headers}); res.end(data) }
  const json = (res, status, data) => send(res, status, 'application/json', JSON.stringify(data))
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, origin), user = userOf(req)
    try {
      if (req.method === 'POST' && (url.pathname === '/api/feasibility' || url.pathname === '/api/feasibility/respond')) {
        if (!user) return json(res, 401, {error: 'Sign in to continue'})
        const request = JSON.parse(await body(req))
        try { return json(res, 200, await (url.pathname.endsWith('/respond') ? site(user, request) : sponsor(user, request, 'web'))) }
        catch (e) { return json(res, e.status || 500, {error: e.status ? e.message : 'Something went wrong'}) }
      }
      if (req.method === 'GET' && url.pathname === '/api/feasibility/events') {
        const workspace = url.searchParams.get('workspace') || ''
        if (!user) return json(res, 401, {error: 'Sign in to continue'})
        if (!UUID.test(workspace)) return json(res, 400, {error: 'Choose a workspace'})
        const latest = async () => (await sponsor(user, {op: 'activity.latest', workspace}, 'web')).latest
        try { await latest() } catch (e) { return json(res, e.status || 500, {error: e.message}) }
        res.writeHead(200, streamHeaders)
        const stop = await openStream({hub, workspace, latest, write: t => res.write(t)})
        req.on('close', stop)
        return
      }
      if (url.pathname === '/api/auth/logout') return send(res, 200, 'text/plain', 'ok', {'Set-Cookie': 'dev_user=; Path=/; Max-Age=0'})
      if (url.pathname.startsWith('/api/account/')) return json(res, 200, {connected: false})
      if (url.pathname === '/auth') {
        if (req.method === 'POST') { const f = new URLSearchParams(await body(req)), back = f.get('return') || '/'; return send(res, 303, 'text/plain', '', {'Set-Cookie': 'dev_user=' + encodeURIComponent(f.get('email')) + '; Path=/; SameSite=Lax', Location: back.startsWith('/') ? back : '/'}) }
        return send(res, 200, 'text/html', '<!doctype html><title>Sign in</title><form method="post"><h1>Sign in (development)</h1><input type="hidden" name="return" value="' + (url.searchParams.get('return') || '/').replace(/"/g, '') + '"><input name="email" type="email" required placeholder="you@example.com"><button>Sign in</button></form>')
      }
      if (url.pathname === '/dev/plan' && user) {
        if (url.searchParams.get('plan') === 'free') await pg.query("UPDATE feasibility.workspace SET paid_until=now()-interval '1 day' WHERE owner_id=$1", [user.id])
        else await pg.query("UPDATE feasibility.workspace SET plan='premium',paid_until=now()+interval '1 month',suspended=false WHERE owner_id=$1", [user.id])
        return json(res, 200, {ok: true})
      }
      if (url.pathname === '/dev/mail') return json(res, 200, mail.map(m => ({to: m.to, subject: m.subject, from: m.from, link: (m.text.match(/https?:\/\/\S+\/r\/[\w-]+/) || [])[0] || null})))
      if (url.pathname === '/feasibility-assets/feasibility.js') return send(res, 200, 'text/javascript', await readFile(here('../dist/feasibility.js')))
      if (url.pathname === '/pipeline-account') return send(res, 200, 'text/html', '<!doctype html><p>TrialAgents account settings appear here in production.</p>')
      if (url.pathname === '/' || /^\/r\/[\w-]{20,64}\/?$/.test(url.pathname))
        return send(res, 200, 'text/html; charset=utf-8', await readFile(here('../dist/feasibility.html')), {'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'"})
      send(res, 404, 'text/plain', 'Not found')
    } catch (e) { send(res, 500, 'text/plain', String(e.stack || e)) }
  })
  await new Promise(ok => server.listen(port, ok))
  return {origin, pg, mail, support, close: async () => { clearInterval(timer); await new Promise(ok => { server.close(ok); server.closeAllConnections() }); await pg.close() }}
}
if (import.meta.url === 'file://' + process.argv[1]) {
  const s = await startDevServer(Number(process.argv[2]) || 4317)
  console.log('Feasibility dev server on', s.origin)
}
