import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {NextRequest} from 'next/server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// The sponsor app (/) and a site's questionnaire (/r/<token>) on feasibility.trialagents.com; proxy.ts
// rewrites both here. The page signs visitors in through /auth when the API answers 401.
export async function GET(request:NextRequest){
 if(process.env.FEASIBILITY_ENABLED==='false')return new Response('Unavailable',{status:404});
 const host=(request.headers.get('x-forwarded-host')?.split(',')[0]??request.headers.get('host')??'').trim().toLowerCase().replace(/:\d+$/,'');
 if(process.env.NODE_ENV==='production'&&host!=='feasibility.trialagents.com')return Response.redirect('https://feasibility.trialagents.com/',308);
 const html=await readFile(path.join(process.cwd(),'public/feasibility-assets/feasibility.html'),'utf8');
 return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store',
 'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
 'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'}});
}
