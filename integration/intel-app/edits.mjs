// Edits to Intel's own files, applied by scripts/stage-app.mjs: each an exact search-and-replace on one file.
// {file, why, find, replace}: `find` must occur exactly once unless `replace` is already there (the edit was made).
// {file, why, create: true, replace}: a new file outside the copied folders, written when missing.
// The checklist with the reasons is INTEL-EDITS.md.
// Texts with backslashes (regular expressions) are String.raw, so they reach Intel's files exactly as written here;
// none of those contains a backtick or a ${…}. Texts with backticks or ${…} (SQL in admin-apps.ts) are escaped.
// Each replacement names Feasibility, so an edit already made is recognised and skipped.

// Step 6: hosting, worker, Admin, sign-up email, billing, sign-in page, memory check and CI paths.
const STEP_6 = [
  // proxy.ts
  {file: 'proxy.ts', why: 'feasibility.trialagents.com: the sponsor app at /, a site questionnaire at /r/<token> and the five public pages; replaces the prototype rewrite (D3)',
    find: `  // TrialAgents Feasibility: only "/" is the app (its screens are hash routes); other paths are the shared site's.
  if(hostname==="feasibility.trialagents.com" && pathname==="/"){
    const url=request.nextUrl.clone();url.pathname="/feasibility-app";return NextResponse.rewrite(url);
  }`,
    replace: String.raw`  // TrialAgents Feasibility: "/" is the sponsor app (its screens are hash routes) and /r/<token> a site's questionnaire;
  // other paths are the shared site's (that is how /auth works there).
  if(hostname==="feasibility.trialagents.com" && (pathname==="/"||/^\/r\/[\w-]{20,64}\/?$/.test(pathname))){
    const url=request.nextUrl.clone();url.pathname="/feasibility-app";return NextResponse.rewrite(url);
  }
  // Its public pages have short addresses, as Outsource's: /about, /connectors, /support, /privacy and /terms.
  const feasibilityInfo=hostname==="feasibility.trialagents.com"&&/^\/(about|connectors|support|privacy|terms)\/?$/.exec(pathname);
  if(feasibilityInfo){
    const url=request.nextUrl.clone();url.pathname="/feasibility-info/"+feasibilityInfo[1];return NextResponse.rewrite(url);
  }`},

  // Worker thread
  {file: 'scripts/service-workers.mjs', why: 'the Feasibility schema and email loop as one more thread of the shared service process, behind the flag, started once the CTIS catalog is published so its start does not add to the CTIS catalog peak (scripts/workspace-runtime-memory.mjs measures that peak against 512 MiB)',
    find: `function start(file){
  const worker=new Worker(new URL('./'+file,import.meta.url))
  worker.on('error',e=>console.error('service_worker_failed',file,e?.message))
  worker.on('exit',()=>setTimeout(()=>start(file),15000).unref?.())
}
for(const file of loops)start(file)
if(loops.length)setInterval(()=>{},1<<30)`,
    replace: `// Feasibility's loop waits for the CTIS catalog: the catalog load is the start peak of this process (about 140 MiB
// for a few seconds), and starting one more thread beside it pushed the service past its 512 MiB start budget. It
// starts when the CTIS thread logs ctis_catalog_release, at once when CTIS is off, and after 2 minutes otherwise.
const deferred=[process.env.FEASIBILITY_ENABLED!=='false'&&'feasibility-worker.mjs'].filter(Boolean)
let released=false
function release(){if(released)return;released=true;for(const file of deferred)start(file)}

function start(file){
  const watch=file==='ctis-worker.mjs'&&!released
  const worker=new Worker(new URL('./'+file,import.meta.url),watch?{stdout:true}:undefined)
  if(watch){let tail='';worker.stdout.on('data',b=>{process.stdout.write(b);tail=(tail+b).slice(-200);if(tail.includes('ctis_catalog_release'))release()})}
  worker.on('error',e=>console.error('service_worker_failed',file,e?.message))
  worker.on('exit',()=>setTimeout(()=>start(file),15000).unref?.())
}
for(const file of loops)start(file)
if(!loops.includes('ctis-worker.mjs'))release()
else setTimeout(release,120000).unref?.()
if(loops.length||deferred.length)setInterval(()=>{},1<<30)`},
  {file: 'scripts/service-workers.mjs', why: 'names Feasibility among the loops',
    find: '// Background loops of the shared 512 MiB service (Pipeline, Outsource and CTIS schema + email), run as',
    replace: '// Background loops of the shared 512 MiB service (Pipeline, Outsource, CTIS and Feasibility schema + email), run as'},
  {file: 'scripts/start-render.mjs', why: 'start the service workers when only Feasibility is on',
    find: `// Pipeline, Outsource and CTIS share this service: their schema and email loops run as threads of one process
// (scripts/service-workers.mjs), which restarts independently of the web app.
if(process.env.PIPELINE_ENABLED==='true'||process.env.OUTSOURCE_ENABLED!=='false'||process.env.CTIS_ENABLED!=='false'){`,
    replace: `// Pipeline, Outsource, CTIS and Feasibility share this service: their schema and email loops run as threads of one process
// (scripts/service-workers.mjs), which restarts independently of the web app.
if(process.env.PIPELINE_ENABLED==='true'||process.env.OUTSOURCE_ENABLED!=='false'||process.env.CTIS_ENABLED!=='false'||process.env.FEASIBILITY_ENABLED!=='false'){`},
  {file: 'scripts/workspace-runtime-memory.mjs', why: 'the memory check measures the service loops with the Feasibility thread running, as in production',
    find: `const serviceEnv={...process.env,DATABASE_URL:database,PIPELINE_ENABLED:'true',OUTSOURCE_ENABLED:'true',CTIS_ENABLED:'true',RESEND_API_KEY:''};`,
    replace: `const serviceEnv={...process.env,DATABASE_URL:database,PIPELINE_ENABLED:'true',OUTSOURCE_ENABLED:'true',CTIS_ENABLED:'true',FEASIBILITY_ENABLED:'true',RESEND_API_KEY:''};`},
  {file: 'scripts/workspace-runtime-memory.mjs', why: 'names Feasibility among the measured loops',
    find: '// Actual production Next build, imported worker runtime and the service loops (Pipeline, Outsource, CTIS); no provider sessions.',
    replace: '// Actual production Next build, imported worker runtime and the service loops (Pipeline, Outsource, CTIS, Feasibility); no provider sessions.'},
  {file: 'scripts/workspace-runtime-memory.mjs', why: 'names Feasibility among the loops sharing the service',
    find: '// The Pipeline, Outsource and CTIS loops share the service (scripts/service-workers.mjs, one process of threads). They',
    replace: '// The Pipeline, Outsource, CTIS and Feasibility loops share the service (scripts/service-workers.mjs, one process of threads). They'},
  {file: '.github/workflows/workspace-redesign.yml', why: 'a change to the Feasibility worker runs the memory and service gates, as the Outsource worker does',
    find: `      - 'scripts/outsource-worker.mjs'
`,
    replace: `      - 'scripts/outsource-worker.mjs'
      - 'scripts/feasibility-worker.mjs'
`},

  // Admin: accounts and projects (read-only, one query per app, a missing schema hides only Feasibility)
  {file: 'app/lib/admin-apps.ts', why: 'names Feasibility among the apps with their own schema',
    find: `// Intel, CTIS, Pipeline and Outsource share public.users; CTIS, Pipeline and Outsource keep their own schemas,`,
    replace: `// Intel, CTIS, Pipeline, Outsource and Feasibility share public.users; CTIS, Pipeline, Outsource and Feasibility keep their own schemas,`},
  {file: 'app/lib/admin-apps.ts', why: 'Feasibility is an Admin app (after Outsource, before the archived Site)',
    find: `export const ADMIN_APPS = ["intel", "ctis", "pipeline", "outsource", "site"] as const;`,
    replace: `export const ADMIN_APPS = ["intel", "ctis", "pipeline", "outsource", "feasibility", "site"] as const;`},
  {file: 'app/lib/admin-apps.ts', why: 'Feasibility projects are listed by the Admin MCP',
    find: `export const PROJECT_APPS = ["intel", "ctis", "pipeline", "outsource"] as const;`,
    replace: `export const PROJECT_APPS = ["intel", "ctis", "pipeline", "outsource", "feasibility"] as const;`},
  {file: 'app/lib/admin-apps.ts', why: 'Feasibility projects are archived, not deleted (feasibility.project.archived_at)',
    find: `// Only CTIS and Outsource projects can be archived. Intel and Pipeline delete instead, so their archived count is null.
const ARCHIVABLE: readonly AdminApp[] = ["ctis", "outsource"];`,
    replace: `// Only CTIS, Outsource and Feasibility projects can be archived. Intel and Pipeline delete instead, so their archived count is null.
const ARCHIVABLE: readonly AdminApp[] = ["ctis", "outsource", "feasibility"];`},
  {file: 'app/lib/admin-apps.ts', why: 'reads Feasibility accounts beside the other apps',
    find: `  const [intel, site, ctis, pipeline, outsource] = await Promise.all([`,
    replace: `  const [intel, site, ctis, pipeline, outsource, feasibility] = await Promise.all([`},
  {file: 'app/lib/admin-apps.ts', why: 'Feasibility use per account: as Outsource, with the example project excluded and its automatic set-up not counted',
    find: `      FROM (SELECT DISTINCT user_id FROM outsource.member WHERE user_id = ANY(\${list}::text[])) x\`),
  ]);`,
    replace: `      FROM (SELECT DISTINCT user_id FROM outsource.member WHERE user_id = ANY(\${list}::text[])) x\`),
    // Feasibility, like Outsource, makes a workspace with an example project the first time a signed-in person opens it.
    // It is used when the person was invited, has a project of their own, or changed something. Projects are site
    // feasibility studies; the example is excluded. Site contacts answer through their link and are not members.
    read("feasibility", unavailable, () => sql\`SELECT x.user_id,
        (SELECT count(*) FILTER (WHERE p.archived_at IS NULL)::int FROM feasibility.member m JOIN feasibility.project p ON p.workspace_id=m.workspace_id
          WHERE m.user_id=x.user_id AND NOT p.example) AS active,
        (SELECT count(*) FILTER (WHERE p.archived_at IS NOT NULL)::int FROM feasibility.member m JOIN feasibility.project p ON p.workspace_id=m.workspace_id
          WHERE m.user_id=x.user_id AND NOT p.example) AS archived,
        EXISTS (SELECT 1 FROM feasibility.member m WHERE m.user_id=x.user_id AND (m.role<>'owner'
          OR EXISTS (SELECT 1 FROM feasibility.project p WHERE p.workspace_id=m.workspace_id AND NOT p.example)
          OR EXISTS (SELECT 1 FROM feasibility.audit a WHERE a.workspace_id=m.workspace_id AND a.actor=x.user_id AND a.action <> ALL(\${automatic}::text[])))) AS used,
        \${sql.unsafe(iso("(SELECT max(a.happened_at) FROM feasibility.member m JOIN feasibility.audit a ON a.workspace_id=m.workspace_id WHERE m.user_id=x.user_id AND a.actor=x.user_id AND "+NOT_AUTOMATIC+")"))} AS activity
      FROM (SELECT DISTINCT user_id FROM feasibility.member WHERE user_id = ANY(\${list}::text[])) x\`),
  ]);`},
  {file: 'app/lib/admin-apps.ts', why: 'an account that only opened Feasibility is listed in opened, not apps',
    find: `  apply("outsource", outsource, row => row.used === true, () => true);
`,
    replace: `  apply("outsource", outsource, row => row.used === true, () => true);
  apply("feasibility", feasibility, row => row.used === true, () => true);
`},
  {file: 'app/lib/admin-apps.ts', why: 'one account\'s active Feasibility projects in the Users detail',
    find: `/** One account's active CTIS, Pipeline and Outsource projects, in the shape of the Users detail project list. */
export async function accountAppProjects(id: string, sql: Sql = getSql()) {
  const unavailable: AdminApp[] = [];
  const [ctis, pipeline, outsource] = await Promise.all([`,
    replace: `/** One account's active CTIS, Pipeline, Outsource and Feasibility projects, in the shape of the Users detail project list. */
export async function accountAppProjects(id: string, sql: Sql = getSql()) {
  const unavailable: AdminApp[] = [];
  const [ctis, pipeline, outsource, feasibility] = await Promise.all([`},
  {file: 'app/lib/admin-apps.ts', why: 'the Feasibility project rows of the Users detail (the brief is the study\'s indication)',
    find: `      WHERE m.user_id=\${id} AND NOT p.example AND p.archived_at IS NULL ORDER BY p.created_at DESC LIMIT 50\`),
  ]);
  return { projects: [...ctis, ...pipeline, ...outsource], unavailable };`,
    replace: `      WHERE m.user_id=\${id} AND NOT p.example AND p.archived_at IS NULL ORDER BY p.created_at DESC LIMIT 50\`),
    read("feasibility", unavailable, () => sql\`SELECT p.id::text AS id, p.name AS title, 'feasibility' AS product, 'feasibility' AS app,
        \${sql.unsafe(iso("p.created_at"))} AS created_at,
        \${sql.unsafe(iso("GREATEST(p.created_at,(SELECT max(a.happened_at) FROM feasibility.audit a WHERE a.workspace_id=p.workspace_id AND a.project_id=p.id))"))} AS last_activity,
        p.status, NULL AS tier, left(coalesce(p.body#>>'{scope,indication}',''),300) AS brief, false AS premium
      FROM feasibility.member m JOIN feasibility.project p ON p.workspace_id=m.workspace_id
      WHERE m.user_id=\${id} AND NOT p.example AND p.archived_at IS NULL ORDER BY p.created_at DESC LIMIT 50\`),
  ]);
  return { projects: [...ctis, ...pipeline, ...outsource, ...feasibility], unavailable };`},
  {file: 'app/lib/admin-apps.ts', why: 'Feasibility totals in the Admin MCP project list (examples excluded, archived counted)',
    find: `      count(*) FILTER (WHERE archived_at IS NOT NULL)::int AS archived FROM outsource.project WHERE NOT example\`),
  ]);`,
    replace: `      count(*) FILTER (WHERE archived_at IS NOT NULL)::int AS archived FROM outsource.project WHERE NOT example\`),
    read("feasibility", unavailable, () => sql\`SELECT 'feasibility' AS app, count(*) FILTER (WHERE archived_at IS NULL)::int AS active,
      count(*) FILTER (WHERE archived_at IS NOT NULL)::int AS archived FROM feasibility.project WHERE NOT example\`),
  ]);`},
  {file: 'app/lib/admin-apps.ts', why: 'Feasibility rows in the Admin MCP project list, with the project owner or else the workspace owner',
    find: `      JOIN outsource.workspace w ON w.id=p.workspace_id LEFT JOIN public.users u ON u.id=coalesce(nullif(p.owner_id,''),w.owner_id)
      ORDER BY p.created DESC, p.id LIMIT \${limit}\`),
  };`,
    replace: `      JOIN outsource.workspace w ON w.id=p.workspace_id LEFT JOIN public.users u ON u.id=coalesce(nullif(p.owner_id,''),w.owner_id)
      ORDER BY p.created DESC, p.id LIMIT \${limit}\`),
    feasibility: () => read("feasibility", unavailable, () => sql\`SELECT 'feasibility' AS app, p.id::text AS identifier, \${created} AS created, \${sql.unsafe(iso("created"))} AS created_at,
        p.name AS title, u.email, 'Account' AS storage, p.status AS state, NULL::jsonb AS counts
      FROM (SELECT *, created_at AS created FROM feasibility.project WHERE NOT example AND archived_at IS NULL) p
      JOIN feasibility.workspace w ON w.id=p.workspace_id LEFT JOIN public.users u ON u.id=coalesce(nullif(p.owner_id,''),w.owner_id)
      ORDER BY p.created DESC, p.id LIMIT \${limit}\`),
  };`},
  {file: 'app/api/internal/admin/mcp/route.ts', why: 'the Admin MCP lists Feasibility projects too (?projectsApp=feasibility); the query is in admin-apps.ts',
    find: `  // Projects of Intel, CTIS, Pipeline (one per Program) and Outsource, newest first, 25 per page; ?projectsApp= narrows to one app.`,
    replace: `  // Projects of Intel, CTIS, Pipeline (one per Program), Outsource and Feasibility, newest first, 25 per page; ?projectsApp= narrows to one app.`},
  {file: 'ADMIN_USERS_CONTEXT.md', why: 'Admin documentation: Feasibility accounts',
    find: 'Users are the shared accounts of Intel, CTIS, Pipeline and Outsource (and archived Site).',
    replace: 'Users are the shared accounts of Intel, CTIS, Pipeline, Outsource and Feasibility (and archived Site).'},
  {file: 'ADMIN_USERS_CONTEXT.md', why: 'Admin documentation: Feasibility use counts as Outsource\'s',
    find: '- **pipeline** / **outsource**: invited to a workspace',
    replace: '- **pipeline** / **outsource** / **feasibility**: invited to a workspace'},
  {file: 'ADMIN_USERS_CONTEXT.md', why: 'Admin documentation: the recorded sign-up app',
    find: '`users.signup_app` (intel, site, ctis, pipeline, outsource)',
    replace: '`users.signup_app` (intel, site, ctis, pipeline, outsource, feasibility)'},
  {file: 'docs/MCP_OPERATIONS.md', why: 'Admin MCP documentation: the project list filter',
    find: '`?projectsApp=intel|ctis|pipeline|outsource` narrows to one app',
    replace: '`?projectsApp=intel|ctis|pipeline|outsource|feasibility` narrows to one app'},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'the Admin test creates the real Feasibility schema, so Feasibility is read rather than reported unavailable',
    find: `    for (const schema of ['app/lib/ctis/app/server/schema.sql', 'app/lib/pipeline/schema.sql', 'app/lib/outsource/server/schema.sql']) await sql.unsafe(await readFile(schema, 'utf8'));`,
    replace: `    for (const schema of ['app/lib/ctis/app/server/schema.sql', 'app/lib/pipeline/schema.sql', 'app/lib/outsource/server/schema.sql', 'app/lib/feasibility/server/schema.sql']) await sql.unsafe(await readFile(schema, 'utf8'));`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'Feasibility fixtures: Alice has an active, an archived and the example project; Dave only opened Feasibility',
    find: `    const usage = await apps.accountApps([alice, bob, carol, dave]);`,
    replace: `    // Feasibility: Alice's workspace with an active, an archived and the example project; Dave only opened it.
    const fw = randomUUID(), dfw = randomUUID();
    await sql\`INSERT INTO feasibility.workspace(id,owner_id,title) VALUES (\${fw},\${alice},'Alice feasibility'),(\${dfw},\${dave},'Dave')\`;
    await sql\`INSERT INTO feasibility.member(workspace_id,user_id,email,display_name,role) VALUES (\${fw},\${alice},'alice@example.invalid','Alice','owner'),(\${dfw},\${dave},'dave@example.invalid','Dave','owner')\`;
    await sql\`INSERT INTO feasibility.project(workspace_id,id,name,status,owner_id,body,example,archived_at) VALUES
      (\${fw},\${randomUUID()},'Sites live','active',\${alice},'{"scope":{"indication":"Asthma"}}',false,NULL),(\${fw},\${randomUUID()},'Sites archived','active',\${alice},'{}',false,now()),
      (\${fw},\${randomUUID()},'Sites example','active',\${alice},'{}',true,NULL),(\${dfw},\${randomUUID()},'Example','active',\${dave},'{}',true,NULL)\`;
    await sql\`INSERT INTO feasibility.audit(workspace_id,actor,actor_name,source,action,target,details) VALUES
      (\${dfw},\${dave},'Dave','web','workspace.created',\${dfw},'{}'),(\${dfw},\${dave},'Dave','system','project.example',\${dfw},'{}')\`;

    const usage = await apps.accountApps([alice, bob, carol, dave]);`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'Alice uses Feasibility; its counts exclude the example',
    find: `    assert.deepEqual(a.apps, ['intel', 'ctis', 'pipeline', 'outsource']);`,
    replace: `    assert.deepEqual(a.apps, ['intel', 'ctis', 'pipeline', 'outsource', 'feasibility']);
    assert.deepEqual(a.projectCounts.feasibility, { active: 1, archived: 1 }, 'The Feasibility example is not counted');`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'Dave only opened Feasibility',
    find: `    assert.deepEqual(d.opened, ['ctis', 'pipeline', 'outsource']);`,
    replace: `    assert.deepEqual(d.opened, ['ctis', 'pipeline', 'outsource', 'feasibility']);`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'Dave still only opened Feasibility after using Pipeline',
    find: `    assert.deepEqual(changed.opened, ['ctis', 'outsource']);`,
    replace: `    assert.deepEqual(changed.opened, ['ctis', 'outsource', 'feasibility']);`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'the Users detail lists Alice\'s active Feasibility project with its indication',
    find: `    assert.deepEqual(details.projects.map(p => p.title).sort(), ['CTIS live', 'Program one', 'Program two', 'Vendor live']);
    assert.ok(details.projects.every(p => ['ctis', 'pipeline', 'outsource'].includes(p.app)));`,
    replace: `    assert.deepEqual(details.projects.map(p => p.title).sort(), ['CTIS live', 'Program one', 'Program two', 'Sites live', 'Vendor live']);
    assert.ok(details.projects.every(p => ['ctis', 'pipeline', 'outsource', 'feasibility'].includes(p.app)));
    assert.equal(details.projects.find(p => p.app === 'feasibility').brief, 'Asthma');`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'the Admin MCP totals and rows include Feasibility',
    find: `    assert.deepEqual(all.list.totals, { intel: { active: 1, archived: null }, ctis: { active: 1, archived: 1 }, pipeline: { active: 2, archived: null }, outsource: { active: 1, archived: 1 } });
    assert.equal(all.list.total, 5);
    assert.deepEqual(all.rows.map(r => r.title).sort(), ['CTIS live', 'Live intel', 'Program one', 'Program two', 'Vendor live']);`,
    replace: `    assert.deepEqual(all.list.totals, { intel: { active: 1, archived: null }, ctis: { active: 1, archived: 1 }, pipeline: { active: 2, archived: null }, outsource: { active: 1, archived: 1 }, feasibility: { active: 1, archived: 1 } });
    assert.equal(all.list.total, 6);
    assert.deepEqual(all.rows.map(r => r.title).sort(), ['CTIS live', 'Live intel', 'Program one', 'Program two', 'Sites live', 'Vendor live']);
    assert.deepEqual((await apps.adminProjects({ app: 'feasibility' })).rows.map(r => [r.title, r.email]), [['Sites live', 'alice@example.invalid']]);`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'without the Pipeline schema the other apps, Feasibility included, still list',
    find: `    assert.equal(without.rows.length, 3);
    const usageWithout = (await apps.accountApps([alice])).get(alice);
    assert.deepEqual(usageWithout.apps, ['intel', 'ctis', 'outsource']);`,
    replace: `    assert.equal(without.rows.length, 4);
    const usageWithout = (await apps.accountApps([alice])).get(alice);
    assert.deepEqual(usageWithout.apps, ['intel', 'ctis', 'outsource', 'feasibility']);`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'names Feasibility among the real schemas the test creates',
    find: `// sign-up admin email (app/lib/email.ts). Isolated local PostgreSQL with the real CTIS, Pipeline and Outsource schemas.`,
    replace: `// sign-up admin email (app/lib/email.ts). Isolated local PostgreSQL with the real CTIS, Pipeline, Outsource and Feasibility schemas.`},
  {file: 'tests/admin-people-discounts.test.mjs', why: 'that test database has no Feasibility schema either, so Feasibility is reported unavailable beside the others',
    find: `assert.deepEqual(owner.app_unavailable.sort(),['ctis','outsource','pipeline'])`,
    replace: `assert.deepEqual(owner.app_unavailable.sort(),['ctis','feasibility','outsource','pipeline'])`},
  {file: 'tests/admin-people-discounts.test.mjs', why: 'the same in the Users detail',
    find: `assert.deepEqual(details.appUnavailable.sort(),['ctis','outsource','pipeline'])`,
    replace: `assert.deepEqual(details.appUnavailable.sort(),['ctis','feasibility','outsource','pipeline'])`},
  {file: 'tests/admin-people-discounts.test.mjs', why: 'names Feasibility in the comment',
    find: `// Apps per account: Intel and Site are read here; CTIS, Pipeline and Outsource schemas are absent in this database,`,
    replace: `// Apps per account: Intel and Site are read here; CTIS, Pipeline, Outsource and Feasibility schemas are absent in this database,`},

  // Sign-up: the app named in the admin email and recorded on the account
  {file: 'app/lib/email.ts', why: 'names Feasibility among the apps sharing sign-up',
    find: `// Intel, CTIS, Pipeline and Outsource share one sign-up.`,
    replace: `// Intel, CTIS, Pipeline, Outsource and Feasibility share one sign-up.`},
  {file: 'app/lib/email.ts', why: 'Feasibility is a sign-up app (users.signup_app = feasibility); Site Agent\'s /feasibilities path is a page of site.trialagents.com and is unaffected',
    find: `export type SignupApp = "intel" | "site" | "ctis" | "pipeline" | "outsource";`,
    replace: `export type SignupApp = "intel" | "site" | "ctis" | "pipeline" | "outsource" | "feasibility";`},
  {file: 'app/lib/email.ts', why: 'a sign-up on feasibility.trialagents.com/auth is a Feasibility sign-up',
    find: `  "outsource.trialagents.com": "outsource",
};`,
    replace: `  "outsource.trialagents.com": "outsource",
  "feasibility.trialagents.com": "feasibility",
};`},
  {file: 'app/lib/email.ts', why: 'a sign-up while connecting Claude or ChatGPT to Feasibility is a Feasibility sign-up via that assistant',
    find: String.raw`  [/\/outsource\/chatgpt\/?$/, "outsource", "chatgpt"],
];`,
    replace: String.raw`  [/\/outsource\/chatgpt\/?$/, "outsource", "chatgpt"],
  [/\/feasibility\/claude\/?$/, "feasibility", "claude"],
  [/\/feasibility\/chatgpt\/?$/, "feasibility", "chatgpt"],
];`},
  {file: 'app/lib/email.ts', why: 'the product name in the admin email',
    find: `  outsource: "TrialAgents Outsource",
};`,
    replace: `  outsource: "TrialAgents Outsource",
  feasibility: "TrialAgents Feasibility",
};`},
  {file: 'tests/admin-app-visibility.test.mjs', why: 'the sign-up email names Feasibility from its host and from its two connector resources, and Site Agent keeps its own name',
    find: `  assert.equal(accountProduct('https://outsource.trialagents.com/auth?return=/r/abc'), 'TrialAgents Outsource');`,
    replace: `  assert.equal(accountProduct('https://outsource.trialagents.com/auth?return=/r/abc'), 'TrialAgents Outsource');
  assert.equal(accountProduct('https://feasibility.trialagents.com/auth?mode=signup&feasibility=1&return=%2Fr%2Fabc'), 'TrialAgents Feasibility');
  assert.equal(accountProduct(connector('https://mcp.trialagents.com/feasibility/claude')), 'TrialAgents Feasibility (via Claude)');
  assert.equal(accountProduct(connector('https://mcp.trialagents.com/feasibility/chatgpt')), 'TrialAgents Feasibility (via ChatGPT)');
  assert.equal(accountProduct('https://site.trialagents.com/feasibilities'), 'Site Agent');`},

  // Billing
  {file: 'app/api/stripe/webhook/route.ts', why: 'Feasibility Premium checkouts and subscriptions (metadata feasibility_workspace) go to Feasibility, behind the flag',
    find: `    if(process.env.OUTSOURCE_ENABLED!=="false" && event.data?.object?.metadata?.outsource_workspace){
      const {outsourceWebhook}=await import("@/app/lib/outsource/adapter");
      if(await outsourceWebhook(event))return NextResponse.json({received:true});
    }
`,
    replace: `    if(process.env.OUTSOURCE_ENABLED!=="false" && event.data?.object?.metadata?.outsource_workspace){
      const {outsourceWebhook}=await import("@/app/lib/outsource/adapter");
      if(await outsourceWebhook(event))return NextResponse.json({received:true});
    }
    if(process.env.FEASIBILITY_ENABLED!=="false" && event.data?.object?.metadata?.feasibility_workspace){
      const {feasibilityWebhook}=await import("@/app/lib/feasibility/adapter");
      if(await feasibilityWebhook(event))return NextResponse.json({received:true});
    }
`},

  // Sign-in page on feasibility.trialagents.com (/auth?mode=login|signup&feasibility=1&return=<path>, app/web/client.js signIn)
  {file: 'app/auth/page.tsx', why: 'the Feasibility host: a sponsor, or a site contact opening a questionnaire',
    find: `  const [outsourceLogin,setOutsourceLogin]=useState<null|'sponsor'|'vendor'>(null);`,
    replace: `  const [outsourceLogin,setOutsourceLogin]=useState<null|'sponsor'|'vendor'>(null);
  const [feasibilityLogin,setFeasibilityLogin]=useState<null|'sponsor'|'site'>(null);`},
  {file: 'app/auth/page.tsx', why: 'a return to /r/<token> is a site contact; anything else on the host is a sponsor',
    find: String.raw`      if(window.location.hostname==="outsource.trialagents.com")setOutsourceLogin(/^\/r\//.test(params.get("return")??"")?'vendor':'sponsor');`,
    replace: String.raw`      if(window.location.hostname==="outsource.trialagents.com")setOutsourceLogin(/^\/r\//.test(params.get("return")??"")?'vendor':'sponsor');
      if(window.location.hostname==="feasibility.trialagents.com")setFeasibilityLogin(/^\/r\//.test(params.get("return")??"")?'site':'sponsor');`},
  {file: 'app/auth/page.tsx', why: 'after signing in, back to the site questionnaire (/r/<token>) or to the app with its own parameters, never elsewhere',
    find: `    const destination = oauthReturnPath(new URLSearchParams(window.location.search).get("return_to")) ?? outsourceReturn ?? `,
    replace: String.raw`    // TrialAgents Feasibility, the same way: a site's questionnaire (/r/<token>) or the app with its own parameters.
    const feasibilityBack = new URLSearchParams(window.location.search).get("return") ?? "/";
    const feasibilityReturn = window.location.hostname==="feasibility.trialagents.com" ? (/^\/(?:r\/[\w-]{20,64})?(?:\?[\w=&%.-]*)?$/.test(feasibilityBack) ? feasibilityBack : "/") : null;
    const destination = oauthReturnPath(new URLSearchParams(window.location.search).get("return_to")) ?? outsourceReturn ?? feasibilityReturn ?? `},
  {file: 'app/auth/page.tsx', why: '"Back to home" stays on the Feasibility host',
    find: `pipelineLogin||ctisLogin||outsourceLogin?"/":`,
    replace: `pipelineLogin||ctisLogin||outsourceLogin||feasibilityLogin?"/":`},
  {file: 'app/auth/page.tsx', why: 'subtitles: sponsors sign in to Feasibility; site contacts sign up with the address the questionnaire was sent to',
    find: `{outsourceLogin==='vendor' ? (`,
    replace: `{feasibilityLogin==='site' ? (mode==="signup"?"Create a TrialAgents account with the email address the questionnaire was sent to.":"Sign in with the email address the questionnaire was sent to.") : feasibilityLogin ? (mode==="signup"?"Create your TrialAgents account to start with TrialAgents Feasibility.":"Sign in to TrialAgents Feasibility.") : outsourceLogin==='vendor' ? (`},
]

