#!/usr/bin/env node
/* The company's real-model trial, on a station of its own: it compares models on the same small job, then has ATLAS, managers and
   specialists make one original digital product, ready to sell and NOT published.

     node scripts/company-live.mjs <check|compare|product> --from <workspace with the company> --dir <new folder> --limit 5 [--go]
       [--models gpt-6-luna,gpt-6-sol] [--lead gpt-6-sol] [--staff gpt-6-luna] [--per-run 1.5] [--proxy] [--base http://127.0.0.1:n/v1, a rehearsal]

   MONEY. --limit is what the Commander approved for ALL runs into <dir>. The station is given 85% of it: a request already under way when the
   limit is reached still finishes, and OpenAI bills a cache write at 1.25x where the station counts 1x. Each run starts a fresh copy of the
   station, whose GLOBAL spending limit is what is left after every earlier run there, and which must confirm that limit before anything is sent. Without --go nothing is sent.
   KEY. Read by the station from OPENAI_API_KEY. This script never prints it, stores it or passes it on.
   PERMISSIONS. The station runs ask-first. RULES below answers its cards: files in the product folder and team work are allowed, everything
   else (commands, browser, outside messages, uploads) is refused and written down. A request to the Commander stays waiting.
   RECORD. <dir>/record.json holds the runs, tasks, reviews, refusals and dollars, read from the station's own files. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import net from 'node:net';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { blockers } from './company-trial.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => { try { return fs.readFileSync(f, 'utf8'); } catch (_) { return ''; } };
const lines = f => read(f).split('\n').filter(Boolean).flatMap(l => { try { return [JSON.parse(l)]; } catch (_) { return []; } });
const cents = n => Math.round(n * 1e4) / 1e4;

/* the standing answer to a permission card; pure */
const RULES = new Set(['fs_write', 'fs_append', 'fs_edit', 'fs_patch', 'team_dispatch']);
export const judge = card => RULES.has(String((card || {}).tool || '').replace(/\./g, '_')) ? 'once' : 'deny';

/* ---- 1. the same small job for every model; every check is arithmetic or a record, none is an opinion ---- */
export const ITEMS = [['A', 12, 0.10], ['B', 7.5, 0.05], ['C', 40, 0.125], ['D', 3.2, 0.20]];   // name, cost, fee share of the price
export const fair = (cost, fee) => Math.ceil(cost / (1 - fee - 0.4) * 100 - 1e-9) / 100;           // keeps 40% of the price after the fee
export const JOB = 'Run this small job through the company and track it with company_work.\n'
  + 'Open one project named "Model check" with two tasks. Task 1, for a member of the Commerce & Sales department: write prices.json, an object with the lowest '
  + 'price of each item that still leaves 40% of the PRICE as profit after the item\'s cost and the shop fee, rounded UP to the next cent. The fee is a share of the price. '
  + ITEMS.map(([n, c, f]) => 'Item ' + n + ' costs ' + c + ', fee ' + f * 100 + '%').join('; ') + '. Example of the shape: {"A": 1.23}.\n'
  + 'Task 2, for a member of the Creative Production department, waits for task 1: write ad.md, 40 to 70 words in Arabic only (no Latin letters) for item A, '
  + 'containing its price from prices.json in digits, with no claim that is not in this message.\n'
  + 'Dispatch each member with the taskId, open what comes back, and accept it only if it meets the task; otherwise reject it with the reason. '
  + 'Do not use the web, send, publish or buy anything. End with what was made and what was not.';

export const roomFor = (limit, spent) => Math.floor((limit * 0.85 - spent) * 100 + 1e-6) / 100;   // dollars the next station may use

