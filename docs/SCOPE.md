# TrialAgents Feasibility — scope and interface decisions

Status: built for production on 10 Dec 2026 (see the progress log in BUILD_PLAN.md and docs/RELEASE.md). Revision 2 (9 Dec 2026) was the scope it was built from: TrialAgents Outsource (revision 10) and the decisions taken on 9 Dec 2026, including the answers on stages, copied CDAs, the example project and the institution register.

## What it is

A sponsor (or anyone running feasibility for a study) drafts a **feasibility questionnaire (FQ)**, sends it to **sites**, and finds out which sites are best prepared to run a clinical or non-interventional study: how many patients they see against each eligibility criterion, which facilities, equipment and qualifications they have, which variables they capture, what budget they expect and how fast they can start. Products, tabs and workflows follow Outsource; the differences are listed below.

| Outsource | Feasibility |
| --- | --- |
| Project = one vendor selection | Project = one feasibility exercise for one study: a pre-screen or a full feasibility. They are **separate projects**, not stages: a full feasibility often comes months after a pre-screen and cannot be planned with it |
| Scope: deliverables, vendor qualifications, assessment criteria | Scope: the study (design, population, numbered eligibility criteria, counting period, facilities and equipment, site qualifications, variables) plus the same internal assumptions, assessment criteria and notes |
| Vendor | Site: institution, department, principal investigator, contacts |
| Request (RFP, RFI) | Questionnaire (FQ), with an optional CDA |
| Pricing question | Budget question with line items the user defines |
| Award to one vendor | Selection of several sites, with backups |
| Onboarding checklist | Material stored on each site: files, notes, log and a checklist. The checklist is the team's own steps for the site (budget, contract, ethics, initiation visit): added, ticked and removed in the site panel, never shown to the site |
| CRO directory | Site and investigator rankings from TrialAgents Intel, through the assistants only |

## Hosting and plans

- Repository `tarous89/trialagents_feasibility`; app at `feasibility.trialagents.com`; Postgres schema `feasibility`; staged into `intel_agent_app` as Outsource is; MCP at `mcp.trialagents.com/feasibility/claude` and `/feasibility/chatgpt`; Claude and ChatGPT plugins from the start.
- Two plans. There is no third tier.

| Plan | Price | Includes |
| --- | --- | --- |
| Free | €0 | Projects, scope, site lists, draft questionnaires, preview as a site, the assistants |
| Premium | €249 / month | Everything in Free, plus sending questionnaires and CDAs, reminders, site questions and follow-ups, responses, assessment, selection notices, custom views, team members and the team audit log |

**Proposed:** the paid plan is called Premium and includes the team (editors, read-only members, project owners, audit log), since there is no third tier.

## Structure

**Sidebar:** Projects · Overview · Scope · Sites · Questionnaires · Assessment · Settings. The icon left of *TrialAgents · Feasibility* in the header hides and shows it; the choice is remembered in the browser. As in Outsource, responses have no page of their own: they are managed from Sites.

| Object | Rules |
| --- | --- |
| Project | One feasibility exercise. Anyone with edit rights can create and send. *Copy sites from another project* brings sites and contacts from an earlier project (typically a pre-screen) into a new one, with each site's final CDA. When the user sends a questionnaire with a CDA, *Start the CDA as final for sites with a final CDA from …* is ticked by default; those sites get the whole questionnaire at once, and the user can undo it per site. Responses, ratings and notes are not copied. |
| Scope (one per project) | **Shown to sites** (unless held for the CDA, below): study summary; design (interventional or non-interventional; prospective, retrospective or both; phase where relevant); indication and population; target number of patients and planned number of sites; countries; dated milestones; **eligibility criteria**, numbered and marked Inclusion or Exclusion; the **counting period** (per year, per month, or a look-back window with start and end dates for retrospective work); **facilities and equipment**, each Required or Preferred; **site qualifications**, each Required or Preferred; **variables** to capture (non-interventional work), each with an optional definition; owner and contact. **Internal only:** assumptions, **assessment criteria** and notes. |
| Site | Institution, department, city, country, principal investigator, contacts (coordinator, research office), sources (where a suggestion came from), rank and **stage** (below). Qualification checks against the scope's facilities and qualifications (Meets, Partly meets, Does not meet, Unknown). A site panel with progress, CDA, checks, contacts, comments, a communication log, **files and a checklist** for material kept after selection (site qualification visit report, budget, contract drafts and so on). |
| Questionnaire | Overview (built from the scope and contact), optional instructions, an optional **CDA**, then sections of typed questions ([schema](QUESTIONNAIRE_SCHEMA.md)). A project can hold several questionnaires for different sites, but **each site receives one questionnaire per project**. Each questionnaire has a **deadline** (below). **A sent questionnaire is not edited**; later questions go through follow-ups. |
| Response | One site's answers and files, submitted once. **Comments are always allowed**, on any answer and on any row of an eligibility, grid or budget question, because the sponsor's criteria and assumptions are often not quite right for a site. Site questions before submitting; follow-ups after. |

### Stages

One **Stage** column on Sites, replacing Outsource's segment, so the list shows where each site is:

