/* node test/company-window.test.js — the COMPANY window's words and figures: every label exists in both languages, a manager
   whose team is out is not counted as working, and text from the station is escaped. */
'use strict';
const A = require('./_assert.js');
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const W = require('../frontend/app/windows/company-work.js');
const src = read('frontend/app/windows/company.js'), wsrc = read('frontend/app/windows/company-work.js'), html = read('frontend/index.html');

const T = require('node:vm').runInNewContext('(' + src.slice(src.indexOf('const T = {') + 10, src.indexOf('\n  };', src.indexOf('const T = {')) + 4) + ')');
for (const [k, v] of Object.entries(T).concat(Object.entries(W.T))) A.ok(v.length === 2 && v[0] && /[\u0600-\u06ff]/.test(v[1]), k + ' has English and Arabic');
A.eq(['owner', 'projects', 'approvals', 'memory'].filter(k => T[k]).join(), '', 'a tab has one name');
const used = [...wsrc.matchAll(/\b(?:t|head|note|btn|stat|field)\('(\w+)'/g), ...src.matchAll(/\bt\('(\w+)'\)/g), ...src.matchAll(/\b(?:stat|field)\('(\w+)'/g)].map(m => m[1]).concat(['overview', 'agents', 'money', 'reports', 'setup', 'urgent', 'high', 'normal', 'low', 'revenue', 'expense']);
A.eq([...new Set(used)].filter(k => !T[k] && !W.T[k]).join(), '', 'every label it asks for is in the table');
const order = ['app/world.js', 'app/stationui.js', 'app/companydata.js', 'app/companyfloor.js', 'app/crewtags.js', 'app/windows/company-work.js', 'app/windows/company.js'].map(f => html.indexOf('src="' + f + '"'));
A.ok(order.every(i => i > 0) && order.indexOf(Math.max(...order)) === 6, 'the page loads the window after everything it uses');

// the window itself, over a stub page
function page(company, agents, work, owner) {
  let build = null, clicks = {}; const pane = { innerHTML: '', contains: () => false }, tabs = [], langBtn = {}, say = { classList: { toggle() {} } };
  const root = { isConnected: true, contains: () => true, addEventListener: (k, f) => { clicks[k] = f; }, querySelectorAll: () => tabs, querySelector: s => s === '.co-pane' ? pane : s === '.co-say' ? say : s.includes('lang') ? langBtn : null };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  // the page's language service (app/i18n.js): one switch, told to every window
  let heard = () => {}; const I18n = { set: l => heard({ detail: l }) }, win = { addEventListener: (k, f) => { if (k === 'starnet-lang') heard = f; } };
  const box = { CompanyWork: W, window: win, I18n, StationUI: { h: { esc, scopeOf: () => ({ own() {} }) }, registerWindow: (k, t, f) => { build = f; } }, App: { agents: () => agents }, CrewTags: { setCompany() {}, isOn: () => true },
    CompanyData: require('../frontend/app/companydata.js'), CompanyFloor: require('../frontend/app/companyfloor.js'), localStorage: { getItem: () => null, setItem() {} }, navigator: { language: 'en-US' }, document: { hidden: false },
    Harness: { api: { get: async p => p === '/api/company' ? company : p === '/api/company/work' ? work : p.startsWith('/api/company/owner') ? owner : { spentToday: null, caps: { perDay: 25 } } } }, setInterval: () => 1, clearInterval() {}, setTimeout() {}, console };
  require('node:vm').runInNewContext(src, box);
  build({ set innerHTML(_) {}, firstChild: root });
  const tick = () => new Promise(r => setTimeout(r, 20));
  return { pane, root, go: async tab => { await tick(); await clicks.click({ target: { closest: () => ({ dataset: { tab } }) } }); await tick(); return pane.innerHTML; }, lang: async () => { await clicks.click({ target: { closest: () => ({ dataset: { act: 'lang' } }) } }); await tick(); return pane.innerHTML; } };
}
const WORK = { projects: [{ id: 'P1', name: 'Shop', goal: 'g', ownerId: 'agent', status: 'active', due: '', percent: 0, done: 0, tasks: 1, spentUsd: 0, decisions: [] }], tasks: [{ id: 'T2', projectId: 'P1', title: 'Draw', criteria: 'c', createdAt: 1, outputs: [], reviews: [], runs: [], tries: 0, waitsFor: [], status: 'todo', assignee: 'w', priority: 'normal' }],
  approvals: [{ id: 'A3', kind: 'publish', title: '<img src=x>', detail: 'd', by: 'w', status: 'waiting', ts: 1, taintedBy: 'web.fetch' }], notes: [], meetings: [], expected: [], targetAed: 0 };
const ROSTER = [{ id: 'agent', name: 'ATLAS' }, { id: 'm', name: 'IRIS' }, { id: 'w', name: 'MODEL' }, { id: 'x', name: 'IDLE' }];
const OWNER = require('../sidecar/company-owner.js').ownerReport({ period: 'month', now: Date.now(), departments: [{ id: 'd', members: ['m', 'w', 'x'] }], departmentOf: () => ({ id: 'd' }), roster: ROSTER, entries: [], runs: [], spend: [], work: WORK });
A.ok(W.csv(Object.assign({}, OWNER, { agents: [Object.assign({}, OWNER.agents[0], { name: '=HYPERLINK("x")' })] })).includes("\"'=HYPERLINK("), 'an exported name is never a formula');
(async () => {
  const p = page({ departments: [{ id: 'd', en: 'Design', ar: 'التصميم', manager: 'm', members: ['m', 'w', 'x'], priority: 'high' }], aboard: ['agent', 'm', 'w', 'x'], active: 1, max: 5,
    working: [{ runId: '1', agentId: 'agent', delegatedBy: null, task: 'Launch' }, { runId: '2', agentId: 'm', delegatedBy: 'agent', task: 'Plan' }, { runId: '3', agentId: 'w', delegatedBy: 'm', task: '<img src=x onerror=alert(1)>' }], waiting: [] },
  [{ id: 'agent', name: 'ATLAS' }, { id: 'm', name: 'IRIS' }, { id: 'w', name: 'MODEL' }, { id: 'x', name: 'IDLE' }], WORK, OWNER);
  const own = await p.go('owner');
  A.ok(own.includes('nothing recorded') && own.includes('No estimate') && !/✓/.test(own), 'with no recorded sale the owner sees no income, no estimate and no step reached');
  A.ok(/<b>1<\/b><span>Requests to answer/.test(own), 'what waits for the owner is on top');
  const ask = await p.go('approvals');
  A.ok(!ask.includes('<img') && ask.includes('&#60;img') && ask.includes('had read outside content'), 'a request is shown as text, and says when outside content was read');
  A.ok((await p.go('projects')).includes('0 / 1'), 'progress is accepted tasks over tasks');
  const rep = await p.go('reports'); A.ok(rep.includes('4 agents did nothing in this period') || rep.includes('3 agents did nothing in this period'), 'idle agents are counted, not hidden silently');
  const over = await p.go('overview');
  A.ok(/<b>1<\/b><span>Working</.test(over), 'only the agent whose turn is running counts as working');
  A.ok(/<b>unknown<\/b><span>Model spend/.test(over), 'an unread spend is unknown, not zero');
  const rows = await p.go('agents');
  A.eq((rows.match(/Waiting for the team/g) || []).length, 2, 'the lead and the manager wait for their team');
  A.ok(!rows.includes('<img') && rows.includes('&#60;img'), 'a task is shown as text');
  const ar = await p.lang();
  A.ok(p.root.dir === 'rtl' && ar.includes('بانتظار الفريق') && ar.includes('التصميم'), 'Arabic is right to left, with Arabic department names');
  A.report('company-window');
})();
