// Step 11: the Feasibility ChatGPT plugin's mcp.json names /oauth/feasibility/authorize and /oauth/feasibility/token
// (integration/intel-app/app/oauth/feasibility). They set a missing resource to the Feasibility ChatGPT resource and keep
// a supplied one, then hand over to the shared OAuth code. Shared modules are stubbed. Copied from TrialAgents Outsource.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm, readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {build} from 'esbuild';

const RESOURCE = 'https://mcp.trialagents.com/feasibility/chatgpt';
const root = fileURLToPath(new URL('../', import.meta.url));

test('Feasibility OAuth endpoints fill in a missing resource only', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'feasibility-oauth-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  const modules = {
    'next/server': 'export const NextResponse={redirect:(url,status=307)=>new Response(null,{status,headers:{location:String(url)}})};',
    '@/app/lib/oauth-config': "export const oauthIssuer=()=>'https://intel.trialagents.com';",
    '@/app/lib/feasibility-resource': "export const feasibilityResource=chatgpt=>'https://mcp.trialagents.com/feasibility/'+(chatgpt?'chatgpt':'claude');",
    '@/app/lib/oauth-server': "export const exchangeAuthorizationCode=f=>({grant:'code',resource:f.get('resource'),code:f.get('code')});export const exchangeRefreshToken=f=>({grant:'refresh',resource:f.get('resource')});export const oauthError=(error,d)=>({error,d});",
  };
  const app = 'integration/intel-app/app/oauth/feasibility/';
  await build({
    stdin: {contents: `export {GET} from './${app}authorize/route.ts'; export {POST} from './${app}token/route.ts';`, resolveDir: root, loader: 'ts'},
    bundle: true, platform: 'node', format: 'esm', outfile: join(dir, 'api.mjs'), logLevel: 'silent',
    plugins: [{name: 'stubs', setup(b) {
      b.onResolve({filter: /^(next\/server|@\/)/}, a => ({path: a.path, namespace: 'stub'}));
      b.onLoad({filter: /.*/, namespace: 'stub'}, a => ({contents: modules[a.path], loader: 'js'}));
    }}],
  });
  const {GET, POST} = await import(pathToFileURL(join(dir, 'api.mjs')));
  const query = 'response_type=code&client_id=c&redirect_uri=https%3A%2F%2Fchatgpt.com%2Fconnector%2Foauth%2Fx&scope=mcp%3Atools&state=s&code_challenge=' + 'a'.repeat(43) + '&code_challenge_method=S256';
  const authorize = async search => {
    const url = new URL('https://intel.trialagents.com/oauth/feasibility/authorize' + search);
    const res = GET({nextUrl: url});
    assert.equal(res.status, 302);
    return new URL(res.headers.get('location'));
  };
  const moved = await authorize('?' + query);
  assert.equal(moved.origin + moved.pathname, 'https://intel.trialagents.com/oauth/authorize');
  assert.equal(moved.searchParams.get('resource'), RESOURCE);
  for (const k of ['client_id', 'redirect_uri', 'state', 'code_challenge', 'code_challenge_method', 'scope']) assert.equal(moved.searchParams.get(k), new URLSearchParams(query).get(k));
  const other = 'https://mcp.trialagents.com/pipeline/chatgpt';
  assert.deepEqual((await authorize('?' + query + '&resource=' + encodeURIComponent(other))).searchParams.getAll('resource'), [other]);
  assert.deepEqual((await authorize('?' + query + '&resource=')).searchParams.getAll('resource'), [RESOURCE]);

  const token = body => POST({formData: async () => new URLSearchParams(body)});
  assert.deepEqual(await token('grant_type=authorization_code&code=x'), {grant: 'code', resource: RESOURCE, code: 'x'});
  assert.deepEqual(await token('grant_type=refresh_token&refresh_token=r'), {grant: 'refresh', resource: RESOURCE});
  assert.equal((await token('grant_type=authorization_code&code=x&resource=' + encodeURIComponent(other))).resource, other);
  assert.equal((await token('grant_type=password')).error, 'unsupported_grant_type');
  assert.equal((await POST({formData: async () => { throw new Error('bad'); }})).error, 'invalid_request');

  const mcp = JSON.parse(await readFile(join(root, 'plugins/chatgpt/mcp.json'), 'utf8')).mcpServers['trialagents-feasibility'];
  assert.equal(mcp.url, RESOURCE);
  assert.equal(mcp.extensions['com.openai'].auth.authorizationUrl, 'https://intel.trialagents.com/oauth/feasibility/authorize');
  assert.equal(mcp.extensions['com.openai'].auth.tokenUrl, 'https://intel.trialagents.com/oauth/feasibility/token');
});

// Step 9: an MCP call without a token is refused with the discovery address, and the discovery names the shared issuer.
test('both MCP endpoints answer 401 with resource_metadata, and the metadata names <issuer>/oauth/intel', async () => {
  const {feasibilityHttp, protectedResource, claudeResource, chatgptResource} = await import('../mcp/http.mjs');
  for (const audience of [claudeResource, chatgptResource]) {
    const handle = feasibilityHttp({authorize: async () => null, run: async () => ({}), readWidget: async () => '<!doctype html>', audience, contextKey: 'test-key'});
    const res = await handle(new Request(audience, {method: 'POST', headers: {'content-type': 'application/json'}, body: '{}'}));
    assert.equal(res.status, 401);
    const path = new URL(audience).pathname;
    assert.equal(res.headers.get('www-authenticate'), 'Bearer resource_metadata="https://mcp.trialagents.com/.well-known/oauth-protected-resource' + path + '", scope="mcp:tools"');
    const meta = await protectedResource('https://intel.trialagents.com/oauth/intel', audience).json();
    assert.equal(meta.resource, audience);
    assert.deepEqual(meta.authorization_servers, ['https://intel.trialagents.com/oauth/intel']);
    assert.deepEqual(meta.scopes_supported, ['mcp:tools']);
  }
});
