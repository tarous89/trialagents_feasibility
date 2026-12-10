// MCP endpoint for ChatGPT: https://mcp.trialagents.com/feasibility/chatgpt, forwarded here by the MCP service.
import {feasibilityChatGPTMcp} from '@/app/lib/feasibility/adapter';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const handle=(request:Request)=>process.env.FEASIBILITY_ENABLED!=='false'?feasibilityChatGPTMcp(request):new Response(null,{status:404});
export const GET=handle,POST=handle,DELETE=handle;
