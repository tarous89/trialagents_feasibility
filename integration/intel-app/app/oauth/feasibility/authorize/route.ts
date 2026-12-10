// Authorization endpoint named in the Feasibility ChatGPT plugin's mcp.json (authorizationUrl). ChatGPT may leave out the
// RFC 8707 resource parameter when the plugin declares its OAuth URLs, so a missing resource is set to the Feasibility
// ChatGPT resource before handing over to the shared /oauth/authorize, which validates and runs the request unchanged.
// Staged from tarous89/trialagents_feasibility (integration/intel-app/app).
import { NextRequest, NextResponse } from "next/server";
import { oauthIssuer } from "@/app/lib/oauth-config";
import { feasibilityResource } from "@/app/lib/feasibility-resource";

export const runtime = "nodejs";

export function GET(request: NextRequest) {
  const target = new URL("/oauth/authorize", oauthIssuer());
  target.search = request.nextUrl.search;
  if (!target.searchParams.get("resource")?.trim()) target.searchParams.set("resource", feasibilityResource(true));
  return NextResponse.redirect(target, 302);
}
