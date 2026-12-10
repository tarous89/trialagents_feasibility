-- TrialAgents Feasibility. Applied by the worker, and lazily by the web routes, under
-- pg_advisory_xact_lock(hashtext('feasibility.schema.v1')); every statement is idempotent and changes are additive only.
-- Copied from TrialAgents Outsource's schema: sites replace vendors, questionnaires replace requests, the selection
-- replaces the award. Nothing here touches Intel's drizzle schema.
CREATE SCHEMA IF NOT EXISTS feasibility;

-- One workspace per owner. plan is what Stripe last confirmed; access also needs paid_until in the
-- future and not suspended (see paidPlan in store.mjs). Free is the absence of a paid plan.
-- org_name is the sender name in emails.
CREATE TABLE IF NOT EXISTS feasibility.workspace (
 id uuid PRIMARY KEY, owner_id text UNIQUE NOT NULL, title text NOT NULL, org_name text NOT NULL DEFAULT '',
 settings jsonb NOT NULL DEFAULT '{"currency":"EUR","dateFormat":"short","weeks":3,"cdaRemindDays":7}',
 plan text CHECK(plan IN ('premium')), stripe_mode text, customer text, subscription text, checkout text,
 paid_until timestamptz, suspended boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(stripe_mode,customer), UNIQUE(stripe_mode,subscription)
);
CREATE TABLE IF NOT EXISTS feasibility.member (
 workspace_id uuid REFERENCES feasibility.workspace ON DELETE CASCADE,
 user_id text NOT NULL, email text NOT NULL, display_name text NOT NULL,
 role text NOT NULL CHECK(role IN ('owner','editor','reader')), preferences jsonb NOT NULL DEFAULT '{}',
 PRIMARY KEY(workspace_id,user_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS feasibility_single_owner ON feasibility.member(workspace_id) WHERE role='owner';
CREATE INDEX IF NOT EXISTS feasibility_user_memberships ON feasibility.member(user_id,workspace_id);

-- A project is one feasibility exercise for one study (a pre-screen or a full feasibility).
-- body = {description, scope, notes[]}; the scope follows the prototype (docs/PRODUCTION.md › Database).
CREATE TABLE IF NOT EXISTS feasibility.project (
 workspace_id uuid REFERENCES feasibility.workspace ON DELETE CASCADE, id uuid NOT NULL,
 name text NOT NULL, status text NOT NULL, owner_id text, owner_name text NOT NULL DEFAULT '',
 body jsonb NOT NULL, revision integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(),
 -- The example project seeded into each new workspace (app/server/example.mjs). It never emails anyone.
 example boolean NOT NULL DEFAULT false,
 -- An archived project is read-only and listed apart; archiving closed its open questionnaires.
 archived_at timestamptz, archived_by text NOT NULL DEFAULT '',
 PRIMARY KEY(workspace_id,id)
);
-- A site in a project. stage is the team's choice (Longlist, Shortlist, a decision stage) or null for the automatic
-- stage, which is never stored (app/shared/stages.js). checklist and files are the team's own, never shown to the site.
-- notice holds the selection notices sent, by stage: {"Selected": {at, by}}.
CREATE TABLE IF NOT EXISTS feasibility.site (
 workspace_id uuid NOT NULL, project_id uuid NOT NULL, id uuid NOT NULL,
 body jsonb NOT NULL, stage text, stage_note jsonb, checklist jsonb NOT NULL DEFAULT '[]', files jsonb NOT NULL DEFAULT '[]',
 comments jsonb NOT NULL DEFAULT '[]', log jsonb NOT NULL DEFAULT '[]', qualified jsonb, notice jsonb NOT NULL DEFAULT '{}',
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,project_id,id),
 FOREIGN KEY(workspace_id,project_id) REFERENCES feasibility.project ON DELETE CASCADE
);
-- A questionnaire is a draft until it is first sent; after that its body, CDA settings and questions do not change.
-- body = {title, instructions, sections[], attachments[{id, name, size, cda}]}; cda = {files[], hold{overview, documents,
-- questions}} or null. deadline is a calendar date: it passes when that day ends in UTC.
CREATE TABLE IF NOT EXISTS feasibility.questionnaire (
 workspace_id uuid NOT NULL, project_id uuid NOT NULL, id uuid NOT NULL,
 body jsonb NOT NULL, cda jsonb, deadline date, closed jsonb, extensions jsonb NOT NULL DEFAULT '[]',
 revision integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz,
 PRIMARY KEY(workspace_id,project_id,id),
 FOREIGN KEY(workspace_id,project_id) REFERENCES feasibility.project ON DELETE CASCADE
);
-- One row per site in a project: each site receives at most one questionnaire per project.
-- token is the sha256 digest of the token in the emailed link (/r/<token>); opening it also needs a TrialAgents
-- sign-in with one of the contacts' or colleagues' emails. The link's token is derived from a server secret and nonce
-- (store.mjs linkToken), so reminders scheduled later can carry the link while the database holds only the digest.
-- A resend draws a new nonce, so earlier links stop working.
-- deadline is this site's own later deadline, else null. cda = {downloaded, returned{at, by, side, file}, final{at, by,
-- note}, reminded, carried{project, at}}.
CREATE TABLE IF NOT EXISTS feasibility.recipient (
 workspace_id uuid NOT NULL, project_id uuid NOT NULL, site_id uuid NOT NULL, questionnaire_id uuid NOT NULL,
 contacts jsonb NOT NULL, token text NOT NULL UNIQUE, nonce text NOT NULL, sent_by text NOT NULL, sent_by_name text NOT NULL,
 sent_at timestamptz NOT NULL, deadline date, extended_at timestamptz, opened_at timestamptz, reminded_at timestamptz, resent_at timestamptz,
 declined_at timestamptz, decline_reason text, deactivated_at timestamptz, closed_at timestamptz,
 cda jsonb NOT NULL DEFAULT '{}', colleagues jsonb NOT NULL DEFAULT '[]',
 PRIMARY KEY(workspace_id,project_id,site_id),
 FOREIGN KEY(workspace_id,project_id,site_id) REFERENCES feasibility.site ON DELETE CASCADE,
 FOREIGN KEY(workspace_id,project_id,questionnaire_id) REFERENCES feasibility.questionnaire
);
-- answers follow docs/QUESTIONNAIRE_SCHEMA.md (eligibility rows, grid rows, budget lines and added lines, with row
-- comments); comments are per question. late: submitted after the site's deadline.
CREATE TABLE IF NOT EXISTS feasibility.response (
 workspace_id uuid NOT NULL, project_id uuid NOT NULL, site_id uuid NOT NULL, questionnaire_id uuid NOT NULL,
 answers jsonb NOT NULL DEFAULT '{}', comments jsonb NOT NULL DEFAULT '{}', files jsonb NOT NULL DEFAULT '{}',
 started_at timestamptz NOT NULL DEFAULT now(), updated_by text, submitted_at timestamptz, submitted_by text, submitted_by_name text,
 late boolean NOT NULL DEFAULT false,
 PRIMARY KEY(workspace_id,project_id,site_id),
 FOREIGN KEY(workspace_id,project_id,site_id) REFERENCES feasibility.recipient ON DELETE CASCADE
);
-- Site questions (asked before submitting) and follow-ups (sent by the sponsor after).
CREATE TABLE IF NOT EXISTS feasibility.message (
 id uuid PRIMARY KEY, workspace_id uuid NOT NULL, project_id uuid NOT NULL, site_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('question','followup')), body text NOT NULL, files jsonb NOT NULL DEFAULT '[]',
 by_user text NOT NULL, by_name text NOT NULL, by_email text NOT NULL, at timestamptz NOT NULL DEFAULT now(),
 answer text, answer_files jsonb NOT NULL DEFAULT '[]', answer_user text, answer_name text, answer_at timestamptz,
 FOREIGN KEY(workspace_id,project_id,site_id) REFERENCES feasibility.recipient ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS feasibility_message_site ON feasibility.message(workspace_id,project_id,site_id,at);
