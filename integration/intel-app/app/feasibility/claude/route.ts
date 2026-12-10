// MCP endpoint for Claude: https://mcp.trialagents.com/feasibility/claude, forwarded here by the MCP service.
import {feasibilityClaudeMcp} from '@/app/lib/feasibility/adapter';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const handle=(request:Request)=>process.env.FEASIBILITY_ENABLED!=='false'?feasibilityClaudeMcp(request):new Response(null,{status:404});
export const GET=handle,POST=handle,DELETE=handle;
