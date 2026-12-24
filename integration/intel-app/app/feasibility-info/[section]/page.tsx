// Public listing, setup, support and legal pages for TrialAgents Feasibility, with the same structure as Pipeline's
// pipeline-info pages. Served at feasibility.trialagents.com/<section> (proxy.ts rewrites /about, /connectors, /support,
// /privacy and /terms here) without signing in; linked from both plugin manifests, the OAuth resource metadata and
// Settings › Support. Staged from tarous89/trialagents_feasibility (integration/intel-app/app).
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PLUGIN_PUBLISHER_ADDRESS as address, PLUGIN_PUBLISHER_NAME as publisher } from '@/app/lib/plugin-publisher';
import styles from './information.module.css';

const email = 'contact@trialagents.com';
const base = 'https://feasibility.trialagents.com/';
const chatgptListing = 'https://chatgpt.com/plugins/plugin_asdk_app_6b1c21b915248191b47561a8bb684fc0';
const pages = {
  about: {
    title: 'TrialAgents Feasibility',
    description: 'Site feasibility and selection for clinical trials and non-interventional studies: find sites, send feasibility questionnaires and CDAs, follow up with sites, assess their answers and select sites with your team in TrialAgents Feasibility.',
    body: <>
      <p><a href={chatgptListing} target="_blank" rel="noopener noreferrer">Open TrialAgents Feasibility in ChatGPT</a></p>
      <p>Find sites for a study from the TrialAgents site directory, which lists sites and investigators recorded on EU/EEA clinical-trial applications, and from your own lists, with the source of each suggestion. Contacts recorded in the directory are marked as unverified and added only once you approve them.</p>
      <p>Draft feasibility questionnaires from templates (full feasibility, early phase, pre-screen, retrospective chart review, registry or non-interventional study), with eligibility funnels built from your criteria, facility grids and budgets. Attach a confidentiality agreement (CDA) and choose what waits until it is final, then send the questionnaire to the sites you choose.</p>
      <p>Sites answer on their own page, signed in with the email address the questionnaire was sent to. They download and return the CDA, ask questions, upload files and add colleagues. You answer, follow up, extend deadlines and close or reopen questionnaires. A CDA becomes final only when someone marks it: a person on your team in the app, or your assistant when you ask, never automatically. Answers are stored with each project, ready to compare, rate against your criteria and turn into custom views, through to the selection and the notices to sites.</p>
      <p>Work as a team. Read-only members can open projects. Editors can change projects, sites, questionnaires, ratings and custom views, and email sites. Owners also manage workspace settings, the team and billing. Everyone chooses their own notifications, and the activity log shows every change. Connect your TrialAgents account to return to the same workspace in your browser or assistant.</p>
      <p>Emails your assistant drafts for sites are shown to you, and can be edited, before they are sent. Feasibility also sends automatic emails without showing them first: reminders 7 days and 1 day before each site’s deadline, CDA reminders after the days set in Settings (7 by default; 0 turns them off), a receipt to a site that submits, and your team’s notifications. The example project never emails anyone. Ratings an assistant drafts stay marked as drafts until a person changes them, and an assistant marks a CDA final only when you ask.</p>
    </>,
  },
  connectors: {
    title: 'Feasibility connector guide',
    description: 'Connect ChatGPT or Claude to your Feasibility workspace and check what your account can do.',
    body: <>
      <h2>Before you connect</h2>
      <p>Use the TrialAgents account that owns the workspace or received its invitation. Projects, scope, site lists and draft questionnaires are free. Sending email to sites and inviting team members need the Premium plan; the owner manages the plan on this website. Your assistant workspace may also require an administrator to enable connectors.</p>
      <h2>Connect ChatGPT</h2>
      <p>Open <a href={chatgptListing} target="_blank" rel="noopener noreferrer">TrialAgents Feasibility in ChatGPT</a>. Choose Connect and sign in to TrialAgents. If you are setting up a custom MCP connection, select Add custom MCP server and enter <code>https://mcp.trialagents.com/feasibility/chatgpt</code>. Choose OAuth and complete the sign-in prompt.</p>
      <h2>Connect Claude</h2>
      <p>Open Customize → Connectors and select TrialAgents Feasibility if available. For a custom connection, add a remote connector with <code>https://mcp.trialagents.com/feasibility/claude</code>. If you are asked to choose an OAuth client for manual setup, choose automatic registration. Select Connect and sign in to TrialAgents.</p>
      <h2>Try it in a conversation</h2>
      <p>Ask “Open my PACE project and show me where each site stands” to read the example project, “PACE Phase 2 trial in IPF”, that every new workspace starts with. To try a write as an editor or owner, ask “In my PACE project, add Hôpital Pasteur Nice and Charité Lung Centre to the longlist. I suggested them myself.” The example project never emails sites.</p>
      <h2>Access and troubleshooting</h2>
      <p>If a workspace is missing, check the email you signed in with and whether you accepted its invitation. Archived projects are listed under Archived. If you can read projects but cannot save edits, ask the workspace owner to check your role. A site must sign in with the email address the questionnaire was sent to; a closed, declined or resent questionnaire needs a new link. For an expired sign-in, reconnect the affected assistant using its own URL above. To stop using a connector, disconnect it in that assistant’s connection settings or in Settings › App on this website. Saved projects remain available to authorized members.</p>
    </>,
  },
  support: {
    title: 'Feasibility support',
    description: 'Get help with account connections, workspace access, projects, questionnaires, CDAs, emails or invitations.',
    body: <>
      <p>For product support, privacy requests or a security concern, email us below. Tell us whether you were using the browser, ChatGPT or Claude, the project, what you were trying to do, and the error message or reference if there was one. Keep passwords, access tokens, patient details and private site information out of your message.</p>
      <p>For setup steps or help with sign-in and permissions, see the <Link href="/connectors">connector guide</Link>.</p>
    </>,
  },
  privacy: {
    title: 'Feasibility privacy policy',
    description: 'How TrialAgents handles your account, workspace and site information when you use Feasibility in a browser, ChatGPT or Claude.',
    body: <>
      <h2>Who handles your information</h2>
      <p>{publisher}, {address}, operates TrialAgents Feasibility. Use the email below for privacy requests. If your organization manages your workspace, its owner controls membership and which sites are contacted, and can help with requests concerning the organization’s records.</p>
      <h2>What we process and why</h2>
      <p>We use account names, email addresses, sign-in information and membership roles to provide access, for workspace members and for site users. We store the projects you save so members can run site feasibility together: scope, sites and their stages, notes, checklists, qualification checks, draft and sent questionnaires, ratings, custom views and the selection. Owners can supply a colleague’s name or email when inviting or assigning them. Activity history records who changed what and when, including changes made through ChatGPT or Claude.</p>
      <p><strong>Site contacts.</strong> We store the site contacts you add (names, email addresses and job titles) so questionnaires reach them, and the colleagues a site adds itself. Contacts suggested from the TrialAgents site directory come from clinical-trial applications, are marked as unverified, and are stored only once a member approves them. We do not research people to find contact details. How TrialAgents handles professionals named in clinical-trial records is described in section 7 of the <a href="https://intel.trialagents.com/privacy-policy">TrialAgents privacy policy</a>.</p>
      <p><strong>Answers.</strong> We store what sites submit: answers, counts, questions, follow-up replies and files, with the name and email address of the person who submitted them. Questionnaires ask for aggregate counts (for example, patients meeting each criterion), never patient-level records.</p>
      <p><strong>CDAs and files.</strong> We store the CDA you attach, the signed copy a site returns or you upload, when it was downloaded and returned, and who marked it final (a person in the app, or an assistant at a member’s request, recorded as such in the activity log). We store files you attach to questionnaires, answers and follow-ups; in ChatGPT, an attached file is fetched from ChatGPT’s file storage only when you ask to add it.</p>
      <p>If you contact support, we use the information you send to respond. For paid plans, we process customer and subscription identifiers, subscription status and billing events to manage access. Stripe handles payment details during website checkout.</p>
      <h2>Who receives information</h2>
      <p>Authorized members can read information in their workspace. Each site sees only its own questionnaire (the overview, instructions, questions, documents and CDA sent to it) and its own answers, never other sites, criteria, ratings or internal notes; what waits for the CDA is withheld until the CDA is marked final. When you use ChatGPT, OpenAI receives the tool results returned to that conversation. When you use Claude, Anthropic receives them. Those results can include project records, site names and contacts, and answers you ask the assistant to read. Feasibility processes the inputs the assistant sends to its tools. The assistant provider’s terms and account settings govern its handling of your conversation.</p>
      <p><strong>Emails.</strong> Hosting and authentication providers help run the service. Resend delivers emails, which include the sender name, project and questionnaire names and the message text. Emails to sites go to the contacts you choose: questionnaires, reminders you send, resends, answers, follow-ups, deadline changes and selection notices are drafted and shown to the sender before they are sent. Without that review, Feasibility also emails each site that has not answered 7 days and 1 day before its deadline, reminds a site that has not returned its CDA after the days set in Settings › App (7 by default; 0 turns them off), and sends a receipt to a site that submits. Team notifications, the deadline-passed notice and the weekly summary go to workspace members according to their notification preferences. The example project never emails anyone. Use workspace data only for purposes that your organization authorizes. Keep identifiable patient data out of Feasibility.</p>
      <h2>How long information is kept</h2>
      <p>Saved projects are kept in the workspace until removed. Archiving a project closes its open questionnaires and keeps it read-only for restoration. Deleting a project removes its sites, questionnaires, CDAs, responses, files, ratings and views; its activity history and the record of emails already sent stay with the workspace. Workspace audit entries have no automatic expiry in the application and cannot be deleted from it. Disconnecting an assistant ends its connection and preserves saved workspace data.</p>
      <p>The workspace database, including uploaded files, is hosted by Render in Frankfurt. Render’s rolling point-in-time recovery window is up to seven days. That window applies to provider-managed recovery copies. Contact us about separately retained records or a particular deletion request.</p>
      <p>The screen an assistant last saw is kept for a day. Team invitation links expire after 7 days. A site’s questionnaire link stops working once the questionnaire is closed for it, deactivated or resent; a site that has answered can still read its answers. Link expiry ends the ability to use the link and does not itself erase its email or audit history.</p>
      <h2>Your choices and rights</h2>
      <p>You can edit or delete projects, sites and contacts, change notification preferences and CDA reminders, remove members, disconnect an assistant, or ask for access, correction, erasure, restriction, objection or a portable copy of your personal data, as applicable. Site contacts can ask the workspace that contacted them, or us. Email us to request deletion or to ask what remains in history or backups. You may also lodge a complaint with your data protection authority, including the <a href="https://www.datenschutz-berlin.de/buergerinnen-und-buerger/beschwerde/">Berlin data protection authority</a>.</p>
    </>,
  },
  terms: {
    title: 'Feasibility terms of service',
    description: 'These terms cover use of TrialAgents Feasibility in a browser and through its ChatGPT and Claude connectors.',
    body: <>
      <p>TrialAgents Feasibility is operated by {publisher}, {address}. By using Feasibility you agree to these terms. If you act for an organization, you must have authority to do so.</p>
      <p>Use Feasibility for lawful professional site feasibility and selection with material you have the right to process, including the site contacts you add, the CDAs you send and the emails you send sites. Protect your credentials and respect workspace permissions. You retain rights to your submitted material, and sites to theirs. TrialAgents retains rights to its software, templates and the TrialAgents site directory.</p>
      <p>Review site suggestions, drafts, ratings and comparisons before relying on them; directory entries describe recorded clinical-trial applications, not a site’s capability, quality, capacity or recruitment. Choosing sites, what you send them, marking CDAs final (in the app, or through your assistant when you ask; never automatically) and the selection remain your decisions, and emails cannot be recalled once sent. Projects, scope, site lists and draft questionnaires are free. Sending email to sites and inviting team members require the Premium plan. Owners manage subscriptions through the web app’s Billing page. The website checkout and any separate purchase agreement govern purchases made there.</p>
      <p>We aim to provide reliable access. Service availability and generated results vary. Your mandatory legal rights and any separate written agreement continue to apply.</p>
    </>,
  },
} as const;

