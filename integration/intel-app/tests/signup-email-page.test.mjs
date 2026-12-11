// The admin "new account" email names the sign-up page as a label (host and path), never the full URL: a TrialAgents
// Feasibility site or an Outsource vendor signs up from /auth?return=/r/<token>, whose query holds their private
// invitation link, and an assistant connection's return_to holds its OAuth state. Product and Channel stay. Mock emails
// only: fetch is replaced and nothing is sent. Staged from tarous89/trialagents_feasibility (integration/intel-app/tests).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const directory = await mkdtemp(join(process.cwd(), '.signup-email-tests-'));
test.after(() => rm(directory, { recursive: true, force: true }));
const transpile = async (path, name) => {
  const code = ts.transpileModule(await readFile(path, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
  await writeFile(join(directory, name + '.mjs'), code);
  return import(pathToFileURL(join(directory, name + '.mjs')));
};

const TOKEN = 'k3Yq9ZpR2mVx7LwT4sHn8BdJ6cFg1AeU';
const connector = (resource, redirect_uri) => 'https://intel.trialagents.com/auth?mode=login&return_to=' + encodeURIComponent('/oauth/authorize?' + new URLSearchParams({ client_id: 'c', redirect_uri, resource, state: 'STATE-' + TOKEN, code_challenge: 'CHALLENGE-' + TOKEN }));

test('the admin sign-up email keeps Product and Channel and names the page without its query (mock emails)', async () => {
  const { sendAccountCreatedNotification, signupPageLabel } = await transpile('app/lib/email.ts', 'email');
  const sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return new Response(JSON.stringify({ id: 'mock' }), { status: 200 }); };
  process.env.RESEND_API_KEY = 're_mock'; process.env.AUTH_FROM_EMAIL = 'TrialAgents <hello@example.com>';
  const cases = [
    ['https://feasibility.trialagents.com/auth?mode=signup&feasibility=1&return=%2Fr%2F' + TOKEN, 'TrialAgents Feasibility', 'web', 'feasibility.trialagents.com/auth'],
    ['https://feasibility.trialagents.com/auth?mode=signup&feasibility=1&return=/r/' + TOKEN + '#x=' + TOKEN, 'TrialAgents Feasibility', 'web', 'feasibility.trialagents.com/auth'],
    ['https://outsource.trialagents.com/auth?mode=signup&return=%2Fr%2F' + TOKEN, 'TrialAgents Outsource', 'web', 'outsource.trialagents.com/auth'],
    [connector('https://mcp.trialagents.com/feasibility/claude', 'https://claude.ai/api/mcp/auth_callback'), 'TrialAgents Feasibility (via Claude)', 'Claude', 'intel.trialagents.com/auth'],
    [connector('https://mcp.trialagents.com/feasibility/chatgpt', 'https://chatgpt.com/connector_platform_oauth_redirect'), 'TrialAgents Feasibility (via ChatGPT)', 'ChatGPT', 'intel.trialagents.com/auth'],
    [connector('https://mcp.trialagents.com/outsource/chatgpt', 'https://chatgpt.com/connector_platform_oauth_redirect'), 'TrialAgents Outsource (via ChatGPT)', 'ChatGPT', 'intel.trialagents.com/auth'],
  ];
  try {
    for (const [page, product, channel, label] of cases) {
      sent.length = 0;
      assert.equal(signupPageLabel(page), label);
      await sendAccountCreatedNotification({ userId: '00000000-0000-4000-8000-000000000001', firstName: 'Site', lastName: 'Contact', email: 'site@hospital.example', page, source: 'web_signup', createdAt: '2026-12-11T00:00:00.000Z' });
      assert.equal(sent.length, 1);
      const { text, html, subject } = sent[0].body;
      for (const part of [text, html, subject]) {
        assert.ok(!part.includes(TOKEN), 'the invitation link or OAuth state reached the email: ' + part);
        assert.ok(!/return=|return_to=|\/r\/|state=|code_challenge/.test(part), 'part of the sign-up query reached the email: ' + part);
      }
      assert.ok(!/[?#]/.test(text.split('\n').find(l => l.startsWith('Page: '))), 'the text page line has a query');
      assert.match(text, new RegExp('\\nProduct: ' + product.replace(/[()]/g, '\\$&') + '\\n'));
      assert.match(text, new RegExp('\\nSigned up from: ' + channel + '\\n'));
      assert.match(text, new RegExp('\\nPage: ' + label + '\\n'));
      assert.ok(html.includes('<strong>Product:</strong> ' + product));
      assert.ok(html.includes('<strong>Signed up from:</strong> ' + channel));
      assert.ok(html.includes('<strong>Page:</strong> ' + label + '</p>'), 'the HTML page is a label without a link');
    }
    assert.equal(signupPageLabel('not a url'), 'unknown');
  } finally {
    globalThis.fetch = realFetch;
  }
});

// Connecting an existing account (logging in, from the web or an assistant's OAuth sign-in) creates no account, so it
// must not send the new-account alert: only the sign-up route calls it.
test('only the sign-up route sends the new-account alert; logging in and connecting an assistant do not', async () => {
  const callers = [];
  const walk = async dir => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) { if (!['node_modules', '.next'].includes(entry.name)) await walk(path); }
      else if (/\.(ts|tsx|mjs|js)$/.test(entry.name) && (await readFile(path, 'utf8')).includes('sendAccountCreatedNotification(')) callers.push(path);
    }
  };
  await walk('app');
  assert.deepEqual(callers.filter(p => !p.endsWith(join('lib', 'email.ts'))), [join('app', 'api', 'auth', 'signup', 'route.ts')]);
  const login = await readFile('app/api/auth/login/route.ts', 'utf8').catch(() => '');
  assert.ok(!login.includes('sendAccountCreatedNotification'));
});
