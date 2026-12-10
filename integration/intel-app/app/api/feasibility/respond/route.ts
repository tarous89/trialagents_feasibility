import {NextRequest} from 'next/server';
import {authenticatedUser} from '@/app/lib/auth';
import {respondFeasibility} from '@/app/lib/feasibility/adapter';
import {reply,allowedOrigin,readJson} from '../body';
export const runtime='nodejs';
// Site operations (app/lib/feasibility/server/respond.mjs): the link token plus a signed-in
// TrialAgents account whose email is one of the request's contacts.
export async function POST(request:NextRequest){
  if(process.env.FEASIBILITY_ENABLED==='false')return reply({error:'Feasibility unavailable'},404);
  try{
    if(!allowedOrigin(request))return reply({error:'Unexpected request origin'},403);
    const user=await authenticatedUser(request);
    if(!user)return reply({error:'Sign in to respond'},401);
    const body=await readJson(request);if(!body.ok)return body.response;
    return reply(await respondFeasibility(user,body.value));
  }catch(e){const error=e as {status?:number;message?:string};return reply({error:error.status?error.message:'Feasibility could not complete the request'},error.status??500);}
}