// Step 9: the assistants' OAuth (resources, validation, lock, consent wording, connection checks, account routes).
const STEP_9 = [
  {file: 'app/lib/oauth-config.ts', why: 'the two Feasibility OAuth resources, the same polarity as outsourceResource: () is Claude, (true) is ChatGPT',
    find: `export function outsourceResource(chatgpt=false){
 return oauthResource().replace(/\\/mcp$/, '')+(chatgpt?'/outsource/chatgpt':'/outsource/claude');
}`,
    replace: `export function outsourceResource(chatgpt=false){
 return oauthResource().replace(/\\/mcp$/, '')+(chatgpt?'/outsource/chatgpt':'/outsource/claude');
}

/** TrialAgents Feasibility: served by this web service at /feasibility/claude and /feasibility/chatgpt, forwarded from the MCP hostname. */
export function feasibilityResource(chatgpt=false){
 return oauthResource().replace(/\\/mcp$/, '')+(chatgpt?'/feasibility/chatgpt':'/feasibility/claude');
}`},
  {file: 'app/lib/oauth-validation.ts', why: 'imports the Feasibility resources',
    find: `import { OAUTH_OFFLINE_SCOPE, OAUTH_SCOPE, pipelineResource, ctisResource, outsourceResource, oauthClaudeResource, oauthResource, oauthResearchResource } from "./oauth-config";`,
    replace: `import { OAUTH_OFFLINE_SCOPE, OAUTH_SCOPE, pipelineResource, ctisResource, outsourceResource, feasibilityResource, oauthClaudeResource, oauthResource, oauthResearchResource } from "./oauth-config";`},
  {file: 'app/lib/oauth-validation.ts', why: 'authorization requests for the Feasibility resources are accepted only while Feasibility is on',
    find: `      ...(process.env.OUTSOURCE_ENABLED!=='false'?[outsourceResource(),outsourceResource(true)]:[]),
`,
    replace: `      ...(process.env.OUTSOURCE_ENABLED!=='false'?[outsourceResource(),outsourceResource(true)]:[]),
      ...(process.env.FEASIBILITY_ENABLED!=='false'?[feasibilityResource(),feasibilityResource(true)]:[]),
`},
  {file: 'app/lib/oauth-account-lock.ts', why: 'imports the Feasibility resources',
    find: `import {pipelineResource,ctisResource,outsourceResource,oauthClaudeResource,oauthResearchResource} from './oauth-config';`,
    replace: `import {pipelineResource,ctisResource,outsourceResource,feasibilityResource,oauthClaudeResource,oauthResearchResource} from './oauth-config';`},
  {file: 'app/lib/oauth-account-lock.ts', why: 'Feasibility token issuance is serialized with disconnection, as the other products\', while Feasibility is on',
    find: `||resource===outsourceResource()||resource===outsourceResource(true))await tx.execute(`,
    replace: `||resource===outsourceResource()||resource===outsourceResource(true)||(process.env.FEASIBILITY_ENABLED!=='false'&&(resource===feasibilityResource()||resource===feasibilityResource(true))))await tx.execute(`},
  {file: 'app/oauth/authorize/route.ts', why: 'imports the Feasibility resources from their own module (tests replace oauth-config)',
    find: `import { outsourceResource } from "@/app/lib/outsource-resource";
`,
    replace: `import { outsourceResource } from "@/app/lib/outsource-resource";
import { feasibilityResource } from "@/app/lib/feasibility-resource";
`},
  {file: 'app/oauth/authorize/route.ts', why: 'the consent page checks the Claude connection for /feasibility/claude and the ChatGPT connection for /feasibility/chatgpt, for that resource only',
    find: `  const isOutsource=[outsourceResource(),outsourceResource(true)].includes(parameters.resource);
  const connected=(parameters.resource===oauthClaudeResource()||parameters.resource===pipelineResource(true)||parameters.resource===ctisResource()||parameters.resource===outsourceResource())
    ? await hasClaudeConnection(user.id,true,parameters.clientId,isPipeline||isCtis||isOutsource?parameters.resource:undefined)
    : await hasChatGPTConnection(user.id,true,parameters.clientId,isPipeline||isCtis||isOutsource?parameters.resource:undefined);
  return consentPage(requestId, client.clientName, callbackHost, user.email,connected,isPipeline,isCtis,isOutsource);`,
    replace: `  const isOutsource=[outsourceResource(),outsourceResource(true)].includes(parameters.resource);
  const isFeasibility=[feasibilityResource(),feasibilityResource(true)].includes(parameters.resource);
  const connected=(parameters.resource===oauthClaudeResource()||parameters.resource===pipelineResource(true)||parameters.resource===ctisResource()||parameters.resource===outsourceResource()||parameters.resource===feasibilityResource())
    ? await hasClaudeConnection(user.id,true,parameters.clientId,isPipeline||isCtis||isOutsource||isFeasibility?parameters.resource:undefined)
    : await hasChatGPTConnection(user.id,true,parameters.clientId,isPipeline||isCtis||isOutsource||isFeasibility?parameters.resource:undefined);
  return consentPage(requestId, client.clientName, callbackHost, user.email,connected,isPipeline,isCtis,isOutsource,isFeasibility);`},
  {file: 'app/oauth/authorize/route.ts', why: 'the Feasibility wording is swapped in after the template is filled, as CTIS\'s and Outsource\'s',
    find: `function consentPage(requestId: string, clientName: string, callbackHost: string, email: string,connected=false,isPipeline=false,isCtis=false,isOutsource=false) {`,
    replace: `function consentPage(requestId: string, clientName: string, callbackHost: string, email: string,connected=false,isPipeline=false,isCtis=false,isOutsource=false,isFeasibility=false) {`},
  {file: 'app/oauth/authorize/route.ts', why: 'the Feasibility wording replaces the research wording',
    find: `page(isCtis?ctisWording(content):isOutsource?outsourceWording(content):content,status,callbackOrigin)`,
    replace: `page(isCtis?ctisWording(content):isOutsource?outsourceWording(content):isFeasibility?feasibilityWording(content):content,status,callbackOrigin)`},
  {file: 'app/oauth/authorize/route.ts', why: 'the Feasibility consent wording; it discloses the emails Feasibility sends on its own, without showing them first (docs/PRODUCTION.md, "Automatic email is disclosed")',
    find: `function outsourceWording(content:string){return OUTSOURCE_WORDING.reduce((text,[from,to])=>text.replace(from,to),content)}
`,
    replace: `function outsourceWording(content:string){return OUTSOURCE_WORDING.reduce((text,[from,to])=>text.replace(from,to),content)}
// TrialAgents Feasibility (site feasibility), swapped in the same way. Its reminders and notifications are sent without
// being shown first, so the consent page says so.
const FEASIBILITY_WORDING:[string,string][]=[
  ['Save your search results, projects and custom views for later use in TrialAgents.','Run site feasibility for clinical and non-interventional studies in your TrialAgents Feasibility projects within your role: find sites, prepare feasibility questionnaires and CDAs, follow up with sites, assess their answers and select sites with your team. Emails drafted for sites are sent only when you approve them. Feasibility also sends deadline and CDA reminders to sites and notifications to your team on its own, without showing them to you first; they follow your workspace settings.'],
  ['access and save research in this account','read and update your TrialAgents Feasibility projects within your role'],
];
function feasibilityWording(content:string){return FEASIBILITY_WORDING.reduce((text,[from,to])=>text.replace(from,to),content)}
`},
  {file: 'app/api/account/claude/route.ts', why: 'imports the Feasibility resources',
    find: `import {pipelineResource,outsourceResource} from '@/app/lib/oauth-config';`,
    replace: `import {pipelineResource,outsourceResource,feasibilityResource} from '@/app/lib/oauth-config';`},
  {file: 'app/api/account/claude/route.ts', why: 'Settings › App on feasibility.trialagents.com shows and removes the Claude connection to Feasibility (?product=feasibility)',
    find: `// The product whose connection is shown or removed (?product=pipeline|outsource); without one, research.
const productResource=(request:NextRequest)=>{const product=request.nextUrl.searchParams.get('product');return product==='pipeline'?pipelineResource(true):product==='outsource'?outsourceResource():undefined};`,
    replace: `// The product whose connection is shown or removed (?product=pipeline|outsource|feasibility); without one, research.
const productResource=(request:NextRequest)=>{const product=request.nextUrl.searchParams.get('product');return product==='pipeline'?pipelineResource(true):product==='outsource'?outsourceResource():product==='feasibility'?feasibilityResource():undefined};`},
  {file: 'app/api/account/chatgpt/route.ts', why: 'imports the Feasibility resources',
    find: `import {pipelineResource,outsourceResource} from '@/app/lib/oauth-config';`,
    replace: `import {pipelineResource,outsourceResource,feasibilityResource} from '@/app/lib/oauth-config';`},
  {file: 'app/api/account/chatgpt/route.ts', why: 'the same for the ChatGPT connection to Feasibility',
    find: `// The product whose connection is shown or removed (?product=pipeline|outsource); without one, research.
const productResource=(request:NextRequest)=>{const product=request.nextUrl.searchParams.get('product');return product==='pipeline'?pipelineResource(false):product==='outsource'?outsourceResource(true):undefined};`,
    replace: `// The product whose connection is shown or removed (?product=pipeline|outsource|feasibility); without one, research.
const productResource=(request:NextRequest)=>{const product=request.nextUrl.searchParams.get('product');return product==='pipeline'?pipelineResource(false):product==='outsource'?outsourceResource(true):product==='feasibility'?feasibilityResource(true):undefined};`},
]

