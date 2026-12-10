// Copies the built page (dist/web/) into an intel_agent_app checkout, which serves it on feasibility.trialagents.com.
// Usage: node build.mjs && node stage-intel.mjs /path/to/intel_agent_app
import {copyFile, mkdir, access} from 'node:fs/promises'
import path from 'node:path'
const app = process.argv[2]; if (!app) { console.error('Usage: node stage-intel.mjs /path/to/intel_agent_app'); process.exit(1) }
await access(path.join(app, 'app/feasibility-app/route.ts')).catch(() => { console.error('No app/feasibility-app/route.ts in ' + app + ': add the route and the proxy.ts rewrite first (docs/RELEASE.md).'); process.exit(1) })
const out = path.join(app, 'public/feasibility-assets'); await mkdir(out, {recursive: true})
for (const f of ['feasibility.html', 'feasibility.js']) await copyFile(new URL('dist/web/' + f, import.meta.url), path.join(out, f))
console.log('Staged dist/web/ into ' + out)
