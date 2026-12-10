import {NextRequest} from 'next/server';
import {authenticatedUser} from '@/app/lib/auth';
import {runFeasibility} from '@/app/lib/feasibility/adapter';
import {reply,allowedOrigin,readJson} from './body';
export const runtime='nodejs';
// Sponsor operations (app/lib/feasibility/server/store.mjs). Claude and ChatGPT use the MCP routes.
export async function POST(request:NextRequest){
  if(process.env.FEASIBILITY_ENABLED==='false')return reply({error:'Feasibility unavailable'},404);
  try{
    if(request.headers.get('authorization'))return reply({error:'Connect Feasibility from the app'},401);
    if(!allowedOrigin(request))return reply({error:'Unexpected request origin'},403);
    const user=await authenticatedUser(request);
    if(!user)return reply({error:'Sign in to Feasibility'},401);
    const body=await readJson(request);if(!body.ok)return body.response;
    return reply(await runFeasibility(user,body.value,'web'));
  }catch(e){const error=e as {status?:number;message?:string};return reply({error:error.status?error.message:'Feasibility could not complete the request'},error.status??500);}
}
