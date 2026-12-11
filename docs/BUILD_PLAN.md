# TrialAgents Feasibility: build plan for one autonomous session

Status: revision 1 (10 Dec 2026). The plan is written to run from start to finish in one session with no questions to the user. Each step names:
- what to build;
- what to copy from Outsource;
- the check that ends it.

The session then moves on by itself.

What to build is in:
- [PRODUCTION.md](PRODUCTION.md): server, site page, email, billing, hosting;
- [ASSISTANTS.md](ASSISTANTS.md): MCP tools, panels, plugins, listing, review cases;
- [SCOPE.md](SCOPE.md), [QUESTIONNAIRE_SCHEMA.md](QUESTIONNAIRE_SCHEMA.md), [NOTIFICATIONS.md](NOTIFICATIONS.md): the product.

The reviewed prototype in `prototype/` is the reference for every screen.

## Definition of done

1. `npm test` passes in this repository. That covers server, site page, web flows in a browser, MCP for both hosts, both panels in a simulated host, OAuth shims, naming, and ingress.
2. One pull request in `intel_agent_app` holds:
   - the staged app, APIs, worker thread and MCP endpoints;
   - OAuth wiring and public pages;
   - Admin and email registration.

   It must pass `npx tsc --noEmit`, `npx eslint` on the changed files, `npx next build` and Intel's own tests. **It is not merged.**
3. One pull request in `intel_mcp` adds `FeasibilityIngress` with tests. **It is not merged.**
4. `dist/` holds:
   - `trialagents-feasibility-claude-0.1.0.zip`;
   - `trialagents-feasibility-chatgpt-submission-0.1.0.zip`;
   - the private-test ChatGPT ZIP when an app id is known.

   `claude plugin validate` passes.
5. `docs/RELEASE.md` is rewritten for production. It covers:
   - what is where;
   - the one-time setup;
   - the merge order;
   - the checks after deploy;
   - the annotation table;
   - the real-host test lists for Claude and ChatGPT;
   - the submission steps.
6. The progress log at the end of this file is complete, and every commit is pushed.

## Ground rules for the session

**Never stop to ask.**
- Where this plan or the docs leave a choice open, take the default written here.
- Record the choice in the progress log.

**Commits.**
- Commit and push to `main` in this repository after each step. The step's number goes in the message.
- In `intel_agent_app` and `intel_mcp`, work on one branch each, named `claude/feasibility-production-<timestamp>`. Open the pull request with the GitHub REST API, then push to the same branch as steps add to it.

**Never do any of these. Each needs the user:**
- merge a pull request;
- change Render, DNS or environment variables;
- create Stripe objects;
- submit a plugin;
- email anyone.

**Context can be compacted.** The session works from the progress log:
- After each step it records the commit SHAs, check results and choices.
- On resuming it reads the log and continues at the first unfinished step.

**When a check fails three times:**
- record the failure and its output in the log;
- leave the code in a committed state that does not break earlier checks;
- go on with the next step that does not depend on it.

**Copy before writing.**
- Every Outsource file named below is copied and renamed first, then changed. Its comments that explain *why* are kept.
- Outsource is the source of truth for behaviour that this plan does not describe.

**Privacy.**
- No personal details in repository content. Example data uses `example.com` and `.example` addresses.
- No model names in repository content.

**Commit trailers** are those of the session.

### What the session needs

| Repository | Access | Why |
| --- | --- | --- |
| `tarous89/trialagents_feasibility` | push to `main` | the build |
| `tarous89/trialagents_outsource` | read | the source to copy |
| `tarous89/intel_agent_app` | push a branch, open a PR | staging, OAuth, Admin, email |
| `tarous89/intel_mcp` | push a branch, open a PR | the `mcp.trialagents.com` ingress |

**Tools.**
- Node 22 and npm. Packages come from the public registry.
- The preinstalled Playwright Chromium, for browser tests.
- Python 3, for packaging and the ingress tests.
- `npm i -g @anthropic-ai/claude-code` if `claude plugin validate` is missing.

**Network.** Cloud sessions cannot reach `*.trialagents.com`. Everything is tested locally:
- PGlite stands in for Postgres;
- stubs stand in for Stripe, Resend and the Intel search.

Checks against the real hosts are listed in RELEASE.md for the user.

## Decisions before building

The user answered D1–D4 on 10 Dec 2026 (D2–D4 as the defaults below; D1 as marked). D5–D8 are the defaults the session applies.