type PageProps = { params: Promise<{ section: string }> };

function getPage(section: string) {
  if (!Object.hasOwn(pages, section)) notFound();
  return pages[section as keyof typeof pages];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { section } = await params;
  const { title, description } = getPage(section);
  const url = base + section;
  return {
    title, description, alternates: { canonical: url },
    openGraph: { title, description, url, siteName: 'TrialAgents Feasibility', type: 'website' },
    twitter: { card: 'summary', title, description },
  };
}

export default async function FeasibilityInformation({ params }: PageProps) {
  const { section } = await params;
  const page = getPage(section);
  return (
    <main className={styles.page}>
      <article className={styles.article} aria-labelledby="information-title">
        <header>
          <p className={styles.publisher}>TrialAgents Feasibility · {publisher}</p>
          <h1 id="information-title">{page.title}</h1>
        </header>
        <div className={styles.copy}>
          <p>{page.description}</p>
          {(section === 'privacy' || section === 'terms') && <p><small>Updated <time dateTime="2026-12-10">10 December 2026</time></small></p>}
          {page.body}
          <p><a href={'mailto:' + email}>{email}</a></p>
        </div>
        <nav className={styles.links} aria-label="Feasibility information">
          {Object.entries(pages).filter(([id]) => id !== section).map(([id, info]) => (
            <Link key={id} href={'/' + id}>{info.title}</Link>
          ))}
          {/* The app is a route handler, not a Next page: load it in full. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/">Open TrialAgents app</a>
        </nav>
      </article>
    </main>
  );
}