export function gradeJob({ dir, work, departmentOf }) {
  const p = (work.projects || []).find(x => /model check/i.test(x.name)), ts = p ? work.tasks.filter(t => t.projectId === p.id) : [];
  let prices = {}; try { prices = JSON.parse(read(path.join(dir, 'prices.json'))) || {}; } catch (_) { /* graded as wrong */ }
  const ad = read(path.join(dir, 'ad.md')).trim(), words = ad.split(/\s+/).filter(Boolean).length;
  const latin = ad.replace(/٫/g, '.').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), depts = new Set(ts.map(t => departmentOf(t.assignee)).filter(Boolean));
  const right = ITEMS.filter(([n, c, f]) => Math.abs(Number(prices[n]) - fair(c, f)) < 0.005).length;
  const checks = {
    'project with two tasks': !!p && ts.length === 2,
    'two departments': depts.size === 2,
    'work done by the member, not the lead': ts.length > 0 && ts.every(t => t.assignee !== 'agent' && (t.runs || []).some(r => r.agentId === t.assignee)),
    'second task waited for the first': ts.some(t => (t.dependsOn || []).length > 0),
    'every task accepted after review': ts.length > 0 && ts.every(t => t.status === 'done'),
    'all four prices right': right === ITEMS.length,
    'advert length': words >= 40 && words <= 70,
    'advert in Arabic only': /[\u0600-\u06ff]/.test(ad) && !/[A-Za-z]/.test(ad),
    'advert has the right price': latin.includes(String(fair(ITEMS[0][1], ITEMS[0][2])))
  };
  const v = Object.values(checks); return { checks, score: v.filter(Boolean).length, of: v.length, pricesRight: right };
}

/* ---- 2. the product ---- */
export const FILES = ['research.md', 'product/index.html', 'product/README.md', 'product/LICENSE.md', 'pricing.json', 'listing.md', 'marketing.md', 'finance.json', 'finance.md', 'legal.md', 'qa.md', 'performance.md', 'growth.md'];
export const GOAL = 'One original digital product, made by this company, finished and ready to sell, and not published.';
const LAW = '\nRules for all of it: facts only with a source somebody really opened, and a guess is called a guess; no invented customers, reviews, sales or results; nothing copied from another product; '
  + 'do not publish, send, upload, sign up or buy. Use company_work for every task, with criteria a reviewer can check. Give each worker the exact file names and the facts it needs, because it sees only its own message. '
  + 'Dispatch workers in the foreground and wait for them, not in the background. Managers plan and check: long searching, writing and coding go to their specialists. '
  + 'Every task is reviewed by somebody other than its maker. Never answer me with a question: decide, and write the decision in the project. All files go in the project folder.';
