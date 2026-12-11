// TrialAgents Feasibility in the Intel app: the database, Stripe, the site directory and the public origin.
// Copied from TrialAgents Outsource's adapter; the differences are the derived context key, the schema applied by the
// routes themselves and the Intel site search.
import {createHmac} from 'node:crypto';
import {getSql} from '@/db';
import {stripeRequest,stripeMode} from '@/app/lib/stripe';
import {feasibility} from './server/store.mjs';
import {respond} from './server/respond.mjs';
import {stripeBilling} from './server/billing.mjs';
import {portable} from './server/params.mjs';
export const FEASIBILITY_ORIGIN='https://feasibility.trialagents.com';

// The key behind workspace_context, panel instances and site links. FEASIBILITY_CONTEXT_KEY when set; otherwise derived
// from a secret the Intel service already has, so the pull request needs no new variable and no constant is written in
// the code (Outsource falls back to a constant). Changing it asks open conversations to show the panel again; links
// already emailed keep working (their digests are stored), only reminders written later carry the new form.
const base=()=>process.env.FEASIBILITY_CONTEXT_KEY?.trim()||process.env.MCP_INTERNAL_SERVICE_TOKEN?.trim()||process.env.DATABASE_URL?.trim()||'';
const derive=(label:string)=>{
  const secret=base();
  if(!secret)throw Object.assign(new Error('Feasibility is not configured'),{status:503});
  return process.env.FEASIBILITY_CONTEXT_KEY?.trim()&&label==='trialagents-feasibility-context'?secret:createHmac('sha256',secret).update(label).digest('base64url');
};
export const contextKey=()=>derive('trialagents-feasibility-context');
const linkSecret=()=>derive('trialagents-feasibility-links');

// getSql() is the client drizzle also wraps (db/index.ts), with pass-through date and JSON serializers: portable() sends
// Feasibility's dates and objects as text (server/params.mjs).
const raw={transaction:async <T>(fn:(q:(s:string,p:unknown[])=>Promise<unknown>)=>Promise<T>)=>getSql().begin(async t=>fn((s,p)=>t.unsafe(s,p as never[])))};
// The routes apply the schema once per process, lazily, under the worker's lock, so a page served before the worker
// thread has started cannot fail on a missing table.
import {readFile} from 'node:fs/promises';
import path from 'node:path';
let schema:Promise<void>|null=null;
const ready=()=>schema??=(async()=>{
  const text=await readFile(path.join(process.cwd(),'app/lib/feasibility/server/schema.sql'),'utf8');
  await getSql().begin(async t=>{await t`SELECT pg_advisory_xact_lock(hashtext('feasibility.schema.v1'))`;await t.unsafe(text).simple();});
})().catch(e=>{schema=null;throw e;});
export const db=portable({transaction:async <T>(fn:(q:(s:string,p:unknown[])=>Promise<unknown>)=>Promise<T>)=>{await ready();return raw.transaction(fn);}});

const env=(plan:string,mode:string)=>process.env['FEASIBILITY_'+plan.toUpperCase()+'_PRICE_'+(mode==='live'?'LIVE':'TEST')];
const billing=stripeBilling({stripeRequest,stripeMode,priceId:(mode:string,plan:string)=>env(plan,mode),origin:FEASIBILITY_ORIGIN});
// Personal and Support in the assistants' panels: the person's Intel account record and the support inbox.
import {sendContactNotification} from '@/app/lib/email';
type Person={id:string;email:string;firstName?:string;lastName?:string};
const account={
  async read(user:Person){
    const [row]=await getSql()`SELECT email,first_name AS "firstName",last_name AS "lastName",organization FROM users WHERE id=${user.id}`;
    return row??{email:user.email,firstName:user.firstName??'',lastName:user.lastName??'',organization:''};
  },
  async save(user:Person,input:{firstName:string;lastName:string;organization:string}){
    const [row]=await getSql()`UPDATE users SET first_name=${input.firstName},last_name=${input.lastName},organization=${input.organization},updated_at=now() WHERE id=${user.id}
      RETURNING email,first_name AS "firstName",last_name AS "lastName",organization`;
    return row;
  },
  async support(user:Person,message:string){
    const name=[user.firstName,user.lastName].filter(Boolean).join(' ')||user.email;
    await sendContactNotification({name,email:user.email,message:'[TrialAgents Feasibility] '+message,interest:'general',formType:'support',source:'feasibility_app_support',page:FEASIBILITY_ORIGIN+'/#settings/Support'});
  },
};
// The site directory is the TrialAgents Intel search Site Agent uses (server/directory.mjs), on the MCP service.
const directory={get base(){return (process.env.INTEL_MCP_BASE_URL?.trim()||'https://mcp.trialagents.com').replace(/\/$/,'');},get token(){return process.env.REPORT_PLAN_SERVICE_TOKEN?.trim()||'';},fetch:(url:string,init?:RequestInit)=>fetch(url,init)};
let run:((user:unknown,request:unknown,source?:string)=>Promise<unknown>)|null=null;
// Stripe is set up by code, as Intel's billing configuration is: once per process, on the first Feasibility request after a
// deploy, in the mode the service runs in, the Premium product and price (by lookup key) and Feasibility's customer portal
// configuration are found or created (server/billing.mjs setup()). It runs beside the request, never in its way; a failure is
// logged without details and retried on a later request.
let billingReady:Promise<unknown>|null=null;
const setUpBilling=()=>billingReady??=billing.setup().then(
  (r:{mode:string;ready:boolean})=>console.info(r.ready?'feasibility_billing_ready':'feasibility_billing_not_configured',r.mode),
  (e:unknown)=>{billingReady=null;console.warn('feasibility_billing_setup_failed',(e as {status?:number})?.status??'unavailable');});
