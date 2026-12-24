# Releasing TrialAgents Feasibility on feasibility.trialagents.com

Feasibility runs inside the Intel web service on Render, as Outsource, Pipeline and CTIS do. There is no new service, no new database and no new required environment variable: the Intel app serves the page, the three APIs and both MCP endpoints, and a thread of the shared background process sends email. The public prototype that `feasibility.trialagents.com` served until now is replaced by the signed-in app (D3); it stays in `prototype/` for reference.

## What is where

| Part | In `intel_agent_app` | From this repository |
| --- | --- | --- |
| Hostname | `proxy.ts` rewrites `/` and `/r/<token>` on `feasibility.trialagents.com` to `/feasibility-app`, and `/about`, `/connectors`, `/support`, `/privacy`, `/terms` to `/feasibility-info/<section>`; other paths are the shared site's (that is how `/auth` works there) | `integration/intel-app/edits.mjs` |
| Page | `app/feasibility-app/route.ts` serves `public/feasibility-assets/feasibility.html` (strict CSP, no inline script, `private, no-store`, `noindex`) and `feasibility.js` | `npm run build` → `dist/` |
| API | `POST /api/feasibility` (sponsors), `POST /api/feasibility/respond` (sites), `GET /api/feasibility/events` (live updates): session cookie, same origin, JSON up to 24 MB | `integration/intel-app/app/api/` |
| Server code | `app/lib/feasibility/server/`, `shared/`, `mcp/`, `adapter.ts`, with `SOURCE.md` naming the commit | `app/server/`, `app/shared/`, `mcp/`, `integration/intel-app/adapter.ts` |
| Schema | `feasibility` schema in Intel's database, applied by the worker and, once per process, by the routes, under `pg_advisory_xact_lock(hashtext('feasibility.schema.v1'))` | `app/server/schema.sql` |
| Worker | `scripts/feasibility-worker.mjs`, a thread of `scripts/service-workers.mjs`: sends due email every 15 s and queues the weekly summaries once an hour. No new process | `integration/intel-app/worker.mjs` |
| Billing | The Stripe webhook hands events with `feasibility_workspace` metadata to Feasibility | `edits.mjs` |
| Sign-in | `/auth` on the Feasibility host: sponsors log in, sites opening `/r/<token>` sign up | `edits.mjs` |
| Site directory | The web service calls `INTEL_MCP_BASE_URL/internal/site-agent/search` with `REPORT_PLAN_SERVICE_TOKEN`, the search Site Agent uses | `app/server/directory.mjs` |
| Claude | `app/feasibility/claude/route.ts`, `.well-known/oauth-protected-resource/feasibility/claude`, panel `public/feasibility-assets/feasibility-claude.html` | `mcp/`, `integration/intel-app/app/`, `dist/` |
| ChatGPT | `app/feasibility/chatgpt/route.ts`, its `.well-known` route, `app/oauth/feasibility/{authorize,token}`, panel `feasibility-chatgpt.html` | same |
| OAuth | `feasibilityResource()` in `oauth-config.ts`; the two audiences in `oauth-validation.ts` and `oauth-account-lock.ts`; the consent wording; `/api/account/{claude,chatgpt}?product=feasibility` | `edits.mjs`, `integration/intel-app/app/lib/feasibility-resource.ts` |
| Admin | Feasibility accounts and projects (never the example) in Admin and the Admin MCP | `edits.mjs` |
| `mcp.trialagents.com` | In `intel_mcp`, `FeasibilityIngress` forwards `/feasibility/{claude,chatgpt}` and their discovery paths to the web service | `integration/shared-mcp/` |

`FEASIBILITY_ENABLED=false` on the Intel web service turns off the page, the APIs, both MCP endpoints and their metadata, the OAuth audiences, the worker thread and the Stripe branch.

## Staging a revision

```bash
npm install && npm test
npm run build && node scripts/stage-app.mjs /path/to/intel_agent_app
```

The script checks every edit in `integration/intel-app/edits.mjs` before writing any (each text must be found once; an edit already made is skipped), replaces `app/lib/feasibility/` and `public/feasibility-assets/`, and writes `SOURCE.md` with this repository's full commit. Running it twice gives the same tree. If Intel has moved on and an edit no longer applies, it stops and names the file; fix the edit's `find` text here, never the staged copy. The checklist is `integration/intel-app/INTEL-EDITS.md`.

The ingress changes only when `integration/shared-mcp/` does: copy `feasibility_ingress.py` to `intel_mcp/src/intel_mcp/` and its test to `intel_mcp/tests/`.

