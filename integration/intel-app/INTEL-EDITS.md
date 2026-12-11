# Edits to Intel's own files

`scripts/stage-app.mjs` copies the new files (listed at the end) and applies the edits in `edits.mjs` to files Intel already has. Each edit is an exact search-and-replace: the text must be found once, and an edit already made is skipped, so staging runs again on the same checkout with the same result. When Intel has moved on and a text is no longer found, the script stops before writing anything and names the file.

Every edit mirrors how TrialAgents Outsource is wired into Intel, renamed. `FEASIBILITY_ENABLED=false` turns each gated part off.

## Step 6: stage into Intel

| File | What | Why |
| --- | --- | --- |
| `proxy.ts` | On `feasibility.trialagents.com`, `/` and `/r/<token>` rewrite to `/feasibility-app`; `/about`, `/connectors`, `/support`, `/privacy` and `/terms` rewrite to `/feasibility-info/<section>`. Replaces the prototype's `/`-only rewrite | The sponsor app, a site's questionnaire and the public pages. Every other path falls through to the shared site, which is how `/auth` works on this host |
| `scripts/service-workers.mjs` | `feasibility-worker.mjs` thread when `FEASIBILITY_ENABLED !== 'false'`, started once the CTIS thread logs `ctis_catalog_release` (at once when CTIS is off, after 2 minutes at most); header comment | The schema and email loop runs as a thread of the shared process, with no new process; starting it beside the CTIS catalog load put the service start at 518 MiB against its 512 MiB budget (CI `presentation` gate) |
| `scripts/start-render.mjs` | Starts the service workers when Feasibility is on; comment | Without it, the workers would not start if Feasibility were the only loop turned on |
| `scripts/workspace-runtime-memory.mjs` | `FEASIBILITY_ENABLED:'true'` in the loops' environment; comments | The 512 MiB memory check measures the loops with the Feasibility thread running, as in production |
| `.github/workflows/workspace-redesign.yml` | Path trigger `scripts/feasibility-worker.mjs` | A change to the worker runs the memory and service gates, as the Outsource worker does |
| `app/lib/admin-apps.ts` | `feasibility` in `ADMIN_APPS`, `PROJECT_APPS` and `ARCHIVABLE`; one read-only query each for account use, the Users detail projects, the totals and the Admin MCP rows | Admin shows Feasibility accounts and projects. The example project is excluded (`NOT p.example`) and the automatic `workspace.created` / `project.example` entries are not use. Each query goes through `read()`, so a missing `feasibility` schema hides only Feasibility (`unavailable`) |
| `app/api/internal/admin/mcp/route.ts` | Comment: Feasibility is listed, `?projectsApp=feasibility` | The query itself is in `admin-apps.ts` |
| `ADMIN_USERS_CONTEXT.md`, `docs/MCP_OPERATIONS.md` | Feasibility in the app lists, the use rule and `?projectsApp=` | Documentation follows the code |
| `tests/admin-app-visibility.test.mjs` | Loads the real Feasibility schema. Adds Feasibility fixtures: an active, an archived and an example project, and an account that only opened Feasibility. Asserts counts, `opened`, Users detail, totals, rows and the missing-schema case. Asserts the sign-up email names for the host and both connector resources, and that Site Agent's `/feasibilities` stays "Site Agent" | Without the schema, Feasibility would be reported unavailable and the existing assertions would fail; with it, Feasibility is tested as Outsource is |
| `tests/admin-people-discounts.test.mjs` | `feasibility` in the expected `app_unavailable` / `appUnavailable` lists; comment | That test's database has no Feasibility schema, so Feasibility is reported unavailable beside CTIS, Outsource and Pipeline |
| `app/lib/email.ts` | `SignupApp` `"feasibility"`; `ACCOUNT_HOSTS` `feasibility.trialagents.com`; `CONNECTOR_RESOURCES` `/feasibility/claude` and `/feasibility/chatgpt`; `APP_NAMES` "TrialAgents Feasibility"; comment | The sign-up is recorded as Feasibility (`users.signup_app`) and named in the admin email. No collision: Site Agent's `/feasibilities` is a path on `site.trialagents.com`, and the Site Agent teaser is unchanged |
| `app/api/stripe/webhook/route.ts` | Branch on `metadata.feasibility_workspace` calling `feasibilityWebhook`, when `FEASIBILITY_ENABLED !== "false"` | Premium checkout and subscription events reach Feasibility's billing |
| `app/auth/page.tsx` | `feasibilityLogin` (`sponsor` or `site`, from `return=/r/…`). The return is limited to `/`, `/r/<token>` or the app with its own query. "Back to home" stays on the host. Subtitles: sponsors "Sign in to TrialAgents Feasibility."; site contacts are asked to use "the email address the questionnaire was sent to" | `app/web/client.js` `signIn()` opens `/auth?mode=login|signup&feasibility=1&return=<path>`. The page reads the host and `return`, as for Outsource; `feasibility=1` needs no handling |