export const runFeasibility=(user:unknown,request:unknown,source='web')=>{void setUpBilling();return (run??=feasibility(db,{origin:FEASIBILITY_ORIGIN,billing:billing.checkout,directory,account,secret:linkSecret()}))(user,request,source);};
// Live updates (server/live.mjs): one LISTEN connection per process, opened with the first web tab. Set
// FEASIBILITY_LISTEN_DATABASE_URL to a direct connection if DATABASE_URL goes through a transaction pooler.
import postgres from 'postgres';
import {liveHub} from './server/live.mjs';
const listener=()=>process.env.FEASIBILITY_LISTEN_DATABASE_URL?.trim()?postgres(process.env.FEASIBILITY_LISTEN_DATABASE_URL.trim(),{max:1,idle_timeout:0}):getSql();
export const feasibilityLive=liveHub((channel:string,fn:(payload:string)=>void)=>listener().listen(channel,fn));
export const respondFeasibility=respond(db,{origin:FEASIBILITY_ORIGIN});
export const feasibilityWebhook=(event:unknown)=>billing.webhook(db,event);

// Claude and ChatGPT: MCP endpoints at https://mcp.trialagents.com/feasibility/claude and /feasibility/chatgpt, forwarded
// here by the MCP service (intel_mcp feasibility_ingress.py). An access token issued for that resource with the MCP scope
// signs the person in; every tool runs through runFeasibility as them, recorded as that assistant.
import {introspectAccessToken} from '@/app/lib/oauth-server';
import {feasibilityResource,oauthIssuer,OAUTH_SCOPE} from '@/app/lib/oauth-config';
import {feasibilityHttp,protectedResource} from './mcp/http.mjs';
async function authorize(token:string,audience:string){
  const info=await introspectAccessToken(token);
  if(!info.active||!info.sub||!String(info.scope).split(' ').includes(OAUTH_SCOPE)||info.resource!==audience)return null;
  const [row]=await getSql()`SELECT id,email,first_name AS "firstName",last_name AS "lastName" FROM users WHERE id=${info.sub}`;
  return row??null;
}
const view=(name:string)=>()=>readFile(path.join(process.cwd(),'public/feasibility-assets/'+name),'utf8');
let claude:((request:Request)=>Promise<Response>)|null=null,chatgpt:((request:Request)=>Promise<Response>)|null=null;
export const feasibilityClaudeMcp=(request:Request)=>(claude??=feasibilityHttp({authorize,run:runFeasibility,readWidget:view('feasibility-claude.html'),audience:feasibilityResource(),contextKey:contextKey()}))(request);
// ChatGPT downloads the files a user attaches (openai/fileParams) from its own file store with the server's fetch.
export const feasibilityChatGPTMcp=(request:Request)=>(chatgpt??=feasibilityHttp({authorize,run:runFeasibility,readWidget:view('feasibility-chatgpt.html'),audience:feasibilityResource(true),contextKey:contextKey()}))(request);
// The authorization server is the shared service's MCP OAuth issuer (<issuer>/oauth/intel), as for CTIS and Outsource.
export const feasibilityClaudeResourceMetadata=()=>protectedResource(oauthIssuer()+'/oauth/intel',feasibilityResource());
export const feasibilityChatGPTResourceMetadata=()=>protectedResource(oauthIssuer()+'/oauth/intel',feasibilityResource(true));