## Merge order

1. **Intel** (`tarous89/intel_agent_app`, branch `claude/feasibility-production-…`). Merging deploys the web service: the app replaces the prototype on `feasibility.trialagents.com`, the worker thread starts and applies the schema.
2. **intel_mcp** (`tarous89/intel_mcp`, same branch name). Deploy it after Intel, so the forwarded paths exist.

Neither needs a change in Render first.

## One-time setup

1. **DNS and the Render domain**: nothing. `feasibility.trialagents.com` already points at the Intel service (the prototype is served there).
2. **Environment**: nothing required. Optional:
   - `FEASIBILITY_CONTEXT_KEY`: the key behind `workspace_context`, panel instances and site links. Without it, keys are derived from a secret the service already has (`MCP_INTERNAL_SERVICE_TOKEN`, else `DATABASE_URL`). Set it before launch if you want it independent of those; changing it later asks open conversations to show the panel again, and reminders written afterwards carry new links (links already emailed keep working).
   - `FEASIBILITY_PREMIUM_PRICE_TEST`, `FEASIBILITY_PREMIUM_PRICE_LIVE`: Stripe price IDs. Without them the first checkout finds or creates the price by lookup key `trialagents_feasibility_premium_eur_249_monthly_v1`.
   - `FEASIBILITY_LISTEN_DATABASE_URL`: a direct connection for live updates, if `DATABASE_URL` goes through a transaction pooler.
3. **Stripe** (test mode first, then live):
   - Create, or let the first checkout create, the product "TrialAgents Feasibility Premium" with a €249 monthly price and the lookup key above.
   - The existing Intel webhook endpoint receives Feasibility's events; it needs `checkout.session.completed` and `customer.subscription.created`, `.updated` and `.deleted`.
   - Add the Feasibility price to the customer portal's products, so owners can manage or cancel the plan from Billing.
4. **Resend**: nothing new. Email goes from `AUTH_FROM_EMAIL` with the display name `"<organization> via TrialAgents"`; site emails reply to the person who acted.

## Checks after deploying

From any machine (these tools cannot reach `*.trialagents.com` from the build environment, so they are run by hand):

```bash
curl -si -X POST https://mcp.trialagents.com/feasibility/claude | head -5
# 401, WWW-Authenticate: Bearer resource_metadata="https://mcp.trialagents.com/.well-known/oauth-protected-resource/feasibility/claude"
curl -s https://mcp.trialagents.com/.well-known/oauth-protected-resource/feasibility/claude
# resource https://mcp.trialagents.com/feasibility/claude, authorization_servers [<issuer>/oauth/intel], scopes_supported ["mcp:tools"]
curl -si -X POST https://mcp.trialagents.com/feasibility/chatgpt | head -5
curl -s https://mcp.trialagents.com/.well-known/oauth-protected-resource/feasibility/chatgpt
curl -sI https://feasibility.trialagents.com/about   # 200, public
```

Then in a browser:

1. `https://feasibility.trialagents.com/` sends a signed-out visitor to sign in. Sign up with a new account: the workspace opens on the example project "PACE Phase 2 trial in IPF", labelled as an example. The browser console shows no CSP errors.
2. The public pages `/about`, `/connectors`, `/support`, `/privacy`, `/terms` answer without signing in.
3. In the example project, sending anything is refused with "The example project never emails sites…". Create your own project, add a site with your own second address (a `+site` alias) as its contact, and draft a questionnaire with a CDA. Sending opens the plan gate on Free.
4. Upgrade in Settings › Billing (Stripe test mode). After Stripe returns, Billing shows Premium. Send: the send panel names the automatic reminders.
5. The site invitation arrives; its link opens `/r/<token>`, asks the site to create an account with that address, then shows the overview, the CDA steps and the questions locked. Download and upload the CDA; the sponsor gets "Signed CDA returned".
6. As the sponsor, mark the CDA final (with the email). As the site, answer, add a colleague and submit; the site gets a receipt and the sponsor "responded".
7. Rate, set stages, record the selection with a Backup notice. Settings › Logs lists each step and every email.
8. Resend from Sites: the old link stops working.
9. Settings › App shows Claude and ChatGPT as not connected, with the connector URLs.

When a tool or panel request fails unexpectedly, the user sees "Feasibility could not complete the request (reference 1a2b3c4d)". Search the Intel service's log for the reference: the line names the assistant, the tool, the operation and the error class, with no arguments, records, ids or emails.

## Claude

