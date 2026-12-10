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
const pages = {
  about: {
    title: 'TrialAgents Feasibility',
    description: 'Vendor and CRO selection for biotech research and development in ChatGPT, Claude or the TrialAgents app.',
    body: <>
      <p>Find CROs and other vendors for a study or service from the TrialAgents CRO directory and other sources, with the source of each suggestion, and check them against your qualifications. Draft RFPs, RFIs and vendor qualification questionnaires with sections, questions and files, and send them to the vendors you choose.</p>
      <p>Vendors answer in their own portal, signed in with the email address the request was sent to, where they can ask questions and upload files. You answer and follow up; Feasibility sends reminders and receipts and notifies your team when a vendor responds, asks or declines. Responses, prices and files are stored with each project, ready to compare, rate against your criteria and turn into scorecards and custom views, through to the award.</p>
      <p>Work as a team. Read-only members can open projects. Editors can change projects, vendors, requests, ratings and custom views, and send vendor emails. Owners also manage workspace settings, the team and billing. Everyone chooses their own notifications, and the activity log shows every change. Connect your TrialAgents account to return to the same workspace in your browser or assistant.</p>
      <p>Emails your assistant drafts for vendors are shown to you, and can be edited, before they are sent. While automatic reminders are on, Feasibility also emails vendors that have not responded shortly before a request closes. Your assistant may ask you to confirm an action according to your account and workspace settings.</p>
    </>,
  },
  connectors: {
    title: 'Feasibility connector guide',
    description: 'Connect ChatGPT or Claude to your Feasibility workspace and check what your account can do.',
    body: <>
      <h2>Before you connect</h2>
      <p>Use the TrialAgents account that owns the workspace or received its invitation. Projects, scope, vendor lists and draft requests are free. Sending email to vendors needs a paid plan, and inviting team members the Team plan; the owner manages plans on this website. Your assistant workspace may also require an administrator to enable connectors.</p>
      <h2>Connect ChatGPT</h2>
      <p>Open Plugins and select TrialAgents Feasibility if it is available to your workspace. Choose Connect and sign in to TrialAgents. If you are setting up a custom MCP connection, select Add custom MCP server and enter <code>https://mcp.trialagents.com/feasibility/chatgpt</code>. Choose OAuth and complete the sign-in prompt.</p>
      <h2>Connect Claude</h2>
      <p>Open Customize → Connectors and select TrialAgents Feasibility if available. For a custom connection, add a remote connector with <code>https://mcp.trialagents.com/feasibility/claude</code>. If you are asked to choose an OAuth client for manual setup, choose automatic registration. Select Connect and sign in to TrialAgents.</p>
      <h2>Try it in a conversation</h2>
      <p>Ask “Open my Phase 2 CRO for EX-204 in NSCLC project and show me where each vendor stands” to read the example project every new workspace starts with. To try a write as an editor or owner, ask “Add Novotech to the longlist in the EX-204 project.” The example project never emails vendors.</p>
      <h2>Access and troubleshooting</h2>
      <p>If a workspace is missing, check the email you signed in with and whether you accepted its invitation. Archived projects are listed under Archived. If you can read projects but cannot save edits, ask the workspace owner to check your role. A vendor must sign in with the email address the request was sent to; a closed, declined or expired request needs to be resent. For an expired sign-in, reconnect the affected assistant using its own URL above. To stop using a connector, disconnect it in that assistant’s connection settings or in Settings › App on this website. Saved projects remain available to authorized members.</p>
    </>,
  },
  support: {
    title: 'Feasibility support',
    description: 'Get help with account connections, workspace access, projects, vendor requests, emails or invitations.',
    body: <>
      <p>For product support, privacy requests or a security concern, email us below. Tell us whether you were using the browser, ChatGPT or Claude, the project, what you were trying to do, and the error message or reference if there was one. Keep passwords, access tokens, patient details and private vendor information out of your message.</p>
      <p>For setup steps or help with sign-in and permissions, see the <Link href="/connectors">connector guide</Link>.</p>
    </>,
  },
  privacy: {
    title: 'Feasibility privacy policy',
    description: 'How TrialAgents handles your account, workspace and vendor information when you use Feasibility in a browser, ChatGPT or Claude.',
    body: <>
      <h2>Who handles your information</h2>
      <p>{publisher}, {address}, operates TrialAgents Feasibility. Use the email below for privacy requests. If your organization manages your workspace, its owner controls membership and which vendors are contacted, and can help with requests concerning the organization’s records.</p>
      <h2>What we process and why</h2>
      <p>We use account names, email addresses, sign-in information and membership roles to provide access, for workspace members and for vendor users. We store the projects you save so members can run vendor selection together: scope, vendor organizations, notes, qualification checks, draft and sent requests, ratings, custom views and the award. Owners can supply a colleague’s name or email when inviting or assigning them. Activity history records who changed what and when, including changes made through ChatGPT or Claude.</p>
      <p>We store the vendor contacts you add (names, email addresses and job titles) so requests reach them; we do not research people to find contact details. We store what vendors submit: answers, prices, questions, follow-up replies and files, with the name and email address of the person who submitted them. We store files you attach to requests, answers and follow-ups; in ChatGPT, an attached file is fetched from ChatGPT’s file storage only when you ask to add it.</p>
      <p>If you contact support, we use the information you send to respond. For paid plans, we process customer and subscription identifiers, subscription status and billing events to manage access. Stripe handles payment details during website checkout.</p>
      <h2>Who receives information</h2>
      <p>Authorized members can read information in their workspace. Each vendor sees only its own request (the overview, instructions, questions and files sent to it) and its own response, never other vendors, criteria, ratings or internal notes. When you use ChatGPT, OpenAI receives the tool results returned to that conversation. When you use Claude, Anthropic receives them. Feasibility processes the inputs the assistant sends to its tools. The assistant provider’s terms and account settings govern its handling of your conversation.</p>
      <p>Hosting and authentication providers help run the service. Resend delivers emails, which include the sender name, project and request names and the message text. Emails to vendors go to the contacts you choose: requests, reminders you send, answers, follow-ups and notices are drafted and shown to the sender before they are sent. While automatic reminders are on (by default 2 days before a request closes), Feasibility emails vendors that have not submitted without that review; the workspace owner changes the lead time or turns them off in Settings › App. A vendor who submits receives a receipt. The example project never emails anyone. Team notifications go to workspace members according to their notification preferences. Use workspace data only for purposes that your organization authorizes. Keep identifiable patient data out of Feasibility.</p>
      <h2>How long information is kept</h2>
      <p>Saved projects are kept in the workspace until removed. Archiving a project closes its open requests and keeps it read-only for restoration. Deleting a project removes its vendors, requests, responses, files, ratings and views; its activity history and the record of emails already sent stay with the workspace. Workspace audit entries have no automatic expiry in the application and cannot be deleted from it. Disconnecting an assistant ends its connection and preserves saved workspace data.</p>
      <p>The workspace database, including uploaded files, is hosted by Render in Frankfurt. Render’s rolling point-in-time recovery window is up to seven days. That window applies to provider-managed recovery copies. Contact us about separately retained records or a particular deletion request.</p>
      <p>The screen an assistant last saw is kept for a day. Team invitation links expire after 7 days. A vendor’s request link stops working once the request is closed, declined, expired or resent. Link expiry ends the ability to use the link and does not itself erase its email or audit history.</p>
      <h2>Your choices and rights</h2>
      <p>You can edit or delete projects, vendors and contacts, change notification preferences and automatic reminders, remove members, disconnect an assistant, or ask for access, correction, erasure, restriction, objection or a portable copy of your personal data, as applicable. Vendor contacts can ask the workspace that contacted them, or us. Email us to request deletion or to ask what remains in history or backups. You may also lodge a complaint with your data protection authority, including the <a href="https://www.datenschutz-berlin.de/buergerinnen-und-buerger/beschwerde/">Berlin data protection authority</a>.</p>
    </>,
  },
  terms: {
    title: 'Feasibility terms of service',
    description: 'These terms cover use of TrialAgents Feasibility in a browser and through its ChatGPT and Claude connectors.',
    body: <>
      <p>TrialAgents Feasibility is operated by {publisher}, {address}. By using Feasibility you agree to these terms. If you act for an organization, you must have authority to do so.</p>
      <p>Use Feasibility for lawful professional vendor selection with material you have the right to process, including the vendor contacts you add and the emails you send them. Protect your credentials and respect workspace permissions. You retain rights to your submitted material, and vendors to theirs. TrialAgents retains rights to its software, templates and the TrialAgents CRO directory.</p>
      <p>Review vendor suggestions, drafts, ratings and comparisons before relying on them; directory entries describe recorded clinical-trial applications, not a vendor’s capability, quality or capacity. Choosing vendors, what you send them and the award remain your decisions, and emails cannot be recalled once sent. Projects, scope, vendor lists and draft requests are free. Sending email to vendors requires a paid plan, and team members the Team plan. Owners manage subscriptions through the web app’s Billing page. The website checkout and any separate purchase agreement govern purchases made there.</p>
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
          {(section === 'privacy' || section === 'terms') && <p><small>Updated <time dateTime="2026-12-07">7 December 2026</time></small></p>}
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
