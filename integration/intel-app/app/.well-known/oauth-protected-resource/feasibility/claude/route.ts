// OAuth protected resource metadata for the Feasibility Claude endpoint (RFC 9728).
import {feasibilityClaudeResourceMetadata} from '@/app/lib/feasibility/adapter';
export const runtime='nodejs';
export async function GET(){return process.env.FEASIBILITY_ENABLED!=='false'?feasibilityClaudeResourceMetadata():new Response(null,{status:404})}