-- Ratings per assessment criterion; criterion 'overall' is the verdict. draft_by: the assistant that drafted it, until a
-- person saves it again.
CREATE TABLE IF NOT EXISTS feasibility.rating (
 workspace_id uuid NOT NULL, project_id uuid NOT NULL, site_id uuid NOT NULL, criterion text NOT NULL,
 rating text NOT NULL, comment text NOT NULL DEFAULT '', by_user text NOT NULL, by_name text NOT NULL, at timestamptz NOT NULL DEFAULT now(),
 draft_by text,
 PRIMARY KEY(workspace_id,project_id,site_id,criterion),
 FOREIGN KEY(workspace_id,project_id,site_id) REFERENCES feasibility.response ON DELETE CASCADE
);
-- One selection per project: the selected sites are the sites' stages; there is no single winner.
CREATE TABLE IF NOT EXISTS feasibility.selection (
 workspace_id uuid NOT NULL, project_id uuid NOT NULL,
 rationale text NOT NULL DEFAULT '', approver text NOT NULL DEFAULT '', by_user text NOT NULL, by_name text NOT NULL,
 decided_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,project_id),
 FOREIGN KEY(workspace_id,project_id) REFERENCES feasibility.project ON DELETE CASCADE
);
-- Files from either side, referenced by ID from questionnaires, CDAs, answers, messages and sites.
CREATE TABLE IF NOT EXISTS feasibility.file (
 workspace_id uuid NOT NULL, id uuid NOT NULL, project_id uuid NOT NULL, site_id uuid,
 side text NOT NULL CHECK(side IN ('sponsor','site')), name text NOT NULL, size integer NOT NULL, content text NOT NULL,
 uploaded_by text NOT NULL, uploaded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,id),
 FOREIGN KEY(workspace_id,project_id) REFERENCES feasibility.project ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS feasibility.invitation (
 id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES feasibility.workspace ON DELETE CASCADE, email text NOT NULL,
 role text NOT NULL CHECK(role IN ('editor','reader')), digest text NOT NULL UNIQUE, expires timestamptz NOT NULL,
 UNIQUE(workspace_id,email)
);
CREATE TABLE IF NOT EXISTS feasibility.accepted_invitation (
 digest text PRIMARY KEY, workspace_id uuid REFERENCES feasibility.workspace ON DELETE CASCADE,
 user_id text NOT NULL, expires timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS feasibility.audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES feasibility.workspace ON DELETE CASCADE,
 project_id uuid, actor text NOT NULL, actor_name text NOT NULL, source text NOT NULL, action text NOT NULL, target text,
 details jsonb NOT NULL, happened_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS feasibility_audit_page ON feasibility.audit(workspace_id,id DESC);
CREATE TABLE IF NOT EXISTS feasibility.receipt (
 workspace_id uuid NOT NULL, actor text NOT NULL, key uuid NOT NULL,
 digest text NOT NULL, result jsonb NOT NULL, PRIMARY KEY(workspace_id,actor,key)
);
CREATE TABLE IF NOT EXISTS feasibility.stripe_event (mode text NOT NULL, id text NOT NULL, PRIMARY KEY(mode,id));
-- Outbox. Rows are written in the transaction that causes them and rendered at delivery from
-- template + context (app/shared/emails.js). Team rows name the member (user_id) so preferences
-- and access are checked at send time; site rows name the recipient row they belong to so
-- scheduled reminders are dropped once the site has submitted, declined or been deactivated, or the
-- questionnaire is closed. token is the digest of the link's token: a row whose link is no longer current is dropped.
-- Scheduled rows carry context.automatic = true and a due_at.
CREATE TABLE IF NOT EXISTS feasibility.mail (
 id uuid PRIMARY KEY, workspace_id uuid NOT NULL REFERENCES feasibility.workspace ON DELETE CASCADE,
 template text NOT NULL, recipient text NOT NULL, context jsonb NOT NULL, dedupe text UNIQUE NOT NULL,
 category text, user_id text, project_id uuid, site_id uuid, token text, invitation_id uuid REFERENCES feasibility.invitation ON DELETE CASCADE,
 due_at timestamptz NOT NULL DEFAULT now(), attempts integer NOT NULL DEFAULT 0, sent_at timestamptz
);
CREATE INDEX IF NOT EXISTS feasibility_due_mail ON feasibility.mail(due_at) WHERE sent_at IS NULL;
-- Custom views of a project (Assessment › Custom views), as in TrialAgents Pipeline: app/shared/views.js.
CREATE TABLE IF NOT EXISTS feasibility.view (
 workspace_id uuid NOT NULL, project_id uuid NOT NULL, id uuid NOT NULL,
 title text NOT NULL, summary text NOT NULL DEFAULT '', kind text NOT NULL DEFAULT 'Table',
 renderer text NOT NULL CHECK(renderer IN ('live','static','interactive')), query jsonb, presentation text NOT NULL DEFAULT '',
 state jsonb NOT NULL DEFAULT '{}', hash text NOT NULL, version integer NOT NULL DEFAULT 1,
 author_id text NOT NULL, author_name text NOT NULL, source text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,id),
 FOREIGN KEY(workspace_id,project_id) REFERENCES feasibility.project ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS feasibility.screen (user_id text NOT NULL, instance text NOT NULL, workspace_id uuid NOT NULL REFERENCES feasibility.workspace ON DELETE CASCADE, state jsonb NOT NULL, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,instance));
-- Site directory searches (app/server/directory.mjs): the Intel search can take minutes, so it runs as a job, keyed by
-- the hash of its criteria, and is kept for an hour.
CREATE TABLE IF NOT EXISTS feasibility.directory_job (
 key text PRIMARY KEY, criteria jsonb NOT NULL, status text NOT NULL CHECK(status IN ('running','done','failed')),
 result jsonb, error text, started_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz
);
-- Live updates: every audited change (web app, assistants, sites, email, billing) notifies the web app when its
-- transaction commits (app/server/live.mjs). Payload: <workspace id>:<audit id>.
CREATE OR REPLACE FUNCTION feasibility.notify_activity() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN PERFORM pg_notify('feasibility_activity', NEW.workspace_id::text || ':' || NEW.id::text); RETURN NULL; END $$;
DROP TRIGGER IF EXISTS feasibility_audit_notify ON feasibility.audit;
CREATE TRIGGER feasibility_audit_notify AFTER INSERT ON feasibility.audit FOR EACH ROW EXECUTE FUNCTION feasibility.notify_activity();
