# TrialAgents Feasibility

Site feasibility for clinical and non-interventional studies, with ChatGPT and Claude integration. A sponsor runs one project per feasibility (a pre-screen or a full feasibility), with a scope, sites, feasibility questionnaires, an optional CDA, assessment and selection. Sites answer on a separate page. Built on TrialAgents Outsource: the same product shape, with sites in place of vendors and questionnaires in place of requests.

- [Scope and interface decisions](docs/SCOPE.md)
- [Questionnaire schema](docs/QUESTIONNAIRE_SCHEMA.md) and [emails and notifications](docs/NOTIFICATIONS.md)
- [Interface prototype](prototype/README.md): a clickable sponsor app and site page, published on feasibility.trialagents.com ([release](docs/RELEASE.md))

The production server, the MCP tools and the Claude and ChatGPT plugins come after the prototype review. `app/shared/emails.js` already holds the email templates the server will use.
