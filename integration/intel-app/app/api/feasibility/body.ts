import {NextRequest,NextResponse} from 'next/server';
// Shared by the sponsor and site routes: same-origin JSON from feasibility.trialagents.com, read
// with a size cap (files travel as data URLs, 8 MB each), never cached.
export const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}});
export const allowedOrigin=(request:NextRequest)=>request.headers.get('origin')==='https://feasibility.trialagents.com'||(process.env.NODE_ENV!=='production'&&request.headers.get('origin')===request.nextUrl.origin);
export async function readJson(request:NextRequest,cap=24*1024*1024):Promise<{ok:true;value:unknown}|{ok:false;response:NextResponse}>{
  if(!request.headers.get('content-type')?.startsWith('application/json'))return {ok:false,response:reply({error:'Use JSON'},415)};
  const reader=request.body?.getReader();if(!reader)return {ok:false,response:reply({error:'Missing request body'},400)};
  let size=0;const chunks:Uint8Array[]=[];
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>cap){await reader.cancel();return {ok:false,response:reply({error:'Send fewer or smaller files at once'},413)}}chunks.push(value);}
  try{return {ok:true,value:JSON.parse(Buffer.concat(chunks).toString('utf8'))}}catch{return {ok:false,response:reply({error:'Invalid JSON'},400)}}
}