Package: `plugins/claude/` (manifest 0.1.2, `.mcp.json` → `https://mcp.trialagents.com/feasibility/claude`, the `feasibility` skill, README, icon), marketplace `.claude-plugin/marketplace.json`. `claude plugin validate plugins/claude` and `claude plugin validate .` pass. Build the directory ZIP with `python3 scripts/package-plugins.py --host claude --output plugin-zips`.

### Private test with real accounts

Use two test accounts you own: A, the sponsor on a Premium test plan; B, a second address of yours as the site contact.

1. Claude (web or desktop) › Settings › Connectors › Add custom connector: `https://mcp.trialagents.com/feasibility/claude`. Sign in as A; the consent page names TrialAgents Feasibility and says reminders and notifications are sent without being shown first.
2. "Open my Feasibility workspace." The panel opens beside the chat on the example project; the header has Open app only, which opens the website at the same screen.
3. Open a site and ask "Where does this site stand?": Claude reads the screen.
4. On Assessment › Views, click Ask Claude; the request lands in the chat. Ask for a comparison of eligible patients and weeks to activation; the view is saved, verified and shown.
5. Ask Claude to add a site; it appears in the panel within a few seconds, logged as Claude.
6. Ask Claude to draft a reminder; the send drawer opens with the draft. Edit it; sending from the example project is refused.
7. Ask Claude to mark Ospedale San Lorenzo's CDA final: it does so with `edit_feasibility_project` `mark_cda_final`, without emailing the site (Logs says Claude); ask it to undo that, and it does. Asked to mark it final and email the site, it shows the message and `send_feasibility_email` `mark_cda_final` is refused because the example project never emails. In the panel, a person can mark it final too (logged as Claude workspace).
8. Settings › Billing states the plan and whether sending is included, with no prices or plan buttons. Personal and Support work inside the panel.
9. In your own project (A's plan, B as the site): approve one email from Claude; B receives it and Logs shows Claude.
10. Run the five positive and three negative cases of `docs/CLAUDE-SUBMISSION.md`, each in a fresh chat.
11. On the website as A: Settings › App shows Claude as connected; Disconnect removes it and the next call asks to sign in again.

In Claude Code: `/plugin install trialagents-feasibility --marketplace tarous89/trialagents_feasibility`; Claude answers in text with links.

### Submitting

Upload the ZIP and fill the form from `docs/CLAUDE-SUBMISSION.md` (listing, category justification, pricing paragraph, starter prompts, reviewer account, the 5 + 3 cases, release notes).

## ChatGPT

Package: `plugins/chatgpt/` (`plugin.json` with the listing copy, three prompts, 5 + 3 review cases, `commerce: false`; `mcp.json` with OAuth by dynamic client registration and the Feasibility `authorizationUrl` and `tokenUrl`, which fill a missing `resource`; the skill; README; four icons).

| Deliverable | Build |
| --- | --- |
| Private browser test ZIP | `python3 scripts/package-plugins.py --host chatgpt --browser-app-id "$FEASIBILITY_TEST_APP_ID" --output plugin-zips` |
| Public submission ZIP | `python3 scripts/package-plugins.py --host chatgpt --output plugin-zips` (no `.app.json`) |

### Private test with real accounts

Same accounts A and B.

1. ChatGPT on the web › Settings › Apps › Add custom MCP server: name TrialAgents Feasibility, URL `https://mcp.trialagents.com/feasibility/chatgpt`, OAuth with dynamic client registration. Put the app ID it gives in `FEASIBILITY_TEST_APP_ID`, build the browser ZIP and import it.
2. New chat: "Open my Feasibility workspace." Sign in as A; the workspace opens full screen on the example project, with Open app only.
3. Open a site and ask "Where does this site stand?": ChatGPT calls `read_feasibility_screen`.
4. On Assessment › Views, click the ChatGPT button; ask for an indicator comparison; the view is saved, verified and shown.
5. Ask ChatGPT to add a site: it appears in the open workspace within seconds without the workspace being shown again; Logs says ChatGPT.
6. Ask for a reminder draft: the send drawer opens with it. Edit it, ask "what does my draft say?", press Send: the example project refuses.
7. Archive the example project from Overview: the in-page dialog names its open questionnaires; restore it. Ask ChatGPT to archive it: it names them and asks first.
8. Settings › Billing states the plan only; a billing link opens the website. Ask ChatGPT to mark Ospedale San Lorenzo's CDA final: it calls `mark_feasibility_cda_final`, nobody is emailed and Logs says ChatGPT; ask it to undo that (`undo_feasibility_cda_final`).
9. In your own project: attach a PDF and ask ChatGPT to add it to a draft questionnaire; send the questionnaire to B after ChatGPT shows the recipients and text; answer B's question from ChatGPT with an attached file.
10. Run the five positive and three negative prompts from `plugin.json`, each in a fresh chat, checking each "Verify" line, on the example project as seeded (a new account, or reset as under Reviewer account).
11. Settings › App on the website: ChatGPT connected; Disconnect works.

### Submitting

1. Build the submission ZIP and create the submission for `https://mcp.trialagents.com/feasibility/chatgpt` in the OpenAI developer platform; fill the form from `plugin.json`.
2. Portal only: a recording of the five positive cases, and the reviewer account (below).
3. **Rescan the tools in the submission dashboard after every deploy**, and check their annotations against the table below before submitting.
4. The [ChatGPT listing](https://chatgpt.com/plugins/plugin_asdk_app_6b1c21b915248191b47561a8bb684fc0) is published. Keep `app/web/listings.json` and the public Feasibility information pages in sync when changing this URL. Rebuild and stage the web app.

### Tool annotations

| MCP tool | Read only | Destructive | Open world |
| --- | --- | --- | --- |
| `open_feasibility`, `list_feasibility_projects`, `read_feasibility_project`, `read_feasibility_site`, `read_feasibility_responses`, `read_feasibility_logs`, `read_feasibility_screen`, `search_feasibility_directory`, `read_feasibility_directory_guide`, `list_feasibility_templates`, `list_feasibility_views`, `read_feasibility_view`, `read_feasibility_view_guide` | Yes | No | No |
| `create_feasibility_project`, `add_feasibility_note`, `add_feasibility_site`, `comment_feasibility_site`, `log_feasibility_site_activity`, `create_feasibility_view` | No | No | No |
| `update_feasibility_project`, `send_feasibility_email` (`file`) | No | Yes | Yes |
| `delete_feasibility_project`, `archive_feasibility_project`, `restore_feasibility_project`, `update_feasibility_site`, `remove_feasibility_site`, `set_feasibility_site_stage`, `check_feasibility_qualifications`, `update_feasibility_checklist`, `mark_feasibility_cda_final`, `undo_feasibility_cda_final`, `save_feasibility_questionnaire` (`file`), `delete_feasibility_questionnaire`, `rate_feasibility_response`, `record_feasibility_selection`, `save_feasibility_settings`, `update_feasibility_view`, `save_feasibility_view_values`, `delete_feasibility_view` | No | Yes | No |
| `feasibility_workspace_request` | — | — | — (app-only, `openai/visibility: private`, never offered to the model) |

`update_feasibility_project` is open world because changing the owner emails the new owner. `file` marks the two tools with `openai/fileParams`. The connection requests the `mcp:tools` scope; Feasibility checks the member's role on every operation.

Attachments are downloaded only from ChatGPT's file store (`*.oaiusercontent.com`, `*.openai.com`, `*.oaistatic.com`, then `*.blob.core.windows.net` after a redirect), over https, at most 4 hops and 8 MB, and only for `save_feasibility_questionnaire` and `send_feasibility_email`.

## Reviewer account

One TrialAgents account for both directories, on Premium, whose workspace has the example project. Its example project, "PACE Phase 2 trial in IPF", is what the review cases run on (prompts call it "my PACE project"): the seed has neither Hôpital Pasteur Nice nor Charité Lung Centre, a scope with eligibility criteria and facilities, CHU Val-de-Saône submitted with no ratings at all, and three responding sites that each give eligible patients, a per-patient budget and weeks to activation; the example never emails. The cases change it, so after rehearsing reset it: remove Hôpital Pasteur Nice and Charité Lung Centre, delete the "PACE pre-screen" draft, clear CHU Val-de-Saône's draft ratings and delete the test view (ask the assistant), or start from a new account. The activity log keeps the rehearsal's entries; that is expected.

## Known limits of this release

- **Site sign-in does not prove the email yet.** Intel accounts are not email-verified, so the 192-bit link is what protects a questionnaire until Intel verifies email (as for Outsource's vendors).
- **Files** are stored in Postgres, up to 8 MB each and 24 MB per call.
- **Directory links.** The website opens the published ChatGPT listing. Claude keeps the prepared request and copy instructions until its listing is available.
- **The site directory** covers EU/EEA interventional trials recorded in CTIS; Free shows the first 10 rows. Contacts it returns are labelled unverified.