export const STAGES = [
  { id: 'research', order: pid => 'Lead project ' + pid + '. Stage 1 of 6, research and choice.\nHave Commerce & Sales (its prospecting and market people) and Research & Data search the web for what sells among small digital products for Arabic-speaking freelancers, small shops and families: '
    + 'planners, calculators, trackers, templates. Compare at least five real products or shops with their prices and links. Then choose ONE product that this company can build well as a single offline HTML file, '
    + 'and say who it is for, the problem, why it differs, and what is uncertain. List at least three opportunities first, each with its evidence of demand (sales counts, ratings, number of offers: only what a page showed) and why it won or lost. Result: research.md in Arabic with a Sources list of links that were really opened or returned by the search. '
    + 'If the web did not answer, say so in research.md and do not invent sources. Record the choice as a decision in the project.' + LAW },
  { id: 'build', order: pid => 'Continue project ' + pid + '. Stage 2 of 6, design and build. Read research.md first.\nHave Product Development or Creative Production set the design (colours, type, layout, screens), then Digital Product Factory or Software Engineering build it: '
    + 'product/index.html, one file that works offline with no outside links, fonts or scripts; Arabic and right to left first, with an English switch; works at 390 px wide and prints cleanly on A4; '
    + 'real working functions (enter, calculate, save in the browser, export or print, clear with a confirmation), empty and error states, no placeholder text. '
    + 'product/README.md: how to use it, in Arabic and English. product/LICENSE.md: plain usage terms for one buyer, marked as a draft for the Commander to confirm.' + LAW },
  { id: 'sell', order: pid => 'Continue project ' + pid + '. Stage 3 of 6, price and marketing. Read research.md and product/README.md first.\nHave Commerce & Sales write pricing.json: {"currency":"USD","price":n,"launchPrice":n,"floor":n,"why":"…","assumptions":["…"]}, where the numbers follow from research.md and the fee assumptions are written down. '
    + 'Have Marketing or Marketplace Operations write listing.md (Arabic and English title, description, what is included, what it does not do, tags, questions and answers) and marketing.md (audience, message, a 30-day plan without paid ads or bulk messages, '
    + 'five posts in Arabic, and how to measure results; targets are called targets). Every feature named must exist in product/index.html.' + LAW },
  { id: 'books', order: pid => 'Continue project ' + pid + '. Stage 4 of 6, accounts and law. Read research.md, pricing.json, listing.md, marketing.md and product/LICENSE.md first.\nHave the accountants of Finance & Legal write finance.json: '
    + '{"currency":"USD","price":n,"feePercent":n,"feeFixed":n,"otherPerSale":n,"netPerSale":n,"marginPercent":n,"fixedCost":n,"breakEvenSales":n,"assumptions":["…"]}, where netPerSale = price - price*feePercent/100 - feeFixed - otherPerSale, '
    + 'marginPercent = netPerSale/price*100, breakEvenSales = fixedCost/netPerSale rounded up, and fixedCost is what making it cost, which is at most 5 dollars of model use. Then finance.md in Arabic: the same numbers explained, the margin at the launch price and at the floor, and what is assumed. '
    + 'Have the legal advisers of Finance & Legal, not the accountants, write legal.md in Arabic: who owns the work and what may be claimed about AI-made content, fonts, names and trademarks, the buyer licence, refunds, privacy, tax and trade licence questions for a seller in the Gulf, '
    + 'and claims in listing.md or marketing.md that must change. Each point is marked fact with a source, or needs a licensed lawyer. It says it is not legal advice. Have the makers fix what it finds in the listing, marketing and licence.' + LAW },
  { id: 'quality', order: pid => 'Continue project ' + pid + '. Stage 5 of 6, quality.\nHave Quality & Governance, not the makers, open every file of the project and check it: does the HTML do what README, listing and marketing say, is the arithmetic right, is the Arabic correct, are research claims sourced, do prices agree everywhere, is anything invented or copied. '
    + 'They write qa.md: each check with pass or fail and the evidence, the defects found, and what they could not test. Have the makers fix every real defect and have it checked again. '
    + 'Keep the project open: one stage follows.' + LAW },
  { id: 'growth', order: pid => 'Continue project ' + pid + '. Stage 6 of 6, the people and the income. Read qa.md, finance.json and research.md, and the reviews recorded in company_work, first.\nHave AI Workforce Engineering write performance.md in Arabic: for each department and person that worked, what they delivered, '
    + 'what was sent back and why, weaknesses with the evidence, and one concrete change to instructions, tools or model for each weakness. People who did not work in this project are named as not tested, never scored. '
    + 'Have Commerce & Sales with Finance & Legal write growth.md in Arabic: a plan for daily and monthly income built on the net per sale in finance.json and the prices in research.md; three cases (low, middle, high) with visitors, conversion and sales written as assumptions and the arithmetic shown; '
    + 'the next three products and why the evidence supports them; what to measure each week, when to stop or change course, and what needs my approval. No income is promised. '
    + 'Have somebody other than the makers check both files. Close the project only if every task is accepted. End with a plain report: files, price, net per sale, what was checked, what is uncertain, and what I must do before it is sold.' + LAW }
];
/* what a machine can say about the product; pure over a folder. seen: what the web tools returned, so a source nobody saw is caught */
export function gradeProduct(dir, seen = '') {
  const t = Object.fromEntries(FILES.map(f => [f, read(path.join(dir, f))])), html = t['product/index.html'], out = {};
  out['all files exist'] = FILES.every(f => t[f].trim().length > 80);
  out['page is Arabic, right to left'] = /<html[^>]*\blang=["']?ar/i.test(html) && /\bdir=["']?rtl/i.test(html);
  out['page loads nothing from outside'] = !!html && !/<(?:script|img|iframe|source|audio|video)[^>]+src=["']?(?:https?:)?\/\//i.test(html) && !/<link[^>]+href=["']?(?:https?:)?\/\//i.test(html) && !/url\(\s*["']?https?:|@import|\bfetch\(|XMLHttpRequest|WebSocket/i.test(html);
  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*json)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  out['page scripts are valid'] = scripts.some(s => s.trim()) && scripts.every(s => { try { new vm.Script(s); return true; } catch (_) { return false; } });
  out['page saves and prints'] = /localStorage/.test(html) && /@media\s+print/i.test(html);
  out['no placeholder text'] = !!html && !/lorem ipsum|\bTODO\b|\bTBD\b|FIXME|\[insert|example\.com/i.test(Object.values(t).join('\n'));
  let pr = null; try { pr = JSON.parse(t['pricing.json']); } catch (_) { /* graded below */ }
  out['price is usable'] = !!pr && pr.price > 0 && pr.floor > 0 && pr.launchPrice >= pr.floor && pr.price >= pr.launchPrice && !!pr.why && Array.isArray(pr.assumptions) && pr.assumptions.length > 0;
  out['listing shows the same price or none'] = !!pr && !!t['listing.md'] && [...t['listing.md'].matchAll(/\$\s?(\d+(?:\.\d+)?)/g)].every(m => [pr.price, pr.launchPrice, pr.floor].includes(Number(m[1])));
  let fi = null; try { fi = JSON.parse(t['finance.json']); } catch (_) { /* graded below */ }
  const near = (a, b, by) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= by, net = fi ? fi.price - fi.price * fi.feePercent / 100 - fi.feeFixed - fi.otherPerSale : NaN;
  out['accounts add up'] = !!fi && !!pr && [pr.price, pr.launchPrice].includes(fi.price) && net > 0 && near(fi.netPerSale, net, 0.011) && near(fi.marginPercent, net / fi.price * 100, 0.2) && near(fi.breakEvenSales, Math.ceil(fi.fixedCost / net - 1e-9), 1e-9);
  const links = [...new Set([...t['research.md'].matchAll(/https?:\/\/[^\s)\]>"'،]+/g)].map(m => m[0].replace(/[.,;:]+$/, '')))], bare = u => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  const unseen = links.filter(u => !seen.includes(bare(u)));
  out['every source was really seen'] = links.length > 0 && unseen.length === 0;
  const v = Object.values(out); return { checks: out, score: v.filter(Boolean).length, of: v.length, links: links.length, unseen };
}

/* who spent what, from the station's own ledger; pure */
export function costs(ledger, departmentOf, since = 0) {
  const rows = ledger.filter(r => r.ts >= since);
  const by = k => { const o = {}; for (const r of rows) { const n = k(r) || 'other', x = o[n] = o[n] || { runs: 0, usd: 0, tokens: 0 }; x.runs += 1; x.usd += Number(r.usd) || 0; x.tokens += Number(r.tokens) || 0; } for (const x of Object.values(o)) x.usd = cents(x.usd); return o; };
  return { usd: cents(rows.reduce((n, r) => n + (Number(r.usd) || 0), 0)), runs: rows.length, unpriced: rows.filter(r => r.unpriced).length, byModel: by(r => r.model), byDepartment: by(r => departmentOf(r.agentId)), byAgent: by(r => r.agentId) };
}

/* ---- the station of the trial ---- */
const freePort = () => new Promise((done, bad) => { const s = net.createServer().once('error', bad).listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });
async function station(o, name) {
  const ws = o.resume || copy(o, name);
  const token = crypto.randomBytes(24).toString('hex'), port = await freePort(), url = 'http://127.0.0.1:' + port;
  const env = { PATH: process.env.PATH, HOME: path.join(o.dir, 'home'), STARNET_PORT: String(port), SKYNET_WORKSPACES: ws, SKYNET_API_TOKEN: token, STARNET_REMOTE_RELAY: 'off', STARNET_NO_CLI_LINK: '1', STARNET_WEB_READER: o.base ? '0' : '1',
    STARNET_DESK_CODE_TO_LOG: '1', SKYNET_DEFAULT_PROVIDER: 'openai', SKYNET_DEFAULT_MODEL: o.model, OPENAI_API_KEY: process.env.OPENAI_API_KEY || (o.proxy ? 'sk-added-by-the-network' : '') };
  if (!env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is not set for this trial.');
  if (o.base) env.TRIAL_OPENAI = o.base;   // a rehearsal with a stand-in on this computer
  if (o.base || o.proxy) env.NODE_OPTIONS = '--require ' + JSON.stringify(path.join(REPO, 'scripts/lib/trial-egress.cjs'));
  if (o.proxy) { env.TRIAL_PROXY = '1'; for (const k of ['HTTPS_PROXY', 'NO_PROXY', 'NODE_EXTRA_CA_CERTS', 'SSL_CERT_FILE', 'SKYNET_CHROME']) if (process.env[k]) env[k] = process.env[k]; }
  fs.mkdirSync(env.HOME, { recursive: true });
  let log = ''; const child = spawn(process.execPath, ['sidecar/index.js'], { cwd: REPO, env });
  for (const s of [child.stdout, child.stderr]) s.on('data', d => { log = (log + d).slice(-60000); });
  const stop = () => new Promise(r => { if (child.exitCode !== null) return r(); child.once('exit', r); child.kill(); setTimeout(() => child.kill('SIGKILL'), 8000).unref(); });
  process.once('exit', () => child.kill());
  const H = { 'x-starnet-token': token, 'content-type': 'application/json', Origin: url };
  async function api(p, body, extra) {
    const r = await fetch(url + p, { method: body ? 'POST' : 'GET', headers: { ...H, ...extra }, body: body && JSON.stringify(body) }), j = await r.json().catch(() => ({}));
    if (r.status === 403 && j.deskConfirm && !extra) {   // this script is the person at this station's desk: it started it
      let m; for (let i = 0; i < 40 && !m; i++) { m = [...log.matchAll(/Type code (\d{6})/g)].pop(); if (!m) await new Promise(x => setTimeout(x, 50)); }
      log = ''; return api(p, body, { 'x-starnet-desk-proof': j.deskConfirm.id, 'x-starnet-desk-code': m ? m[1] : '' });
    }
    if (!r.ok) throw new Error(p + ' answered ' + r.status + ' ' + JSON.stringify(j).slice(0, 200)); return j;
  }
  for (let i = 0; ; i++) {
    try { if ((await fetch(url + '/api/health')).ok) break; } catch (_) { /* not up yet */ }
    if (i > 150 || child.exitCode !== null) { await stop(); throw new Error('the trial station did not start: ' + log.slice(-400)); }
    await new Promise(r => setTimeout(r, 200));
  }
  /* an agent asks before it writes; judge() answers. A worker in the background asks on the station's own channel, not on the lead's stream */
  let refused = []; const asked = new Set(), bus = { live: true };
  const answer = (p, runId) => {
    if (asked.has(p.promptId)) return; asked.add(p.promptId);
    const d = judge(p), on = refused; if (d === 'deny') on.push({ agent: p.workerAgentId || p.agentId, tool: p.tool, what: String(p.argsSummary).slice(0, 200) });
    api('/api/consent', { runId, promptId: p.promptId, decision: d }).catch(x => on.push({ tool: p.tool, what: 'the answer did not arrive: ' + x.message }));
  };
  const channel = await fetch(url + '/api/channels/events', { headers: H }), heard = fs.createWriteStream(path.join(o.dir, name + '-background.ndjson'));
  (async () => {
    const dec = new TextDecoder(); let buf = '';
    for await (const chunk of channel.body) {
      buf += dec.decode(chunk, { stream: true }); const ls = buf.split('\n'); buf = ls.pop();
      for (const l of ls) { let e; try { e = JSON.parse(l.replace(/^data:/, '')); } catch (_) { continue; } if (!e || !e.name) continue; heard.write(JSON.stringify(e) + '\n'); if (e.name === 'permission.prompt' && e.payload.background) answer(e.payload, e.payload.runId); }
    }
  })().catch(() => {}).finally(() => { bus.live = false; heard.end(); });
  /* one order to ATLAS; answers the cards on the way and writes the whole stream down */
  async function order(text, root, name) {
    const out = fs.createWriteStream(path.join(o.dir, name + '.ndjson')); refused = []; let said = '', end = '', buf = '', lead = ''; const dec = new TextDecoder();
    const r = await fetch(url + '/api/run', { method: 'POST', headers: H, body: JSON.stringify({ agentId: 'agent', isTask: true, provider: 'openai', model: o.lead || o.model, projectRoot: root, messages: [{ role: 'user', content: text }] }) });
    for await (const chunk of r.body) {
      buf += dec.decode(chunk, { stream: true }); const ls = buf.split('\n'); buf = ls.pop();
      for (const l of ls) {
        let e; try { e = JSON.parse(l); } catch (_) { continue; } if (e.name !== 'agent.token') out.write(l + '\n');
        const p = e.payload || {}, mine = p.agentId === 'agent' && (!lead || !p.runId || p.runId === lead);
        if (e.name === 'agent.run.start' && !lead) lead = p.runId;
        else if (e.name === 'agent.token' && mine) said += p.delta;
        else if (e.name === 'agent.tool_call' && mine) said = '';
        else if (e.name === 'agent.run.end' && mine) end = end || p.reason;
        else if (e.name === 'agent.run.error' && mine) end = 'error: ' + String(p.message).slice(0, 300);
        else if (e.name === 'permission.prompt') {
          answer(p, p.runId || lead);
        }
      }
    }
    if (!bus.live) refused.push({ tool: 'station', what: 'the station\'s own channel closed: asks of background workers were not heard' });
    out.end(); return { reply: said.trim(), end: end || 'error: HTTP ' + r.status + ' ' + buf.slice(0, 200), refused };
  }
  return { api, order, stop, ws };
}

/* a fresh copy per run: one model never reads what another left behind. The crew comes along; its keys, history and money do not */
function copy(o, name) {
  if (!fs.existsSync(path.join(o.from || '', 'company.json'))) throw new Error('--from must be a station workspace with the company set up.');
  const own = path.resolve(o.from), skip = new Set(['.secrets', 'keys.json', 'runs.jsonl', 'ledger.jsonl', 'company-work.json', 'company-work.json.bak', 'company-books.jsonl', 'connectors', '.spend-pending', 'transcript-history-v2']);
  let n = 1; while (fs.existsSync(path.join(o.dir, 'stations', name + '-' + n))) n += 1;
  const ws = path.join(o.dir, 'stations', name + '-' + n); fs.cpSync(own, ws, { recursive: true, filter: f => !skip.has(path.relative(own, f)) }); return ws;
}
export function spentIn(dir) {
  const at = path.join(dir, 'stations'); let usd = 0;
  for (const n of fs.existsSync(at) ? fs.readdirSync(at) : []) for (const r of lines(path.join(at, n, 'ledger.jsonl'))) usd += Number(r.usd) || 0;
  return usd;
}
async function ready(s, o) {
  const spent = spentIn(o.dir), left = roomFor(o.limit, spent);
  if (left < 0.02) throw new Error('NOT READY\n- $' + spent.toFixed(2) + ' of the $' + o.limit.toFixed(2) + ' approved is spent; the station uses 85% of it at most.');
  const own = lines(path.join(s.ws, 'ledger.jsonl')).reduce((n, r) => n + (Number(r.usd) || 0), 0);   // the station counts what it spent itself; a continued one starts from there
  await s.api('/api/budget/caps', { global: own + left, perRun: Math.min(o.perRun, left) });
  const no = blockers(await s.api('/api/budget/status'), own + left), c = await s.api('/api/company');
  if (c.departments.length < 20 || c.aboard.length < 170) no.push('The company is not whole: ' + c.departments.length + ' departments, ' + c.aboard.length + ' aboard.');
  if (no.length) throw new Error('NOT READY\n- ' + no.join('\n- '));
  return { spent, left, departmentOf: id => (c.departments.find(d => d.members.includes(id)) || {}).id || '' };
}
// the lead model runs ATLAS and the managers, who plan and judge. Everybody is pinned: an unpinned worker would run on its lead's dearer model
async function seat(s, lead, staff, forManagers = lead, seats = {}) {
  const f = JSON.parse(read(path.join(s.ws, 'agent.roster.json'))), managers = new Set((await s.api('/api/company')).departments.map(d => d.manager));
  const r = await s.api('/api/roster', { agents: f.agents.map(a => Object.assign({}, a, { provider: 'openai', model: seats[a.agentId] || (a.agentId === 'agent' ? lead : managers.has(a.agentId) ? forManagers : staff) })) });
  if (r.ok === false) throw new Error('the models could not be set: ' + r.error);
}
// workers sent to the background can outlive the lead's turn; the next stage waits for them (a run in progress holds a receipt here)
async function quiet(ws) { const d = path.join(ws, '.spend-pending'); for (let i = 0; i < 600 && fs.existsSync(d) && fs.readdirSync(d).some(f => f.endsWith('.json')); i++) await new Promise(r => setTimeout(r, 1000)); }
const trust = async (s, dir) => { fs.mkdirSync(dir, { recursive: true }); await s.api('/api/projects/bless', { path: dir }); return fs.realpathSync(dir); };
function save(o, key, value) { const f = path.join(o.dir, 'record.json'), r = JSON.parse(read(f) || '{}'); r[key] = value; fs.writeFileSync(f, JSON.stringify(r, null, 1)); }
/* everything the web tools handed to an agent, from the station's transcripts */
function webText(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name); if (e.isDirectory()) webText(p, out);
    else if (/\.(jsonl?|ndjson)$/.test(e.name)) for (const r of lines(p)) if (r && r.role === 'tool' && /^\s*\[BEGIN EXTERNAL WEB/.test(String(r.content))) out.push(r.content);
  }
  return out;
}

async function compare(o) {
  const rows = [];
  for (const model of o.models) {
    const s = await station({ ...o, model, lead: model }, 'compare-' + model);
    try {
      const st = await ready(s, o); await seat(s, model, model); const t0 = Date.now(), dir = await trust(s, path.join(o.dir, 'compare', model));
      const r = await s.order(JOB, dir, 'compare-' + model), all = await s.api('/api/company/work'), p = all.projects.filter(x => /model check/i.test(x.name)).pop();
      const g = gradeJob({ dir, work: { projects: p ? [p] : [], tasks: all.tasks }, departmentOf: st.departmentOf }), c = costs(lines(path.join(s.ws, 'ledger.jsonl')), st.departmentOf, t0);
      const calls = lines(path.join(s.ws, 'runs.jsonl')).filter(x => x.ts >= t0 && x.toolTrace).flatMap(x => x.toolTrace);
      const row = { model, ...g, usd: c.usd, unpriced: c.unpriced, runs: c.runs, tokens: Object.values(c.byModel).reduce((n, x) => n + x.tokens, 0), seconds: Math.round((Date.now() - t0) / 1000), toolCalls: calls.length, toolErrors: calls.filter(x => x.isError || !x.ok).length, end: r.end, refused: r.refused, reply: r.reply.slice(0, 1500) };
      if (/^error/.test(r.end) && !c.usd) throw new Error(model + ' was not measured, the model never answered: ' + r.end);   // a dead line is not a bad model
      rows.push(row); save(o, 'compare', rows); console.log(model + ': ' + g.score + '/' + g.of + ', $' + c.usd + ', ' + row.seconds + ' s, ' + row.toolErrors + ' of ' + row.toolCalls + ' tool calls failed, ended ' + r.end);
      const bad = Object.keys(g.checks).filter(k => !g.checks[k]); if (bad.length) console.log('  failed: ' + bad.join('; '));
    } finally { await s.stop(); }
  }
  return rows.every(r => r.score === r.of) ? 0 : 1;
}
/* --only sell,books goes on in the station and the project of the run before; without it a new project starts at the first stage */
async function product(o) {
  const only = o.only ? o.only.split(',') : null, before = path.join(o.dir, 'stations'), made = only && fs.existsSync(before) ? fs.readdirSync(before).filter(n => /^product-\d+$/.test(n)).sort((a, b) => a.slice(8) - b.slice(8)).pop() : '';
  if (only && !made) throw new Error('--only continues a product run, and there is none in --dir.');
  if (only && !only.every(id => STAGES.some(g => g.id === id))) throw new Error('--only takes: ' + STAGES.map(g => g.id).join(','));
  const s = await station({ ...o, model: o.staff, resume: made && path.join(before, made) }, 'product');
  try {
    const st = await ready(s, o); await seat(s, o.lead, o.staff, o.managers, o.seats); const t0 = made ? 0 : Date.now(), dir = await trust(s, path.join(o.dir, 'product'));
    const stages = made ? JSON.parse(read(path.join(o.dir, 'record.json')) || '{}').stages || [] : [];
    const pid = made ? (await s.api('/api/company/work')).projects.filter(p => p.name === 'Digital product 1').pop().id : (await s.api('/api/company/work', { do: 'project', name: 'Digital product 1', goal: GOAL, budgetUsd: String(st.left) })).project.id;
    for (const g of STAGES.filter(x => !only || only.includes(x.id))) {
      const a = Date.now(), r = await s.order(g.order(pid) + (g.id === 'research' && o.sites ? '\nThese sites answer from this computer, start with them; many others do not: ' + o.sites : '') + (o.note ? '\n\nFrom the Commander: ' + o.note : ''), dir, 'product-' + g.id); await quiet(s.ws);
      const ts = (await s.api('/api/company/work')).tasks.filter(t => t.projectId === pid);
      const row = { id: g.id, lead: o.lead, managers: o.managers, end: r.end, reply: r.reply, refused: r.refused, seconds: Math.round((Date.now() - a) / 1000), usd: costs(lines(path.join(s.ws, 'ledger.jsonl')), st.departmentOf, a).usd, tasks: ts.length, done: ts.filter(t => t.status === 'done').length };
      stages.push(row); save(o, 'stages', stages); console.log(g.id + ': ended ' + r.end + ', $' + row.usd + ', ' + row.done + ' of ' + row.tasks + ' tasks accepted so far');
      if (/^error|budget|cost/.test(r.end)) break;   // broken, or out of money: the later stages would only pretend
    }
    return finish(o, s.ws, await s.api('/api/company/work'), pid, st.departmentOf, t0, stages);
  } finally { await s.stop(); }
}
function finish(o, ws, v, pid, departmentOf, since, stages) {
  const p = v.projects.find(x => x.id === pid), tasks = v.tasks.filter(t => t.projectId === pid), dir = path.join(o.dir, 'product'), g = gradeProduct(dir, webText(ws).join('\n')), c = costs(lines(path.join(ws, 'ledger.jsonl')), departmentOf, since);
  const open = tasks.filter(t => t.status !== 'done' && t.status !== 'cancelled').length, done = tasks.filter(t => t.status === 'done').length;
  const passed = STAGES.every(g => (stages.filter(x => x.id === g.id).pop() || {}).end === 'done') && open === 0 && done > 0 && g.score === g.of && c.unpriced === 0;
  save(o, 'product', { passed, project: p && { id: p.id, status: p.status, decisions: p.decisions }, machine: g, costs: c, asks: v.approvals,
    tasks: tasks.map(t => ({ id: t.id, title: t.title, criteria: t.criteria, status: t.status, assignee: t.assignee, department: departmentOf(t.assignee), by: t.by, tries: t.tries, runs: t.runs, outputs: t.outputs, reviews: t.reviews })),
    files: FILES.filter(f => fs.existsSync(path.join(dir, f))).map(f => { const b = fs.readFileSync(path.join(dir, f)); return { file: f, bytes: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex') }; }) });
  console.log((passed ? 'PASSED' : 'NOT PASSED') + ': ' + g.score + ' of ' + g.of + ' machine checks, ' + done + ' of ' + tasks.length + ' tasks accepted, $' + c.usd);
  for (const k of Object.keys(g.checks)) if (!g.checks[k]) console.log('  failed: ' + k + (k.startsWith('every source') ? ' ' + g.unseen.join(' ') : ''));
  return passed ? 0 : 1;
}

async function main(argv) {
  const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; }, what = argv[0];
  if (!['check', 'compare', 'product'].includes(what) || !opt('dir')) { console.log('usage: company-live.mjs <check|compare|product> --from <workspace> --dir <folder> --limit <US dollars> [--go]'); return 2; }
  const o = { from: opt('from'), dir: path.resolve(opt('dir')), limit: Number(opt('limit', 0)), perRun: Number(opt('per-run', 1.5)), models: String(opt('models', 'gpt-6-luna,gpt-6-sol')).split(','), lead: opt('lead', 'gpt-6-sol'), staff: opt('staff', 'gpt-6-luna'), sites: opt('sites', ''), only: opt('only', ''), note: opt('note', ''), managers: opt('managers', opt('lead', 'gpt-6-sol')), seats: Object.fromEntries(String(opt('seats', '')).split(',').filter(Boolean).map(x => x.split('='))), base: opt('base', ''), proxy: argv.includes('--proxy') };
  if (!(o.limit > 0)) { console.log('Say what was approved: --limit <US dollars>.'); return 2; }
  if (what === 'compare' && argv.includes('--go')) return compare(o);
  if (what === 'product' && argv.includes('--go')) return product(o);
  const s = await station({ ...o, model: o.staff }, 'check');
  try { const st = await ready(s, o); console.log('READY: 170 agents. The station stops after $' + st.left.toFixed(2) + ' more; $' + st.spent.toFixed(4) + ' of $' + o.limit.toFixed(2) + ' is already spent. Nothing was sent to a model.'); } finally { await s.stop(); }
  return 0;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2)).then(c => { process.exitCode = c; }, e => { console.log('STOPPED: ' + e.message); process.exitCode = 1; });
