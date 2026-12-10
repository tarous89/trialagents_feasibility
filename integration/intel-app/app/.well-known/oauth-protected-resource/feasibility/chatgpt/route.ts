// OAuth protected resource metadata for the Feasibility ChatGPT endpoint (RFC 9728).
import {feasibilityChatGPTResourceMetadata} from '@/app/lib/feasibility/adapter';
export const runtime='nodejs';
export async function GET(){return process.env.FEASIBILITY_ENABLED!=='false'?feasibilityChatGPTResourceMetadata():new Response(null,{status:404})}
