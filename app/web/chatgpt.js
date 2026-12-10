// ChatGPT host: the same bundled Feasibility panel (app/web/panel-host.js), on the same MCP Apps bridge, with what ChatGPT
// does differently (docs/ASSISTANTS.md): it opens full screen (the view asks once, after the first render, as CTIS's does),
// plan changes open Settings › Billing on the website instead of a checkout inside ChatGPT, and files are saved through
// the host.
import {startPanel} from './panel-host.js'

startPanel({assistant: 'ChatGPT', displayModes: ['fullscreen'], fullscreenOnce: true, billingOnWebsite: true, download: true})
