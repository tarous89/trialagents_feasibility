// Screenshots every prototype screen with Playwright. Usage: node capture.mjs <outdir> [width] [scale]
import {createRequire} from 'node:module'
import {mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
const require = createRequire(import.meta.url)
let chromium; try { ({chromium} = require('playwright')) } catch { ({chromium} = require('/opt/node22/lib/node_modules/playwright')) }
const out = process.argv[2] || 'shots', width = +(process.argv[3] || 1440), scale = +(process.argv[4] || 1)
await mkdir(out, {recursive: true})
const url = pathToFileURL(new URL('dist/index.html', import.meta.url).pathname).href
const browser = await chromium.launch()
const page = await browser.newPage({viewport: {width, height: 900}, deviceScaleFactor: scale})
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()))
const screens = [
  ['01-projects', '#projects'], ['02-overview', '#p1/overview'], ['03-scope', '#p1/scope'], ['04-sites', '#p1/sites'],
  ['05-site-panel-cda', '#p1/sites/s4'], ['06-site-panel-selected', '#p2/sites/s21'], ['07-questionnaires', '#p1/questionnaires'], ['08-questionnaire-overview', '#p1/questionnaires/r1'],
  ['09-questionnaire-cda', '#p1/questionnaires/r1/cda'], ['10-questionnaire-eligibility', '#p1/questionnaires/r1/sc'], ['11-questionnaire-new', '#p1/questionnaires/new'], ['12-questionnaire-edit', '#p1/questionnaires/dup:r1'],
  ['13-response', '#p1/responses/s1'], ['14-response-in-progress', '#p1/responses/s5'], ['15-response-per-criterion', '#p2/responses/s21'],
  ['16-assessment', '#p1/assessment'], ['16b-projection', '#p1/assessment/views/proj'], ['17-custom-views', '#p1/assessment/views'], ['18-view-cda', '#p1/assessment/views/v2'], ['19-selected', '#p2/assessment'], ['20-overview-selected', '#p2/overview'],
  ['21-settings-app', '#settings/App'], ['22-settings-team', '#settings/Team'], ['23-settings-logs', '#settings/Logs'], ['24-settings-billing', '#settings/Billing'], ['25-settings-notifications', '#settings/Notifications'],
  ['26-site-signin', '#site/signin'], ['27-site-overview-locked', '#site/respond/overview'], ['28-site-questions-locked', '#site/respond/sc'], ['29-site-final-overview', '#site/final/overview'], ['30-site-final-eligibility', '#site/final/sc'], ['31-site-final-grid', '#site/final/sd'], ['32-site-final-budget', '#site/final/sf'],
]
const drawers = [['40-drawer-scope', 'scopeDrawer()'], ['41-drawer-send', 'sendDrawer("r1")'], ['42-drawer-cda-remind', 'messageDrawer("remind","r1","s6")'], ['43-drawer-cda-final', 'cdaFinalDrawer("s4")'], ['44-drawer-columns', 'columnsDrawer()'],
  ['45-drawer-plan-gate', 'planGate("Questionnaires are sent from Premium.")'], ['46-drawer-send-to-site', 'sendDrawer(null,["s8"],"s8")'], ['47-drawer-new-project', 'newProjectDrawer()'],
  ['48-email-invite', 'emailPreview("siteInvite","s4","r1")'], ['49-email-cda-final', 'emailPreview("siteCdaFinal","s4","r1")'], ['50-email-cda-returned', 'emailPreview("teamCdaReturned","s4","r1")'], ['51-email-colleague', 'emailPreview("siteColleague","s6","r1")'],
  ['52-drawer-extend', 'deadlineDrawer("r1")'], ['53-drawer-extend-site', 'deadlineDrawer("r1","s5")'], ['54-drawer-close', 'closeFqDrawer("r1")'], ['56-email-deadline', 'emailPreview("teamDeadline",null,"r1")'], ['57-email-extended', 'emailPreview("siteExtended","s5","r1")']]
const wide = []
for (const [name, hash] of screens) {
  await page.goto(url + hash); await page.waitForTimeout(150)
  await page.screenshot({path: out + '/' + name + '.png', fullPage: process.argv.includes('--full')})
  const o = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) wide.push(name + ' +' + o)
  const rowOver = await page.evaluate(() => [...document.querySelectorAll('.combined-entity-row')].filter(r => r.scrollWidth > r.clientWidth + 1).length); if (rowOver) wide.push(name + ' rows spill ' + rowOver)
}
await page.goto(url + '#p1/sites'); await page.waitForTimeout(100)
for (const [name, call] of drawers) { await page.evaluate('window.feasibility.' + call); await page.waitForTimeout(250); await page.screenshot({path: out + '/' + name + '.png'}); await page.keyboard.press('Escape'); await page.waitForTimeout(50) }
await page.goto(url + '#p2/questionnaires/r21'); await page.waitForTimeout(150); await page.screenshot({path: out + '/33-questionnaire-closed.png'})
await page.evaluate('window.feasibility.deadlineDrawer("r21")'); await page.waitForTimeout(250); await page.screenshot({path: out + '/55-drawer-reopen.png'})
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
console.log('errors:', errors.length ? errors : 'none', 'page overflow:', overflow, 'wide screens:', wide.length ? wide : 'none')
await browser.close()