| Group | Stages | Set by |
| --- | --- | --- |
| Before sending | Longlist, Shortlist | The team |
| Follows the questionnaire | FQ sent, CDA pending (a CDA is attached and not final), FQ received, Declined, No response (closed without an answer, or deactivated) | The records, automatically. The team cannot pick these |
| Decision | Pre-selected, Selected, Backup, On hold, Not selected | The team, at any time. A decision overrides the automatic stage; choosing the automatic stage again clears it |

Selected, Backup and Not selected offer an optional email to the site. Overview shows *Sites by stage*; Sites and Assessment filter by stage; the Projection view counts Selected and Pre-selected sites, then Backup.
| Assessment | Ratings per assessment criterion (Strong, Viable, Weak, Needs clarification) with comments, and an overall verdict, as in Outsource; no weighting. Assistants can draft ratings; drafts carry their name. The **Assessment table** has one row per site: the name with *View response* and *Edit assessment* text links, then the stage (editable) with a comment icon beside it; the comment, written in a side panel, shows below the stage. Then the columns. Only the Assessment group shows by default: each criterion and the verdict is an editable rating, the existing comment and who wrote it, and a comment icon that opens the full assessment (comments are written there, not in the table). *Columns* shows any other column: one group per questionnaire section with every question, and a Follow-ups group with each follow-up question. Question headers are cut to three lines; the full text is in the tooltip. Any answer that is a quantity is tagged automatically: Highest, Highest 25%, Highest 50%, Median, Lowest 50%, Lowest 25% or Lowest, in green at the better end where the question says which end is better. The **projection** is not on the table: it is a built-in custom view. |
| Selection | Several sites are Selected, Pre-selected or kept as Backup, by changing their stage on the Assessment table or the site panel; the comment below the stage records why and goes to the site log. Selected, Backup and Not selected offer opt-in notices to the site. Feasibility stops here; material after selection is stored on each site. |

## The CDA

A CDA is a document attached to a questionnaire. It is optional and can be added to any questionnaire in any project. Uploading and downloading only *help*: **the user always has the final say** that a CDA is fully signed.

### Statuses (one per site)

| Status | Set by |
| --- | --- |
| Sent | Automatically, when the questionnaire goes to the site |
| Downloaded | Automatically, when a site contact downloads the CDA |
| Returned | Automatically, when the site uploads a signed copy, or when the user uploads one they received another way |
| **Final** | **Only when someone marks it, never automatically**: a person on the sponsor's team in the app, or an assistant when the user asks, at any time, with or without a document. Undo returns it to the status the records show |

Assistants can read the status and remind sites, but cannot mark a CDA Final. Every change is in the log, with who and when.

### What waits for the CDA

The questionnaire editor has a **CDA** tab with the CDA file(s) and one setting, *What the site sees before the CDA is final*. The site always sees the invitation, the questionnaire title, the instructions and the CDA itself. The rest is shown as three rows, each with a switch **Wait for CDA**:

| Part | What it covers |
| --- | --- |
| Study overview | The scope shown to sites: summary, design, criteria, facilities, variables, milestones |
| Documents | The questionnaire's attachments. Each document also has its own lock, so a lay summary can be open while the protocol waits |
| Questions | The sections and questions. The site can read nothing in them, and cannot answer or submit |

Four presets set the switches in one click: **In parallel** (nothing waits), **Documents wait**, **Questions wait**, **Everything waits**. On the site page, anything waiting shows as a locked card, *Available once the CDA is final*, under a CDA panel with *Download CDA* and *Upload signed CDA*.

When the user marks a CDA Final and something was waiting, an email telling the site that the questionnaire is now fully open is offered, ticked by default. The deadline does not move by itself when a CDA is slow: if the questions waited and fewer than 14 days are left, the same panel offers to extend that site's deadline (ticked when fewer than 7 days are left).

## Deadline

Each questionnaire has one **deadline**, a date chosen when it is created (default: three weeks, Settings › App) and confirmed when it is first sent.

- **Reminders.** Every site that has not submitted, declined or been deactivated gets an automatic reminder **1 week and 1 day before** its deadline. A site whose CDA is not final is also asked to return it. The team can still remind a site by hand at any time.
- **When it passes.** The questionnaire shows *Past deadline*, and the project owner is notified (in app on Overview, and by email unless switched off) to **close it or extend the deadline**. Until then, sites can still submit; those answers are marked **Late**.
- **Extend.** For the whole questionnaire, or for one site (*Extend deadline* on the site). The sites without an answer are offered an email with the new deadline, ticked by default. Reminders move with the new date. A site with a later deadline of its own keeps it, unless the new date is later.
- **Close.** Sites without an answer can no longer open or submit it, and their drafts are not shared. The sites are offered a closing email, ticked by default. Their stage becomes *No response*. Submitted answers stay.
- **Reopen.** A closed questionnaire can be reopened with a new deadline, the same as extending.
- **Resend.** Resending to a site that declined or was deactivated keeps the questionnaire's deadline, or gives that site two weeks when less than one is left.