export const EDITS = [...STEP_6, ...STEP_9,
  // The admin sign-up email: Product and Channel stay; the page is a label (host and path), never the full URL.
  {file: 'app/lib/email.ts', why: "defines the page label of the admin sign-up email: host and path only, never the query or fragment, because a Feasibility site's or Outsource vendor's sign-up page carries their private invitation link (?return=/r/<token>)",
    find: `export function accountProduct(page: string) {`,
    replace: `// The page named in the admin sign-up email: its host and path only (feasibility.trialagents.com/auth). The query and fragment are
// left out because they can hold a private link: a Feasibility site or an Outsource vendor signs up from
// /auth?return=/r/<token>, and an assistant connection carries its OAuth state in return_to. Product and Channel are read
// from the full page before it is reduced.
export function signupPageLabel(page: string) {
  try {
    const url = new URL(page);
    return url.host + (url.pathname === "/" ? "" : url.pathname);
  } catch {
    return "unknown";
  }
}

export function accountProduct(page: string) {`},
  {file: 'app/lib/email.ts', why: "the admin sign-up email's HTML names the page label, not the full URL (a site's invitation link must not reach the email)",
    find: `  const safeEmail = escapeHtml(email);
  const safePage = escapeHtml(page);
  const safeSource = escapeHtml(source);
  const safeUserId = escapeHtml(userId);`,
    replace: `  const safeEmail = escapeHtml(email);
  const pageLabel = signupPageLabel(page);
  const safePage = escapeHtml(pageLabel);
  const safeSource = escapeHtml(source);
  const safeUserId = escapeHtml(userId);`},
  {file: 'app/lib/email.ts', why: 'the admin sign-up email names the page label, not the full URL, in both formats',
    find: `\\nSource: \${source}\\nPage: \${page}\\nName: \${name}\\nEmail: \${email}\\nUser ID: \${userId}`,
    replace: `\\nSource: \${source}\\nPage: \${pageLabel}\\nName: \${name}\\nEmail: \${email}\\nUser ID: \${userId}`},
  {file: 'app/lib/email.ts', why: "the admin sign-up email's HTML shows the page label as text, without a link to the page",
    find: `<p><strong>Page:</strong> <a href="\${safePage}">\${safePage}</a></p><p><strong>Name:</strong> \${safeName}</p><p><strong>Email:</strong> <a href="mailto:\${safeEmail}">\${safeEmail}</a></p><p><strong>User ID:</strong>`,
    replace: `<p><strong>Page:</strong> \${safePage}</p><p><strong>Name:</strong> \${safeName}</p><p><strong>Email:</strong> <a href="mailto:\${safeEmail}">\${safeEmail}</a></p><p><strong>User ID:</strong>`},
]
