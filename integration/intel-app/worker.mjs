// TrialAgents Feasibility worker, run by Intel's scripts/service-workers.mjs as a thread beside the Pipeline, CTIS and
// Outsource loops (one process, to fit the shared 512 MiB service) unless FEASIBILITY_ENABLED=false: applies the schema
// once under an advisory lock, then sends due outbox emails every 15 seconds and, once an hour, queues the next
// Monday's weekly summaries. Copied from TrialAgents Outsource's worker.
import {readFile} from 'node:fs/promises'
import postgres from 'postgres'
import {deliverMail,resendSender,scheduleWeekly} from '../app/lib/feasibility/server/mail.mjs'
import {portable} from '../app/lib/feasibility/server/params.mjs'
// The worker's own client, without drizzle: JSON text goes to json and jsonb columns as it is, as the web app's shared
// client sends it (Intel db/client-config.mjs). postgres.js would otherwise encode it again and store a JSON string.
const sql=postgres(process.env.DATABASE_URL,{max:1})
for(const type of [114,3802])sql.options.serializers[type]=x=>typeof x==='string'?x:JSON.stringify(x)
// Dates and objects go as text, as the web routes send them (server/params.mjs).
const db=portable({transaction:fn=>sql.begin(tx=>fn((s,p)=>tx.unsafe(s,p)))})
try{
 await sql.begin(async tx=>{
   await tx`SELECT pg_advisory_xact_lock(hashtext('feasibility.schema.v1'))`
   await tx.unsafe(await readFile(new URL('../app/lib/feasibility/server/schema.sql',import.meta.url),'utf8')).simple()
 })
}catch{console.error('Feasibility schema unavailable');await sql.end();process.exit(1)}
// Without a key, email waits in the outbox until the service restarts with one.
if(!process.env.RESEND_API_KEY){console.error('Feasibility mail needs RESEND_API_KEY');await new Promise(()=>{})}
const send=resendSender({apiKey:process.env.RESEND_API_KEY,from:process.env.AUTH_FROM_EMAIL})
let weekly=0
while(true){
 try{await deliverMail(db,send)}catch{console.error('Feasibility mail retry scheduled')}
 if(Date.now()-weekly>=3600000){
   try{await scheduleWeekly(db);weekly=Date.now()}catch{console.error('Feasibility weekly summary retry scheduled')}
 }
 await new Promise(r=>setTimeout(r,15000))
}
