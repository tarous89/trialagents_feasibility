# TrialAgents Feasibility

Site feasibility and selection for clinical trials and non-interventional studies, on feasibility.trialagents.com and in Claude and ChatGPT. A sponsor runs one project per feasibility (a pre-screen or a full feasibility): a scope, sites, feasibility questionnaires with an optional CDA, follow-up, assessment and selection. Sites answer on their own page. Built on TrialAgents Outsource: the same product shape, with sites in place of vendors and questionnaires in place of requests.

Status: built for production (10 Dec 2026). It runs inside the Intel web service; the pull requests that deploy it are listed in [docs/RELEASE.md](docs/RELEASE.md) and the [build plan's progress log](docs/BUILD_PLAN.md#progress-log).

## Where things are

| Path | What |
| --- | --- |
| `app/server/` | Store (every sponsor operation, one transaction each), site page operations, rules, outbox and worker logic, billing, the site directory client, live updates, the example project, `schema.sql` |
| `app/shared/` | Stages, the questionnaire schema and validation, custom-view datasets, templates and email templates, shared by the server, the web app and the panels |
| `app/web/` | The web app and the site page (one bundle), and the Claude and ChatGPT panel hosts |
| `mcp/` | The MCP server: Claude's four tools, ChatGPT's tool per operation, the app-only panel tool, instructions |
| `integration/intel-app/` | What is staged into the Intel web app: adapter, routes, worker, public pages, and `edits.mjs` (checked edits to Intel's own files) |
| `integration/shared-mcp/` | `FeasibilityIngress` for `mcp.trialagents.com` (intel_mcp) |
| `plugins/`, `.claude-plugin/` | The Claude plugin and ChatGPT app packages |
| `prototype/` | The reviewed clickable prototype, kept as the reference for every screen |

## Working on it

```bash
npm install
npm test                     # server, site page, browser tests, MCP tools, panels, OAuth shims, naming
npm run build                # dist/: the app, the two panels, the emails
npm run dev                  # local app on PGlite with stubs for Stripe, email and the site directory
node scripts/stage-app.mjs /path/to/intel_agent_app
python3 scripts/package-plugins.py --output plugin-zips
```

## Documents

- [Scope and interface decisions](docs/SCOPE.md)
- [Questionnaire schema](docs/QUESTIONNAIRE_SCHEMA.md) and [emails and notifications](docs/NOTIFICATIONS.md)
- [Production app](docs/PRODUCTION.md): server, site page, email, billing and hosting inside the Intel web service
- [Claude and ChatGPT](docs/ASSISTANTS.md): tools, panels, plugins, listing and review cases
- [Build plan](docs/BUILD_PLAN.md), with the progress log of the build
- [Release](docs/RELEASE.md): merge order, one-time setup, checks after deploy, private tests and submissions; [Claude directory submission](docs/CLAUDE-SUBMISSION.md)
