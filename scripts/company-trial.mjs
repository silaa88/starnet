#!/usr/bin/env node
/* The company's first paid trial, on a station that is already running and already holds the key (SETTINGS > AI & MODELS).
   It never sees, asks for or prints a key. Without --go it only checks that the trial is safe to start, and spends nothing.

     STARNET_TRIAL_TOKEN=<station token> node scripts/company-trial.mjs --limit 5 [--url http://127.0.0.1:8787] [--model gpt-5.6-luna] [--go]

   --limit is what the Commander approved, in US dollars. The trial refuses to start unless the station's own GLOBAL and PER RUN spending
   limits already stop it at or below that amount: the station enforces the money, this script only checks that it will. */
import { pathToFileURL } from 'node:url';

/* what stands in the way; pure, over GET /api/budget/status */
export function blockers(status, limit) {
  const out = [], s = status || {}, caps = s.caps || {}, spent = Number(s.global && s.global.usd) || 0, books = s.accounting || {};
  if (!(limit > 0)) return ['Say what was approved: --limit <US dollars>.'];
  if (books.complete !== true || books.durable !== true) out.push('The spending record could not be read in full, so a limit cannot be relied on.');
  if (!(caps.global > 0)) out.push('No GLOBAL spending limit is set (SETTINGS > USAGE).');
  else if (caps.global - spent > limit + 1e-9) out.push('The GLOBAL limit leaves $' + (caps.global - spent).toFixed(2) + ' to spend, more than the $' + limit.toFixed(2) + ' approved.');
  else if (caps.global - spent <= 0) out.push('The GLOBAL limit is already used up.');
  if (!(caps.perRun > 0)) out.push('No PER RUN spending limit is set (SETTINGS > USAGE).');
  else if (caps.perRun > limit) out.push('The PER RUN limit is higher than the amount approved.');
  return out;
}
/* what the records say afterwards; pure, over GET /api/company/work before and after */
export function verdict(before, after) {
  const had = new Set((before.tasks || []).map(t => t.id)), tasks = (after.tasks || []).filter(t => !had.has(t.id));
  const done = tasks.filter(t => t.status === 'done');
  return { tasks: tasks.map(t => t.id + ' ' + t.status + ' ' + t.title), made: tasks.length, done: done.length, passed: done.length > 0 };
}
export const ORDER = 'This is a small trial of the company with a real model. Open one project named "Trial: one-page study". Give it one task for a member of the '
  + 'Research department: write study.md, one page on what a small shop should prepare before selling online, from general knowledge, with every guess marked as a guess. '
  + 'Hand it to that person, read what comes back, and accept it only if the file exists and meets the task; otherwise reject it once with the reason. '
  + 'Do not use the web, send anything, publish anything or buy anything. End by saying what was made and what was not.';

async function main(argv) {
  const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; };
  const url = String(opt('url', 'http://127.0.0.1:8787')).replace(/\/$/, ''), limit = Number(opt('limit', 0)), model = opt('model', 'gpt-5.6-luna'), provider = opt('provider', 'openai');
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) throw new Error('The trial only talks to a station on this machine.');
  const H = { 'x-starnet-token': process.env.STARNET_TRIAL_TOKEN || '', 'content-type': 'application/json', Origin: url };
  const get = async p => { const r = await fetch(url + p, { headers: H }); if (!r.ok) throw new Error(p + ' answered ' + r.status); return r.json(); };
  const money = await get('/api/budget/status'), no = blockers(money, limit);
  const people = ((await get('/api/company')).departments || []).reduce((n, d) => n + d.members.length, 0);
  if (people < 2) no.push('The company is not set up on this station (COMPANY > SETUP).');
  if (no.length) { console.log('NOT READY\n- ' + no.join('\n- ')); return 2; }
  console.log('READY: the station stops at $' + money.caps.global.toFixed(2) + ' in total and $' + money.caps.perRun.toFixed(2) + ' a run. Company: ' + people + ' members. Model: ' + model);
  if (!argv.includes('--go')) { console.log('Nothing was sent. Add --go to start.'); return 0; }
  const before = await get('/api/company/work');
  const r = await fetch(url + '/api/run', { method: 'POST', headers: H, body: JSON.stringify({ agentId: 'agent', isTask: true, provider, model, messages: [{ role: 'user', content: ORDER }] }) });
  const said = await r.text(); if (!r.ok) { console.log('The run was refused: ' + r.status + ' ' + said.slice(0, 300)); return 1; }
  const v = verdict(before, await get('/api/company/work')), after = await get('/api/budget/status');
  console.log((v.passed ? 'PASSED' : 'NOT PASSED') + ': ' + v.done + ' of ' + v.made + ' tasks accepted\n' + v.tasks.join('\n'));
  console.log('Spent, by the station\'s own record: $' + (((after.global && after.global.usd) || 0) - ((money.global && money.global.usd) || 0)).toFixed(4));
  return v.passed ? 0 : 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2)).then(c => { process.exitCode = c; }, e => { console.log('STOPPED: ' + e.message); process.exitCode = 1; });