Every extension, close and reopen is recorded in the activity, the site's log and Settings › Logs.

**Settings › Logs** is the team audit history: search, and filter by project, member, source (the app, Claude or ChatGPT), action and date range; 10 entries a page.

## Questionnaire content

The schema adds three question types to Outsource's (short and long text, number, scale, date, single and multiple choice, yes/no, file); `pricing` is replaced by `budget`. Details are in [QUESTIONNAIRE_SCHEMA.md](QUESTIONNAIRE_SCHEMA.md).

| Type | What the site fills in |
| --- | --- |
| `eligibility` | A number of patients for each eligibility criterion in the scope, for the counting period, with a comment on any row. The user chooses **per criterion** (each criterion counted on its own) or **funnel** (each row counts patients meeting that criterion and every one above it), and may add rows such as *Patients seen with the condition* and *Patients meeting all criteria* |
| `grid` | Rows against columns the user defines, each column a choice, yes/no, number, percentage or text, with a comment on any row. Rows can come from the scope's facilities and equipment or its variables. Used for equipment, variable capture, staffing, competing studies and anything else |
| `budget` | Line items the user defines, each with a basis (one-off, per patient, per visit, per procedure, per month or other), such as start-up fee, fixed costs, per-patient cost and optional or additional procedures. The site enters amounts and, if allowed, adds lines of its own |

Feasibility designs vary a lot, so nothing is fixed: the user (or an assistant) builds every section and question, and the counting period, columns and budget lines are theirs to set. Sites can always comment where the design does not fit them.

**Patient data:** sites enter aggregate counts only. The site page says so above every eligibility and grid question, and the app never asks for patient-level records.

## Assessment

The Assessment table (Table / Custom views toggle, filters, *Columns*) keeps Outsource's criteria and overall verdict, one row per site, and can show every question of the questionnaire as a column, hidden until the user picks it. Questions marked with a `metric` feed the rank tags and the projection:

- eligible patients for the counting period (the eligibility question's final row);
- realistic enrolment per month (`enrolment_rate`);
- expected screen failure (`screen_failure`);
- weeks to activation (`startup_weeks`);
- required facilities and qualifications met (from grids built on the scope, and from qualification checks);
- budget: one-off total and per-patient total.

**Projection** is a built-in custom view, not part of the table: eligible patients and enrolment a month summed from the answers of Selected and Pre-selected sites, then with Backup sites, then all responding sites, against the target, with the months to the target when every site gave a rate. It is calculated, never written by an assistant; anything that needs an assumption, such as consent or screen failure, is in the *Enrolment scenarios* view. There is no weighting.

On the Sites list and the questionnaire page, a site that has submitted shows **Response received**, underlined: it opens the response.

## Finding sites

In the app, sites are added by hand. Assistants can suggest sites from three sources and add the ones the user approves, each with its sources:

1. TrialAgents Intel site and investigator rankings (EU/EEA trials in CTIS) for interventional work in the EU/EEA, through `read_feasibility` `directory`;
2. web search, for other regions and for non-interventional work;
3. the user's own lists. The assistant reads a pasted list or an uploaded CSV or Excel file; **the app itself parses no files**.

Assistants do not search the web or elsewhere for people's contact details. Contacts recorded on CTIS trial applications come with the Intel rankings, marked as unverified, and are added only once the user approves.

## Templates

Templates are for assistants only: the app shows no template picker, and a new project starts blank. The assistants' catalogue starts with: full feasibility for interventional Phase 2/3; early phase; pre-screen (short, usually in parallel with the CDA); retrospective chart review (non-interventional); prospective registry or non-interventional study. Every new workspace also gets one fictional example project, as in Outsource: a full feasibility with a CDA, responses and assessment. It never emails anyone.

## Emails

The same sender, layout and outbox as Outsource, from `feasibility@trialagents.com`. Every template, when it is sent and to whom is in [NOTIFICATIONS.md](NOTIFICATIONS.md). New against Outsource: the CDA reminder, the optional *CDA final* email, the colleague invitation, the *Backup site* notice and the team's *Signed CDA returned* notification.

## Assistants (Claude and ChatGPT)

As in Outsource: `open_feasibility` and `read_feasibility` read, `edit_feasibility_project` makes every change that emails nobody, and `send_feasibility_email` emails sites, each send approved by the user. `read_feasibility` adds `directory` (Intel rankings) and `templates`. Assistants mark a CDA final or record a selection only when the user asks for it. The tools, panels and plugins are scoped in [ASSISTANTS.md](ASSISTANTS.md); the production server in [PRODUCTION.md](PRODUCTION.md).

## Design rules

Outsource's design rules apply unchanged (bold only for item names, one name-and-date label, small-capital green labels, one colour and icon per event kind, visible actions, no sidebar counters, a tinted frame for internal-only scope). New event kinds: CDA (brown) and colleague added (grey).

## Open for discussion

1. Should the project owner be able to switch off the 1 day reminder, or set other reminder days? (Fixed at 7 and 1 days for now.)

## Later

- A workspace-wide register of institutions, so master CDAs and site history carry across projects without copying sites.