## Step 9: Intel wiring for the assistants

| File | What | Why |
| --- | --- | --- |
| `app/lib/oauth-config.ts` | `feasibilityResource(chatgpt = false)`: `…/feasibility/claude`, or `…/feasibility/chatgpt` with `true` | The same polarity as `outsourceResource`, and as `adapter.ts` and `app/oauth/feasibility/*` use it |
| `app/lib/oauth-validation.ts` | Both resources accepted when `FEASIBILITY_ENABLED !== 'false'` | The OAuth audiences turn off with the flag |
| `app/lib/oauth-account-lock.ts` | Both resources take the per-account advisory lock when `FEASIBILITY_ENABLED !== 'false'` | Token issuance is serialized with disconnection, as for the other products |
| `app/oauth/authorize/route.ts` | Imports `@/app/lib/feasibility-resource`. `isFeasibility` checks the Claude connection for `/feasibility/claude` and the ChatGPT connection for `/feasibility/chatgpt`, for that resource only. `FEASIBILITY_WORDING` / `feasibilityWording()` are swapped in after the template is filled | The consent page names Feasibility. It says emails drafted for sites are sent only on approval, and that deadline and CDA reminders and team notifications are sent on their own, without being shown first (PRODUCTION.md, "Automatic email is disclosed"). The template lines are not edited, because Pipeline's deploy-time patch edits them |
| `app/api/account/claude/route.ts` | `?product=feasibility` → `feasibilityResource()` | Settings › App on the website shows Connected and Disconnect for Claude |
| `app/api/account/chatgpt/route.ts` | `?product=feasibility` → `feasibilityResource(true)` | The same for ChatGPT |

## New files staged

Copied by `scripts/stage-app.mjs`, replacing what is there:

- `app/lib/feasibility/` (`server/`, `shared/`, the `.d.mts` types, `adapter.ts`, `mcp/` and `SOURCE.md`);
- `app/feasibility-app/route.ts`, which replaces the prototype's route and serves the production page with `private, no-store`;
- `app/api/feasibility/{route,body}.ts`, `app/api/feasibility/respond/route.ts` and `app/api/feasibility/events/route.ts`;
- `app/feasibility/{claude,chatgpt}/route.ts` and `app/.well-known/oauth-protected-resource/feasibility/{claude,chatgpt}/route.ts`;
- `app/oauth/feasibility/{authorize,token}/route.ts`;
- `app/feasibility-info/[section]/page.tsx` and `information.module.css`;
- `app/lib/feasibility-resource.ts`, a module of its own, as `ctis-resource.ts` and `outsource-resource.ts` are, so tests that replace `oauth-config` keep working;
- `scripts/feasibility-worker.mjs`;
- `public/feasibility-assets/` (`feasibility.html`, `feasibility.js`, `feasibility-claude.html`, `feasibility-chatgpt.html`). The prototype's assets are removed first;
- `tests/oauth-feasibility-consent.test.mjs`, from `integration/intel-app/tests/`.

## Admin sign-up email (after review, 11 Dec 2026)

| File | What | Why |
| --- | --- | --- |
| `app/lib/email.ts` | `signupPageLabel()`; the new-account email's Page is that label (host and path) in the text and the HTML, without a link | A Feasibility site or an Outsource vendor signs up from `/auth?return=/r/<token>`, and the page fell back to the Referer, so the private invitation link reached the admin email; an assistant connection's `return_to` also carries OAuth state. Product and Channel are still read from the full page |

New test: `tests/signup-email-page.test.mjs` (mock emails for Feasibility and Outsource site/vendor sign-ups and assistant connections; only the sign-up route sends the alert, so logging in or connecting an existing account sends none).
