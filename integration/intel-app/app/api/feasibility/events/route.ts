import {NextRequest} from 'next/server';
import {authenticatedUser} from '@/app/lib/auth';
import {runFeasibility,feasibilityLive} from '@/app/lib/feasibility/adapter';
import {eventResponse,UUID} from '@/app/lib/feasibility/server/live.mjs';
import {reply} from '../body';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// Live updates for an open web tab (app/lib/feasibility/server/live.mjs): a Server-Sent Events stream of the
// workspace's newest audit ID, pushed by the database when a change commits.
export async function GET(request:NextRequest){
  if(process.env.FEASIBILITY_ENABLED==='false')return reply({error:'Feasibility unavailable'},404);
  const user=await authenticatedUser(request);
  if(!user)return reply({error:'Sign in to Feasibility'},401);
  const workspace=request.nextUrl.searchParams.get('workspace')??'';
  if(!UUID.test(workspace))return reply({error:'Choose a workspace'},400);
  // Read as the person, so only members receive a workspace's updates.
  const latest=async()=>(await runFeasibility(user,{op:'activity.latest',workspace},'web') as {latest:string}).latest;
  try{
    await latest();
    return await eventResponse({hub:feasibilityLive,workspace,latest,signal:request.signal});
  }catch(e){const error=e as {status?:number;message?:string};return reply({error:error.status?error.message:'Live updates unavailable'},error.status??503);}
}