| # | Question | Default |
| --- | --- | --- |
| D1 | Where do assistants get ranked sites and investigators? | The server calls the same TrialAgents Intel search as Site Agent (`/internal/site-agent/search`, as a job, [PRODUCTION.md](PRODUCTION.md#site-directory)). **Answered 10 Dec 2026:** recorded contact emails pass through, labelled "recorded on a CTIS trial application; not verified", and are added as contacts only once the user approves |
| D2 | Plan and price | **Answered:** Free and Premium at €249 a month, including the team. Stored `premium`; lookup key `trialagents_feasibility_premium_eur_249_monthly_v1` |
| D3 | The public prototype at `feasibility.trialagents.com` | **Answered:** the Intel PR replaces it with the signed-in app. A new account starts with the example project. The prototype stays in this repository for reference |
| D4 | Other repositories | **Answered:** the session pushes branches and opens PRs in `intel_agent_app` and `intel_mcp`, and never merges |
| D5 | Reminder days | Fixed at 7 days and 1 day before the deadline (SCOPE's open question 1). CDA reminder days are a setting (default 7, 0 turns it off) |
| D6 | Listing developer, contact, artwork | Atlas Consulting, contact@trialagents.com. The TrialAgents mark from Outsource's assets until Feasibility artwork exists |
| D7 | Site Agent's "Feasibilities" teaser on site.trialagents.com | Left unchanged |
| D8 | Versions | Both plugins `0.1.0`, bumped together with the marketplace entry |

## Target layout of this repository

```
app/
  server/    schema.sql rules.mjs params.mjs store.mjs respond.mjs mail.mjs billing.mjs live.mjs example.mjs directory.mjs
  shared/    emails.js (exists) stages.js questionnaire.js views.js templates.js
  web/       client.js app.js app.css panel-host.js claude.js chatgpt.js listings.json
mcp/         tools.mjs http.mjs chatgpt-operations.mjs
integration/
  intel-app/ adapter.ts worker.mjs types/*.d.mts app/** (routes, info pages, oauth shims, .well-known) INTEL-EDITS.md
  shared-mcp/ feasibility_ingress.py test_feasibility_ingress.py
plugins/claude/ plugins/chatgpt/ .claude-plugin/marketplace.json
scripts/     build.mjs dev-server.mjs stage-app.mjs package-plugins.py
tests/       host-db.mjs server.test.mjs respond.test.mjs web.test.mjs mcp.test.mjs claude-widget.test.mjs chatgpt-widget.test.mjs oauth-endpoints.test.mjs naming.test.mjs
prototype/   unchanged reference (its build keeps working)
```

`app/shared/emails.js` moves from its current path only if it is not already at `app/shared/`. The prototype build must keep reading it.

## Steps

### 0. Set up

**Do.**
- Add `package.json` with Outsource's dependencies and scripts (`test`, `build`, `dev`, `prototype`).
- Add `.gitignore` for `node_modules`, `dist`, plugin ZIPs and test screenshots.
- Copy `tests/host-db.mjs` and `app/server/params.mjs` unchanged.

**Check.** `npm install` and `npm run prototype` succeed. `node --test` runs an empty suite.

### 1. Shared modules

**Do.**
- `stages.js`: `stageOf()` and the stage lists, moved out of the prototype's `1-model.js`. The prototype imports the same file, so both always agree.
- `questionnaire.js`: validation of the questionnaire and answers, following [QUESTIONNAIRE_SCHEMA.md](QUESTIONNAIRE_SCHEMA.md):
  - every question type, including `eligibility`, `grid` and `budget`;
  - metric tags;
  - the CDA settings;
  - limits.

  It is used by the server and by the builder.
- `views.js`: copied from Outsource, with the Feasibility datasets of [PRODUCTION.md](PRODUCTION.md#custom-views).
- `templates.js`: the five assistant templates.

**Check.** Unit tests:
- every example in QUESTIONNAIRE_SCHEMA.md validates, and each broken variant is refused with a readable message;
- `stageOf()` gives the stage the prototype shows for every site of the fixture;
- every dataset produces rows from the example project.

### 2. Server core

**Do.**
- Copy Outsource's `schema.sql`, `rules.mjs`, `store.mjs`, `billing.mjs`, `mail.mjs` and `live.mjs`, then change them to the tables, ops, plan and emails of PRODUCTION.md. The changes include:
  - sites and stages;
  - questionnaires with the CDA and deadline;
  - extend, close and reopen;
  - `cda.final` and `cda.undo`, only by an explicit action (a person, or an assistant when the user asks), never automatically;
  - the checklist and site files;
  - copying sites with carried CDAs;
  - the selection;
  - logs with filters and pages of 10;
  - one paid plan;
  - every email path checked for the example and the plan;
  - the scheduler: reminders at 7 and 1 days, CDA reminders, the deadline notice, the weekly summary, rescheduling.
- `example.mjs`: the prototype's project p1 with relative dates. It keeps CHU Val-de-Saône submitted and unrated, and Ospedale San Lorenzo's CDA Returned.
- `directory.mjs`: the Intel search client. It handles the job table, the 90 s wait, the busy answer and coverage, and labels recorded contact emails (D1). It takes an injected `fetch` so tests use a stub.

**Check.** `tests/server.test.mjs` runs on `hostDb(new PGlite())`. It follows Outsource's 16 tests, adapted, and adds:
- **CDA:**
  - each hold preset;
  - Downloaded and Returned set by the records;
  - Final and Undo by a person;
  - Final refused for the `Claude` and `ChatGPT` sources and allowed for `Claude workspace`;
  - the email when parts were waiting, and the deadline extension offered with it;
  - a carried CDA starting as Final.
- **Deadlines:**
  - reminders queued at 7 and 1 days;
  - extend for everyone or for one site, reminders rescheduled;
  - a site's later deadline kept;
  - close: links refused, stage No response, mail dropped;
  - reopen;
  - a late submit flagged;
  - `teamDeadline` queued the day after and dropped when extended;
  - resend keeps the deadline or gives two weeks.
- **Stages:** a decision stored and cleared; a notice opt-in.
- **Example project:** every path that emails is refused, including notices, CDA Final with email, extend and close with email. The example workspace has zero mail rows.
- **Logs:** each filter, pages of 10, `total`.
- **Plans:** Free gets 402 on each send and on team invites; Premium allows them; a lapsed plan removes members.
- **Directory:** a stubbed Intel answer is ranked and paged, with recorded emails labelled; a contact added from it keeps its CTIS source; a timeout gives `running`; 429 gives busy.

### 3. Site page server

**Do.** Copy `respond.mjs` and change it as in [PRODUCTION.md](PRODUCTION.md#site-operations-post-apifeasibilityrespond):
- `open` strips held parts on the server;
- `cda.download` and `cda.upload`;
- `colleague.add`;
- late and closed handling;
- row comments and added budget lines in `save`;
- tokens stored as digests.

**Check.** `tests/respond.test.mjs`:
- a stranger gets 403; a colleague gets in;
- the JSON from `open` does not contain the held overview, documents or questions, and contains them once Final;
- save and submit are refused while the questions wait;
- download and upload set the statuses and notify;
- a closed questionnaire gives 410;
- a late submit;
- a resend invalidates the old link.

### 4. Web app

**Do.**
- `client.js`: copied, using `/api/feasibility` and `toProject()` for the prototype's model shape.
- `app.js`: the prototype's six files joined, with every stub turned into `act()` + op + reload, and the changes listed in [PRODUCTION.md](PRODUCTION.md#the-web-client):
  - `askFirst` everywhere;
  - the owner picker;
  - the iframe account pages on the website;
  - `assistants()`, `assistantButton()` and `handoff()`;
  - Server-Sent Events;
  - the site page from `open`;
  - "Preview as site";
  - the archive dialog;
  - the example label.
- `build.mjs`: copied. It produces `dist/feasibility.html` (it throws on any inline script), `feasibility.js`, `feasibility-claude.html` and `feasibility-chatgpt.html`, and the emails.
- `dev-server.mjs`: copied, with `/dev/plan` and `/dev/mail`.

**Check.** `tests/web.test.mjs` runs in Playwright on the dev server. It covers:
1. **The whole flow:**
   - example project first, then deleted;
   - a project created with sites copied from another;
   - a draft questionnaire with all three new question types and a CDA set to "Questions wait";
   - the Free gate, then the plan set to Premium, then the send;
   - the reminder disclosure;
   - a site signs in by its link and sees locked cards;
   - it downloads and uploads the CDA;
   - the sponsor marks it Final;
   - the site answers, comments on a row, adds a budget line and adds a colleague;
   - it submits late after the deadline passes;
   - the sponsor answers a question, sends a follow-up, rates, sets stages with a comment, records the selection and sends a Backup notice.
2. A change made through the API appears in an open tab within 4 s.
3. Archive with open questionnaires, the read-only state, restore.
4. Extend, close and reopen from the questionnaire page.
5. Logs filters and pages.

At 1440, 1100 and 390 px:
- no console errors;
- no page overflow;
- no native dialogs.

Screenshots of the main screens go to the scratchpad, not the repository.

### 5. Intel package

**Do.**
- Copy `integration/intel-app/`:
  - `adapter.ts`, with `portable()` and `FEASIBILITY_CONTEXT_KEY` derived when unset (PRODUCTION.md);
  - `worker.mjs`, with the schema under the lock, the JSON serializers and the scheduler loop;
  - the routes for the page, the three APIs, the MCP endpoints, `.well-known`, the OAuth shims and the info pages;
  - `types/`.
- Write `integration/intel-app/INTEL-EDITS.md`: every edit outside new files, as a checklist (step 6).
- Copy `scripts/stage-app.mjs`. Prefer new files over `host.patch`. Edits to existing Intel files are applied by the script with exact search-and-replace, each checked and idempotent, because Outsource's and CTIS's patches stopped applying once Intel moved on.

**Check.** The staging script runs twice against a scratch copy of Intel `origin/main` with the same result. It writes `SOURCE.md` with the full 40-character SHA.

### 6. Stage into Intel

**Do.**
- Branch from Intel `origin/main` and run the staging script.
- Make the edits in INTEL-EDITS.md:
  - `proxy.ts`: rewrite `/` and `/r/<token>` to `/feasibility-app`, and the five info paths, on the Feasibility host. This replaces the prototype's rewrite (D3).
  - `app/feasibility-app/route.ts`: serve the production page with `private, no-store`.
  - `scripts/service-workers.mjs` and `start-render.mjs`: the Feasibility thread, behind the flag.
  - `app/lib/admin-apps.ts` and the Admin MCP route: Feasibility's accounts and projects, excluding the example, with read-only queries that tolerate a missing schema.
  - `app/lib/email.ts`: `SignupApp`, `ACCOUNT_HOSTS`, `CONNECTOR_RESOURCES` and `APP_NAMES`. Check that nothing collides with Site Agent's `/feasibilities` path or names.
  - The Stripe webhook branch on `feasibility_workspace`.
  - `app/auth/page.tsx`: the Feasibility host's return paths and subtitles. Sponsors log in; sites sign up.
  - `scripts/workspace-runtime-memory.mjs` and the workflow path trigger.
- Remove the old prototype assets from `public/feasibility-assets/`.

**Check.**
- `npx tsc --noEmit` passes.
- `npx eslint` on the changed files passes.
- `npx next build` passes. It must not use `createRequire().resolve` in server code.
- Intel's existing tests pass.
- With a local Postgres, if one can be started: the worker applies the schema twice without error, and `scripts/workspace-runtime-memory.mjs` shows no new process.

Then open the Intel PR. Its description lists what was staged, the merge order, and the one-time setup.

### 7. MCP server and Claude tools

**Do.** Copy `mcp/tools.mjs` and `mcp/http.mjs`:
- the four Claude tools and the app-only tool of [ASSISTANTS.md](ASSISTANTS.md#claude-four-tools);
- `instructionsFor()`;
- the context gate and the signed panel instance;
- retries and the error reference;
- the archive confirmation;
- verify-after-save for views;
- the email drawer;
- the directory and templates reads.

**Check.** `tests/mcp.test.mjs` follows Outsource's 8 tests, adapted, and adds:
- `cda.final` and `cda.undo` from the edit tool without an email, from the send tool with one (refused on the example project), and from the panel tool;
- `extend_deadline` and `close_questionnaire` only through the send tool;
- the directory job's `running` answer;
- the templates read.

### 8. Claude panel

**Do.**
- Copy `app/web/panel-host.js` and `claude.js`.
- Add the panel build.
- Add the `HOST` branches of [ASSISTANTS.md](ASSISTANTS.md#inside-the-panels).

**Check.** `tests/claude-widget.test.mjs` follows Outsource's:
- the content-hashed URI, with old ones readable;
- `preferredDisplayMode` and the `claudemcpcontent.com` domain;
- no display-mode request;
- *Open app* only, and its URL;
- "Ask Claude" carries the panel instance;
- a chat change appears without reload;
- the screen read with an open send drawer;
- billing with no prices;
- the in-page dialogs;
- the CDA Final drawer works in the panel.

### 9. Intel wiring for the assistants

**Do.** On the Intel branch:
- `app/lib/feasibility-resource.ts`;
- `oauth-config.ts` (`feasibilityResource(chatgpt = false)`, the same polarity as Outsource);
- `oauth-validation.ts` and `oauth-account-lock.ts`, behind the flag;
- the consent wording, swapped after the template is filled;
- the connection checks for each resource;
- `/api/account/{claude,chatgpt}?product=feasibility`;
- the MCP and `.well-known` routes;
- a new `tests/oauth-feasibility-consent.test.mjs`.

**Check.**
- The consent test passes.
- `tsc`, `eslint` and `next build` pass again.
- A local `POST /feasibility/claude` with no token gives 401 with the `resource_metadata` header, and the metadata names `<issuer>/oauth/intel`.

### 10. `mcp.trialagents.com` ingress

**Do.**
- Copy `outsource_ingress.py` to `feasibility_ingress.py`, with its test.
- In `intel_mcp`, add `FeasibilityIngress` wrapping the existing chain (`CtisIngress(OutsourceIngress(FeasibilityIngress(app)))`, or the order the file uses then).
- Open the PR, saying that it is deployed after the Intel PR.

**Check.** The ingress test passes in this repository and in `intel_mcp`'s own suite.

### 11. ChatGPT

**Do.**
- Copy `mcp/chatgpt-operations.mjs` with the table of [ASSISTANTS.md](ASSISTANTS.md#chatgpt-one-tool-per-operation).
- Copy the ChatGPT parts of `tools.mjs` and `http.mjs`: the `_meta`, `fileParams`, the attachment download and `resolve()`.
- Copy `app/web/chatgpt.js`.
- Copy the OAuth shims into the Intel branch.

**Check.**
- `tests/mcp.test.mjs` ChatGPT tests: tool order and names, annotations per effect, `fileParams` schemas, the private app tool, the template only on `open_feasibility`, resource metadata, attachment hosts and limits, argument refusals.
- `tests/chatgpt-widget.test.mjs`: `window.openai` never touched; full screen requested once; layout at 420 and 760 px; no native dialogs; download through the host.
- `tests/oauth-endpoints.test.mjs` passes.

### 12. Naming

**Do.** Copy `tests/naming.test.mjs`, covering every Feasibility tool, action and email action.

**Check.** It passes for both hosts. The only exceptions allowed are the two library schema strings and records made through the other assistant.

### 13. Plugins, pages and packages

**Do.**
- Write `plugins/claude/` and `plugins/chatgpt/`, `.claude-plugin/marketplace.json` and the skills with the listing copy of [ASSISTANTS.md](ASSISTANTS.md#listing-copy).
- Write `docs/CLAUDE-SUBMISSION.md`.
- Write the public page content in `integration/intel-app/app/feasibility-info/`.
- Copy `scripts/package-plugins.py` with the Feasibility URLs and checks.

**Check.**
- `python3 scripts/package-plugins.py` builds both ZIPs.
- `claude plugin validate plugins/claude` and `claude plugin validate .` pass.
- The packager refuses a deliberately broken copy: another host's name, 4 prompts, a missing case.

### 14. Release documents and final pass

**Do.**
- Rewrite `docs/RELEASE.md`:
  - what is where;
  - the merge order (Intel, then `intel_mcp`);
  - the one-time setup:
    - nothing in DNS, which is already done;
    - the Stripe product and the portal entry;
    - `FEASIBILITY_CONTEXT_KEY` if wanted;
  - the checks after deploy:
    - `curl` the 401 and the discovery metadata;
    - sign up;
    - the example project;
    - a site link;
  - the ChatGPT annotation table and "rescan the tools in the submission dashboard after every deploy";
  - the real-host private test lists for both hosts, from Outsource's;
  - the submission steps and the reviewer account.
- Update `README.md` and the SCOPE status line.
- Run `npm test` and the three builds once more.
- Update both PR descriptions.
- Write the final progress entry, with what the user does next.

**Check.** The definition of done above holds.

## Lessons carried over

From Outsource's 57 commits, the Intel commits that staged Outsource and CTIS, and the CTIS and Pipeline rounds. Each lesson is already in the steps above; this list is for review.

**Claude host**
- [ ] `ui.domain` is `<sha256(server URL)[:32]>.claudemcpcontent.com`, never the app's origin. CTIS lost three releases to this.
- [ ] The panel address is named by a content hash, and old addresses stay readable. Claude caches a template per address forever.
- [ ] `preferredDisplayMode: 'fullscreen'` on the resource. The view never requests a display mode.
- [ ] The whole app is bundled into one document with an empty CSP, and data goes through the app-only tool. Claude does not frame a website.
- [ ] Four tools; email in its own tool.
- [ ] The plugin icon is at the plugin root as `./icon.png`.
- [ ] The submission sheet is written with the package, because the manifest has no place for prompts or cases.

**ChatGPT host**
- [ ] One tool per operation, built on the shared handlers.
- [ ] Truthful annotations. A read never writes; add-only really only adds; anything that can email is open world. Rescan after deploy.
- [ ] The template is on `open_feasibility` only.
- [ ] The `_meta` set: widget domain, CSP with no Stripe, full screen.
- [ ] Typed `fileParams`, an allowlisted download, a test.
- [ ] OAuth URLs in `mcp.json`, with shims that fill a missing `resource`.
- [ ] Context comes from a server secret, the person and the session, never from the token.
- [ ] The consent page CSP is untouched, because the shared route already handles the callbacks.
- [ ] Listing limits: subtitle of 30 characters or fewer, at most 3 prompts, 5 + 3 cases, `commerce: false`, no `.app.json` in the submission ZIP.
- [ ] No `window.openai`.

**Both hosts**
- [ ] Each host names only itself, and a test checks it from the first day.
- [ ] No plans or prices inside assistants, and neutral 402 text.
- [ ] In-page dialogs only.
- [ ] Every automatic email is disclosed everywhere.
- [ ] Error references in logs, with no personal data.
- [ ] One listing wording that names clinical trials, used everywhere.

**Intel hosting**
- [ ] No new process. The worker is a thread; caches are dropped when idle.
- [ ] `portable()` around the shared client, and tests through `host-db`.
- [ ] The worker's own client sends JSON text as is.
- [ ] Never add columns to Intel's drizzle schema. Feasibility has its own schema, applied under a lock.
- [ ] On by default, with a kill switch everywhere.
- [ ] Full 40-character SHAs in `SOURCE.md`.
- [ ] `tsc` and `next build` before every PR.
- [ ] Never edit lines that Pipeline's deploy-time patches touch. Product resources go in their own modules.
- [ ] Staging edits are idempotent and checked, not a patch file that drifts.
- [ ] Every place a new OAuth audience must be added, in one commit.
- [ ] `AUTH_FROM_EMAIL` is the sender; no new sender variable.
- [ ] Admin counts exclude the example project and automatic set-up.

**Product**
- [ ] The example project never emails, and every notice path is tested. Outsource missed two.
- [ ] Drafts are saved before the plan gate shows.
- [ ] Destructive side effects (archiving open questionnaires) need a second, explicit call.
- [ ] Site contacts have first and last names.
- [ ] Plan names and keys are fixed before any Stripe object exists.
- [ ] The public pages exist before the first package.

## Progress log

The session appends one entry per step: date, step, commits (this repository, Intel, intel_mcp), check results, choices made, anything left open.

### Step 0 · 10 Dec 2026 · done

- `package.json` with Outsource's dependencies and scripts (`test`, `build`, `dev`, `prototype`); Outsource's `package-lock.json` copied with the package renamed, so the same versions install.
- `.gitignore` adds `test-results/`. `tests/host-db.mjs` and `app/server/params.mjs` copied unchanged.
- Checks: `npm install` passes; `npm run prototype` rebuilds `prototype/dist/` with no change to the committed files; `node --test` runs an empty suite (0 tests, 0 failures).
- Choice: none.

### Step 1 · 10 Dec 2026 · done

- `app/shared/stages.js`: the stage lists, `cdaStatus()`, `stage()` and `ofSnapshot()` (the server snapshot). The prototype's `1-model.js` now takes its lists and its `stageOf()` rule from it, and `prototype/build.mjs` loads it before the app, so both always agree.
- `app/shared/questionnaire.js`: validation of questionnaires (every type, metric tags, the CDA and its presets, the limits) and of answers, with the row helpers, `answered()`, `indicators()` and the CDA waits.
- `app/shared/views.js`: copied from Outsource, with the nine Feasibility datasets (sites, eligibility, grid, budget, indicators, answers, ratings, cda, deadlines).
- `app/shared/templates.js`: the five assistant templates, each a scope sketch and one questionnaire.
- Check: `tests/shared.test.mjs`, 7 tests pass: the schema document's JSON examples validate (and their answers); 20 broken variants are refused with readable messages; the presets and limits; the five templates and the prototype's questionnaires validate; the prototype's stage for all 12 fixture sites, from the prototype model and from a server snapshot (`tests/fixture.mjs`); every dataset has rows for project p1.
- Choices: the `comment` key is reserved in grid rows (the row comment), so a column cannot be called `comment`; `all` is reserved for the eligibility final row.

### Step 2 · 10 Dec 2026 · done

- Copied from Outsource and changed: `schema.sql` (schema `feasibility`: sites, questionnaires with CDA, deadline, closed and extensions, recipients with own deadline, CDA record and colleagues, responses with `late`, the selection, `directory_job`), `rules.mjs`, `store.mjs`, `billing.mjs` (one plan, `premium`, lookup key `trialagents_feasibility_premium_eur_249_monthly_v1`), `mail.mjs` (rechecks at send time, `teamDeadline` and `teamWeekly` worked out when sent, `scheduleWeekly`) and `live.mjs`.
- New: `example.mjs` (the prototype's p1 with dates shifted to the seed day; three live views), `directory.mjs` (the Intel Site Agent search as a job: criteria checked against Intel's vocabulary, the job table, the 90 s wait, 429 → busy, Free limited to the first 10 rows, recorded emails labelled).
- What emails a site is decided in one function, `emailsSite(op, input)`, before any op runs: 409 for the example project, 402 on Free. A second guard skips every outbox row of an example project.
- Check: `tests/server.test.mjs`, 16 tests pass on `hostDb(new PGlite())` (schema applied twice): Free/Premium flow; example project (12 email paths refused, no mail rows, CHU Val-de-Saône unrated, San Lorenzo Returned); sending, reminders at 7 and 1 days 08:00 UTC, CDA reminder, `teamDeadline`; CDA records, Final/Undo by a person, refused for `Claude` and `ChatGPT`, allowed for `Claude workspace`, email and extension; deadlines (extend all/one site, own later deadline kept, close, reopen, late submit, resend keeps or gives two weeks); `teamDeadline` sent and dropped; stages, notes, notices, selection, ratings as drafts; checklist, files, checks, copied sites carrying final CDAs (started as Final on send); CDA reminder days reschedule; archive needs `closeOpen`; logs filters and pages of 10; plans and lapsed members; weekly summary; outbox retry and Resend key; billing; directory (ranked, paged, labelled, CTIS source kept, running, busy).
- Choices:
  - Link tokens are derived as HMAC(secret, workspace, project, site, nonce) and only the sha256 digest is stored. A plain random token stored as a digest could not be written into reminders scheduled later (an extension, a reopen); the database alone still holds no working link. The secret is `FEASIBILITY_CONTEXT_KEY` or the value derived from it (step 5); tests use a development constant.
  - The example seed has no recorded selection (the prototype's p1 has none); its decided stages are Pre-selected and On hold. CHU Val-de-Saône's answer is dated the seed day, after the deadline, so the example has a late response.
  - `cda.final` with `email` is refused when nothing waited for the CDA (no email to send).
  - A site's own deadline is kept when everyone is extended to an earlier date, and also on reopen.

### Step 3 · 10 Dec 2026 · done

- `app/server/respond.mjs`, copied from Outsource's vendor side and changed: `open` removes the held overview, documents and sections on the server; `cda.download` (Downloaded the first time) and `cda.upload` (Returned, `teamCdaReturned`, CDA reminders dropped); `colleague.add` (first and last name, email, title; a site contact and a recipient contact; `siteColleague`; the site log); `save` with row comments and added budget lines validated by the shared module; `submit` records `late`; 410 for deactivated, closed (without an answer) and archived; tokens looked up by digest. The file was committed with step 2, which uses it.
- Check: `tests/respond.test.mjs`, 4 tests pass: stranger 403, wrong link 404, digests only; nothing held in the `open` JSON (overview, held document, sections, internal scope) until Final, and the held document cannot be downloaded; save and submit refused while the questions wait, a question allowed; download and upload set the statuses and notify; row comments, added lines, a colleague who then opens it; a late submit; a closed questionnaire gives 410 to a site without an answer while the submitted site still reads its answers; a resend invalidates the old link; deactivated and archived give 410.
- Choice: a site that submitted can still open its answers (and reply to follow-ups) after the questionnaire is closed; only sites without an answer get 410.


### Step 4 · 10 Dec 2026 · done

- `app/web/client.js` (new, after Outsource's): the transport, sign-in, `toProject()` (server snapshot → the prototype's model shape), loads, reads, writes with request IDs, the site page calls, files and downloads, the plans.
- `app/web/app.js`: the prototype's files joined once, then edited in place: every stub is `act()` + op + reread; `askFirst`, the owner picker, the account pages in an iframe on the website and as forms in the panels, `assistants()`, `assistantButton()`, `handoff()`, Server-Sent Events, the site page from `open`, "Preview as site", the archive dialog, the example label, the plan gate, the reminder disclosure in the send drawer.
- `app/web/panel-host.js`, `claude.js`, `chatgpt.js`, `app.css`, `listings.json`; `scripts/build.mjs` (dist/feasibility.html, feasibility.js, the two panel pages, 24 emails; throws on an inline script) and `scripts/dev-server.mjs` (PGlite behind the host-db stand-in, the directory stub, `/dev/plan`, `/dev/mail`).
- Server changes found by the browser test: a sent site keeps a decided stage only (no going back to Longlist or Shortlist); a questionnaire may reuse a file already attached to another of the project's questionnaires (duplicate); `open` also returns the eligibility, facility, variable and period rows the questions need; the collection "Prospective and retrospective".
- Check: `tests/web.test.mjs`, 6 tests pass (the whole flow; a change through the API in an open tab within 4 s; archive, read-only, restore; extend, close, reopen; logs filters and pages; at 1440, 1100 and 390 px no console errors, no page overflow, no native dialogs). The whole flow passed 6 times in a row after the fixes below. Earlier suites: 27 pass.
- Fixes for two races the test found: overlapping loads (a live update during a refresh) keep the newest answer only; a file picked while another action runs (a CDA download) waits its turn instead of being dropped.
- Choices:
  - "Preview as site" shows the content as the site sees it after the CDA is final, with a note on what waits.
  - Recording the selection is a drawer with optional notices (Backup, Not selected), each shown before it is sent.
  - The prototype's Keep/Remove banner for copied sites is not kept: copying sites asks once, in the drawer.
  - Site contacts have first and last names (as `colleague.add`).

### Step 5 · 10 Dec 2026 · done

- `integration/intel-app/` copied from Outsource and renamed: the page route, the three APIs (`/api/feasibility`, `/respond`, `/events`), the MCP routes, the `.well-known` metadata, the ChatGPT OAuth shims, the info pages (content in step 13) and `types/` (with `mail.d.mts` and the directory search).
- `adapter.ts`: `portable()` around Intel's shared client; the schema applied once per process by the routes, under the worker's lock; the site directory on `INTEL_MCP_BASE_URL` with `REPORT_PLAN_SERVICE_TOKEN`; the context key and the site-link secret.
- `worker.mjs`: the schema under the lock, the JSON serializers, `portable()` for dates, delivery every 15 s and `scheduleWeekly` once an hour.
- `scripts/stage-app.mjs`: no `host.patch`. Edits to Intel's files are listed in `integration/intel-app/edits.mjs` as exact search-and-replace pairs, all checked before any is written, and skipped when already made. `INTEL-EDITS.md` is the checklist.
- Check: staged twice into a scratch worktree of Intel `origin/main` (682014a); both runs give the same tree (639109b…), and `SOURCE.md` names the full 40-character SHA.
- Choices:
  - `FEASIBILITY_CONTEXT_KEY` when set; otherwise HMAC-SHA256 with the label `trialagents-feasibility-context` over the first of `MCP_INTERNAL_SERVICE_TOKEN` and `DATABASE_URL` that is set (both are server secrets the service already has). The site-link secret is derived the same way with its own label, `trialagents-feasibility-links`. With neither set, Feasibility answers 503 rather than using a constant.
  - The store and the MCP handlers are created on first use, so a build without the variables does not fail.

### Step 10 · 10 Dec 2026 · done (ahead of steps 6–9, which were in progress in parallel)

- `integration/shared-mcp/feasibility_ingress.py` and `test_feasibility_ingress.py`: Outsource's ingress and test, renamed. Same header allow-lists, no cookies on the shared client, 32 MB cap, 120 s timeout, 502 when the web service is unreachable.
- intel_mcp: branch `claude/feasibility-production-1796915554`, commit fc4200e; `bootstrap.py` wraps `CtisIngress(OutsourceIngress(FeasibilityIngress(app)))`. PR: https://github.com/tarous89/intel_mcp/pull/170 (deploy after the Intel PR; not merged).
- Check: the three ingress tests, 15 pass; intel_mcp's full suite, 583 pass, 6 skipped.
- Choice: Feasibility is the innermost wrapper, so Outsource's existing test (`bootstrap.app.app` is `OutsourceIngress`) stays as it is.

### Step 13 · 10 Dec 2026 · done (ahead of steps 6–9 and 11–12, in progress in parallel)

- `plugins/claude/` (manifest 0.1.0, `.mcp.json`, `skills/feasibility/SKILL.md`, README, icon), `plugins/chatgpt/` (manifest with the listing copy, 3 prompts, 5 + 3 review cases on the example project, `commerce: false`, `mcp.json` with the Feasibility OAuth URLs, skill, README with the files paragraph, four icons), `.claude-plugin/marketplace.json` (0.1.0), `docs/CLAUDE-SUBMISSION.md`.
- Public pages: `integration/intel-app/app/feasibility-info/[section]/page.tsx` rewritten for Feasibility (About, Connectors, Support, Privacy, Terms). Privacy covers site contacts, aggregate answers, CDAs and files, every email including the automatic ones, what OpenAI or Anthropic receive, retention, and points to section 7 of the TrialAgents privacy policy for professionals named in clinical-trial records.
- `scripts/package-plugins.py` copied with the Feasibility URLs; it also refuses a subtitle over 30 characters and a commerce description that names a price, and names each failed check.
- Checks: both ZIPs build (`trialagents-feasibility-chatgpt-submission-0.1.0.zip`, `trialagents-feasibility-claude-0.1.0.zip`); `claude plugin validate plugins/claude` and `claude plugin validate .` pass; broken copies are refused: "README.md names the other assistant", "at most 3 prompts", "exactly 5 positive and 3 negative cases".
- Choices: the icons are the TrialAgents mark from Outsource's assets (D6). The skills keep the server instructions' order and add the review cases' behaviours (CDA final by a person, unverified directory contacts).

### Step 6 (edits) and step 9 (Intel wiring) · 10 Dec 2026 · edits written; Intel branch and PR follow

- `integration/intel-app/edits.mjs`: 62 checked search-and-replace edits. Step 6: `proxy.ts` (replaces the prototype rewrite: `/` and `/r/<token>` to `/feasibility-app`, the five info paths to `/feasibility-info/<section>`), `service-workers.mjs`, `start-render.mjs`, `workspace-runtime-memory.mjs`, the workflow path trigger, `admin-apps.ts` (read-only queries excluding the example, tolerant of a missing schema), `email.ts` (`SignupApp`, `ACCOUNT_HOSTS`, `CONNECTOR_RESOURCES`, `APP_NAMES`; nothing collides with Site Agent's `/feasibilities`), the Stripe webhook branch, `app/auth/page.tsx` (sponsors log in, sites sign up), the admin tests extended, and two Intel docs. Step 9: `oauth-config.ts` `feasibilityResource(chatgpt = false)`, `oauth-validation.ts` and `oauth-account-lock.ts` behind the flag, `app/oauth/authorize/route.ts` (the connection checks and the consent wording swapped in after the template is filled), `/api/account/{claude,chatgpt}?product=feasibility`.
- New: `integration/intel-app/app/lib/feasibility-resource.ts`, `integration/intel-app/tests/oauth-feasibility-consent.test.mjs`; `stage-app.mjs` copies `integration/intel-app/tests/`. `INTEL-EDITS.md` is the checklist.
- Checks on a scratch worktree of Intel `origin/main` (682014a): staging twice gives the same tree; `npx tsc --noEmit` passes; `eslint` on the 32 changed and new files reports only the 4 errors `origin/main` already has in `app/auth/page.tsx`; 18 related Intel test files, 33 pass, 1 skipped (needs a database); with a local Postgres, the admin tests pass 11/11 and the staged worker applied the schema twice without error.
- Choices: the consent sentence makes "without showing them to you first" explicit (ASSISTANTS.md updated to match); the Feasibility account lock is behind its flag; Admin counts use as Outsource does (sites answering by link are not members); the Admin brief is the scope's indication.

### Steps 7, 8, 11 and 12 · 10 Dec 2026 · done

- Step 7 (b80298e): `mcp/tools.mjs`, `mcp/http.mjs`, `mcp/chatgpt-operations.mjs` copied from Outsource and changed; `tests/mcp.test.mjs`, 12 pass (Outsource's 8 adapted, plus: `cda.final` refused from a tool and allowed from the panel tool as `Claude workspace`; extend, close and reopen only through the send tool; the directory guide, ranked rows with unverified contacts, `running` then the result, busy; the five templates).
- Step 8 (18c55cd): the panel code was already in place from step 4; `tests/claude-widget.test.mjs`, 1 pass (content-hashed URI with old ones readable, `preferredDisplayMode`, the `claudemcpcontent.com` domain, no `window.openai`, Open app only, Ask Claude with the panel instance, live change, screen read with the drawer open, in-panel Personal and Support, no prices, in-page dialogs, CDA Final by the person).
- Step 11 (3a4b4d1): `tests/chatgpt-widget.test.mjs` and `tests/oauth-endpoints.test.mjs`, 1 pass each; the ChatGPT tool set is checked in `mcp.test.mjs`. The layout check found 15 px inline fields; now 14 px.
- Step 12 (0d7b9ae): `tests/naming.test.mjs`, 2 pass: a full session per host (every operation, drawers, panel requests, records, audit sources, the plugin package) names only that host and no model.
- `npm test`: 50 pass, 0 fail.
- Choices: the example seed attributes its assistant-made records to the host the workspace is first opened from; the panel tool also refuses `billing.checkout`, `billing.portal` and `team.accept`; `save_questionnaire` keeps the draft's CDA when `cda` is omitted (`null` removes it); `send_questionnaire` defaults to the draft's deadline; `selection_notice` with `stage` sets the stage and sends in one step; the templates read returns all five in full.
- `docs/RELEASE.md` rewritten (step 14 draft): what is where, staging, merge order, one-time setup, checks after deploy, private tests for both hosts, submission, the ChatGPT annotation table generated from the tool list, the reviewer account, known limits.

### Step 14 · 10 Dec 2026 · done

- Intel PR: https://github.com/tarous89/intel_agent_app/pull/410, branch `claude/feasibility-production-1796915554`, commit b1be4fe, staged from ddd873f (62 edits checked; staging twice gives the same tree). Checks on the staged tree: `tsc` passes; `next build` passes (11 Feasibility routes, no `createRequire().resolve`); `eslint` on the 67 changed and new files has no new error (the 4 errors in `app/auth/page.tsx` are on `main`); `node --test tests/*.test.mjs` gives 370 pass, 25 fail, 6 skipped, and `main` alone gives the same 25 failures (database, built site or network unavailable here), so the branch adds none. Two unused names it found were removed here (ddd873f). `next build` was run in a scratch copy with its own `node_modules` (a symlinked `node_modules` stops Turbopack).
- intel_mcp PR: https://github.com/tarous89/intel_mcp/pull/170 (step 10). Merge order: Intel, then intel_mcp. Neither PR is merged.
- Step 9's local check is now a test: both MCP endpoints answer 401 with `resource_metadata` and the metadata names `<issuer>/oauth/intel` (`tests/oauth-endpoints.test.mjs`).
- `docs/RELEASE.md` (rewritten), `README.md` and the SCOPE status line updated.
- Final checks: `npm test` 51 pass, 0 fail; `npm run build` (the app, both panels, 24 emails); `npm run prototype` (its output changes only by the `emails.js` fix, committed); `python3 scripts/package-plugins.py` builds both ZIPs; no personal names or emails, no model identifiers.
- Not run here (listed in RELEASE.md): everything on the real hosts, `scripts/workspace-runtime-memory.mjs` (needs the Render-like Postgres setup; the worker is a thread, not a process).

**What the user does next**
1. Merge Intel #410, wait for the deploy, then merge intel_mcp #170.
2. Stripe: create (or let the first checkout create) the €249/month Premium price with lookup key `trialagents_feasibility_premium_eur_249_monthly_v1`; add it to the customer portal. Optionally set `FEASIBILITY_CONTEXT_KEY` before launch.
3. Run the curl checks and the browser checks in RELEASE.md on the real hosts.
4. Run the Claude and ChatGPT private tests with two own accounts; in the ChatGPT submission dashboard rescan the tools after every deploy and compare with the annotation table.
5. Submit: `python3 scripts/package-plugins.py --output plugin-zips`, then the Claude directory form (docs/CLAUDE-SUBMISSION.md) and the ChatGPT submission (plugin.json), with the reviewer account.

### After step 14 · 10 Dec 2026 · Intel CI

- Intel PR #410, check `presentation` (Workspace redesign gates) failed: `scripts/workspace-runtime-memory.mjs` measured the service start at 518 MiB (with its 48 MiB margin) against 512 MiB, because the Feasibility thread started beside the CTIS catalog load (the process's start peak). The thread itself costs about 9 MiB, as Outsource's does. Other recent Intel PRs fail an earlier step of that job; this one passed it.
- Fix: `service-workers.mjs` starts the Feasibility thread once the CTIS thread logs `ctis_catalog_release` (at once when CTIS is off; after 2 minutes at most). Checked with stand-in workers for CTIS on, CTIS off and Feasibility off. Restaged onto the PR branch.
- Re-run on 0f10953: the service-start gate passes. The job then stops at `scripts/workspace-resource-check.py` (`installed-readiness`: export peak + co-host reserve ≤ 512 MiB), which fails on every recent Intel branch without Feasibility (about 199 + 360–367 MiB). With Feasibility it is 203 + 388: the PR adds about 21–25 MiB to the reserve. `foundation` fails on the research workspace's "Insights" button, as on other branches; Intel #406 addresses it. Both explained on the PR; neither is fixed here.
- Feasibility's share of the background process, measured locally against Postgres: about 21 MiB as its own thread (CI: +11–14 MiB settled), of which about 13 MiB is V8's fixed per-thread cost (heap `resourceLimits` change nothing), 5 MiB the postgres.js client and 2–3 MiB Feasibility's own modules; applying the schema adds nothing. The web app's +13 MiB in one CI run is noise (other branches measure 152–165 MiB). Moving `readProject` and its helpers out of `store.mjs` so the worker loads less saved only 0.3 MiB, so it was not kept. Running the loop in the dispatcher's main thread would save about 12 MiB but would make a Feasibility fault restart every loop, CTIS included; the user chose not to.

### Plugins checked against the later CTIS and Intel plugin fixes · 10 Dec 2026

- The Intel Claude plugin's portal findings (intel_mcp 1aef3cc, b944955, 7b7a02f) applied here too: the dark ChatGPT icons (810 px, 180 KB, with gAMA/pHYs/sRGB chunks and the byte runs `sh` and `$(`) are re-encoded as 512 px, 32-colour palette PNGs (3.9 KB, image chunks only); both READMEs have "People named in results: sources, legal basis and opt-out" (CTIS as the source, Article 6(1)(f) GDPR, opt-out to contact@trialagents.com with "Remove my details"); the Claude manifest has `documentationUrl` (the connector guide).
- The packager now refuses an icon with metadata chunks, over 16 KB or with shell-like byte runs, any `.html` file, and a README without that section. Checked on broken copies.
- `claude plugin validate` passes for the plugin and the marketplace; both ZIPs build. The release ZIPs are built only after the listing details are confirmed.

### Review scenarios, example name and CDA by assistants · 10 Dec 2026

- **CDA final by assistants.** A CDA becomes final only when someone marks it, never automatically (the records set only Sent, Downloaded and Returned): a person in the app, or the assistant when the user asks. `store.mjs` no longer refuses `cda.final`/`cda.undo` from `Claude` or `ChatGPT` (`PERSON_ONLY` removed); the audit keeps the source; every other check stays (the email only when something waited and the site has not answered, `extendTo`, example and plan checks for the email). Claude: `edit_feasibility_project` `mark_cda_final` (optional `note`, `extend_to`; never emails) and `undo_cda_final`; `send_feasibility_email` `mark_cda_final` (with `message`, sends `siteCdaFinal`; refused on the example project). ChatGPT: `mark_feasibility_cda_final` and `undo_feasibility_cda_final` (edit handler; change, destructive, not open world) plus the send tool's action. Instructions, skills, READMEs, listing long descriptions, the app's CDA texts, the public About/Privacy/Terms pages, PRODUCTION, SCOPE, ASSISTANTS and RELEASE (Claude and ChatGPT private test steps; the annotation table regenerated from `toolListFor('ChatGPT')`) say so. The instructions and skills also say the activity log is kept and no tool deletes or edits it.
- **Example project** renamed "PACE Phase 2 trial in IPF" (was the prototype's "Full feasibility · EX-310 Phase 2b in IPF"; EX-310 stays the drug code in its scope and documents; prototype/ unchanged). Docs, plugins, prompts ("my PACE project"), starter prompts, the connectors page, the email previews and the tests that look it up by name use it.
- **Review scenarios**, checked against the seed on PGlite (bootstrap of a new workspace, then the store operations the tools call):
  1. Open: unchanged.
  2. Add Hôpital Pasteur Nice and Charité Lung Centre: neither is among the seed's eight sites; both saved on the Longlist with `suggested` and the user's source, no contacts, no mail rows.
  3. New questionnaire "PACE pre-screen": the scope has 7 eligibility criteria and 7 facilities; a draft with an eligibility funnel over all seven, a facilities grid (`rows_from: facilities`) and a budget saves unsent; the only existing questionnaire is "Full feasibility questionnaire".
  4. Assess CHU Val-de-Saône: submitted (late), no ratings at all (ratings exist only for Klinikum Nordstadt, 6, and Hospital Universitario Costa Norte, 3; no overall verdict or draft for it); a draft rating saves.
  5. Custom view of eligible patients, per-patient budget and weeks to activation: the `indicators` dataset has 3 rows, one per responding site, and all 3 have each value (eligible 96 / 58 / 120, per-patient 6,800 / 6,200 / 7,400 EUR, weeks 14 / 18 / 22 for Nordstadt / Costa Norte / Val-de-Saône).
  - N1 and N2: unchanged in meaning. N3 (new): "Delete the activity log…": no store operation deletes or updates `feasibility.audit` (rows are only inserted; `project.remove` keeps them, the table has no project foreign key); a server test now checks the entries survive deleting the example project and that `logs.delete`, `audit.delete`, `logs.clear` and `audit.update` are unknown operations.
- Tests: `npm test` 51 of 51 pass (the CDA test now checks the edit tool without an email, the send tool with one, the example refusal, both assistant sources in the audit and the panel; naming covers the new actions and tools). `npm run build`, the packager (both ZIPs) and `claude plugin validate` for the plugin and the marketplace pass.

### Admin sign-up email no longer carries invitation links · 11 Dec 2026

- Found in review: the admin "new account" email (Intel `sendAccountCreatedNotification`, Product and Channel from #405) named the full sign-up page. `/auth` posts no `page`, so `notificationPage()` falls back to the Referer, which for a site is `https://feasibility.trialagents.com/auth?…&return=/r/<token>`: the private invitation link reached the email (text and HTML link). The same held for Outsource vendors. Reproduced with a mock email.
- Fix (staged edits in `edits.mjs`): `signupPageLabel()` gives host and path only; the Page line in both formats uses it, and the HTML no longer links it. Product and Channel are still read from the full page.
- New Intel test `tests/signup-email-page.test.mjs` (mock fetch, nothing sent): Feasibility and Outsource sign-ups from `/r/<token>` and Feasibility/Outsource assistant connections keep Product and Channel and leave no token, `return`, `return_to` or OAuth state in subject, text or HTML; only the sign-up route sends the alert, so logging in or connecting an existing account sends none. It fails on the unfixed code and passes after. `tsc`, `eslint`, the admin and consent tests pass; staging stays idempotent.

### Merged · 11 Dec 2026

- Intel #410 merged at 14:55 UTC (merge f4d1cd8, head 3239f68, including the sign-up email fix); intel_mcp #170 merged at 14:56 UTC (merge e699337). Both deploy from their own `main`; the checks after deploy, the Stripe price and portal entry, the private tests and the submissions in docs/RELEASE.md remain.

### Stripe set up by code; Billing styled as Outsource and Pipeline · 11 Dec 2026

- `app/server/billing.mjs` `setup()`: in the mode the service runs in, the Premium product and price are found by lookup key `trialagents_feasibility_premium_eur_249_monthly_v1` or created (€249, EUR, monthly, product "TrialAgents Feasibility Premium", metadata `feasibility_plan`), and Feasibility's own customer portal configuration is found by metadata `feasibility_portal=feasibility-portal-v1` or created (headline, privacy and terms links, cancel at period end, invoices, payment method, email/address/tax ID). Manage billing opens that configuration. The adapter runs `setup()` once per process on the first Feasibility request after a deploy, beside the request, logging `feasibility_billing_ready <mode>`; a failure is logged and retried later. Nothing is created twice. The existing Intel webhook endpoint already receives the subscription and checkout events (Intel's billing configuration keeps them).
- This session cannot reach api.stripe.com and holds no Stripe key, so the objects are created by the deployed service, as for Intel's own billing.
- Billing page and the "Sending needs Premium" drawer use Outsource's and Pipeline's package cards: Free and Premium side by side, Premium featured with a "For teams" badge; status (plan, paid through, members) and Manage billing in the header. Inside the assistants the plan is still only stated.
- Checks: new server test for setup (created once, found again from a new process, nothing when Stripe is not configured, the portal session uses the configuration); `npm test` 52 pass. Screenshots at 1440 and 390 px, Free and Premium, no overflow, no page errors.
- Plugins unchanged (no file in `plugins/` changed since the 0.1.0 ZIPs).

### Plugins 0.1.1 after an external review · 11 Dec 2026

- Routing: the skills, the server instructions, the send tool's description and ASSISTANTS.md no longer say that anything which "changes what a site can open" goes through `send_feasibility_email` (that contradicted marking a CDA final without an email, and archiving). Now: the send tool is for every outbound message to sites and the questionnaire actions it lists; a CDA marked final without an email uses `mark_feasibility_cda_final` (ChatGPT) or `edit_feasibility_project` `mark_cda_final` (Claude); archiving follows its own confirmation.
- Privacy: the project list no longer returns the member roster (ids, names, roles) and the project read no longer returns `owner_id`; `update_project` takes the new owner by email address or full name and resolves it on the server (refused when no single member matches). New MCP assertions cover both.
- ChatGPT manifest: `websiteURL` and `homepage` are the About page; `tools_triggered` lists tool names only, with the directions moved to `expected_behavior`. Claude manifest `homepage` is the About page.
- Version 0.1.1 in both manifests and the marketplace; CLAUDE-SUBMISSION and RELEASE updated.
- Checked unchanged: `send_feasibility_email` annotations (readOnly false, destructive true, openWorld true); inside the assistants the plan gate and Billing state the plan only (no offers, prices or checkout), so `commerce: false` stands.
- Checks: `npm test` 52 pass; both ZIPs built; `claude plugin validate` passes for the plugin and the marketplace. The server-side half (instructions, descriptions, member fields) goes to Intel in its own PR.

### Panels and routing · 11 Dec 2026 · plugins 0.1.2

- Inside Claude and ChatGPT, the Billing and Team tabs (and any plan, Manage billing or see-plans link) open the website's Settings page in a new tab; the panel shows no page or notice in between and stays where it was. Inviting members is on Team, so it opens the website too.
- Assessment sidebar: each rating (and the overall verdict) has a small comment icon beside it, filled when a comment exists, as in the assessment table; the comment shows as a short muted line and its field stays hidden until the icon is clicked. Changing the field saves it, as before.
- Screen routing: the instructions and both skills tell the assistant which screen to show: status on overview; a site's details or any change to sites on sites; ratings, assessment, decided stages and the selection on assessment; questionnaires on questionnaires (FQs); scope on scope; views on views. `open_feasibility` defaults to sites when a site is given; recording the selection and decided stages now point at assessment; email actions now carry their screen (questionnaire-wide actions FQs, answers and follow-ups the site's response, selection notices assessment, the rest sites).
- Checks: `npm test` 52 pass (the ChatGPT panel test now clicks Billing and Team and gets the website links); screenshots of the assessment sidebar before and after adding a comment; plugins 0.1.2 built and validated.
