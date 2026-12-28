/* node test/company-work.test.js — projects, tasks, approvals and shared memory: what counts as done, who may say so, and what the host refuses. */
'use strict';
const A = require('./_assert.js');
const fs = require('fs'), os = require('os'), path = require('path');
const { makeWork, openWork } = require('../sidecar/company-work.js');
const { makeCompany } = require('../sidecar/company.js');
const { makeDomainStore } = require('../sidecar/domain-store.js');
const { makeCompanyWorkTool } = require('../sidecar/tools/builtin/company-work.js');

const ORG = { departments: [
  { id: 'build', en: 'Build', ar: 'البناء', manager: 'boss', members: ['boss', 'ann', 'bob'] },
  { id: 'sales', en: 'Sales', ar: 'المبيعات', manager: 'mercury', members: ['mercury', 'price'] } ] };
let clock = Date.UTC(2026, 5, 15, 12);
let chart = { departments: [] };
const company = makeCompany({ now: () => clock, newId: () => 'x', store: { load: () => ({ value: chart }), save: v => ({ value: (chart = v) }) }, books: { readAll: () => [], append() {} } });
company.setOrg(ORG);
const files = {}; let ledger = [], disk = {}, broken = false;
const open = () => makeWork({ now: () => clock, company, fileFacts: (a, p) => files[a + '/' + p] ? Object.assign({ path: p }, files[a + '/' + p]) : null,
  spendByRun: ids => ({ usd: ledger.filter(r => ids.has(r.runId)).reduce((n, r) => n + r.usd, 0), unpriced: 0 }),
  store: { load: () => ({ value: JSON.parse(JSON.stringify(disk)) }), save: v => { if (broken) throw new Error('disk full'); return { value: (disk = JSON.parse(JSON.stringify(v))) }; } } });
let w = open();
const no = (r, re, why) => A.ok(!r.ok && re.test(r.error), why + ' (' + (r.error || 'was allowed') + ')');
const ok = (r, why) => { A.ok(r.ok, why + (r.ok ? '' : ': ' + r.error)); return r; };

(async () => {
  // ---- who opens work ----
  no(w.createProject('ann', { name: 'x', goal: 'y' }), /manager opens/, 'a member opens no project');
  const p = ok(w.createProject('agent', { name: 'Shop', goal: 'sell one template', due: '2026-07-01', budgetUsd: 50 }), 'the lead opens a project').project;
  A.eq(p.budgetUsd, 0, 'an agent cannot give a project a budget');
  no(w.createProject('commander', { name: ' shop ', goal: 'again' }), /already has this name: P1/, 'the same project is not opened twice');
  no(w.updateProject('agent', { id: 'P1', budgetUsd: 5 }), /only the Commander/, 'nor raise it');
  no(w.updateProject('agent', { id: 'P1', status: 'paused' }), /only the Commander/, 'nor pause it');
  A.eq(w.viewProject(w.raw().projects[0]).percent, null, 'no tasks means no percentage, not zero or a hundred');
  no(w.createTask('agent', { projectId: 'P1', title: 'Draw' }), /criteria/, 'a task needs criteria');
  ok(w.createTask('agent', { projectId: 'P1', title: 'Draw', criteria: 'a file exists', assignee: 'ann' }), 'T2');
  ok(w.createTask('boss', { projectId: 'P1', title: 'Check', criteria: 'text report', assignee: 'bob', dependsOn: ['T2'], due: '2026-06-10' }), 'a manager adds a task for its own team');
  no(w.createTask('boss', { projectId: 'P1', title: 'Sell', criteria: 'c', assignee: 'price' }), /own department/, 'but not for another department');
  no(w.createTask('agent', { projectId: 'P1', title: 'draw', criteria: 'c' }), /exists already: T2/, 'no duplicate task');
  no(w.updateTask('agent', { id: 'T2', dependsOn: ['T3'] }), /circle/, 'no circular dependencies');
  no(w.updateTask('agent', { id: 'T2', status: 'done' }), /not typed/, 'nobody types "done"');

  // ---- dispatch, output, review ----
  A.ok(/waits for T2/.test(w.whyNot('T3', 'bob')), 'a dependency holds a task back');
  A.ok(/belongs to ann/.test(w.whyNot('T2', 'price')), 'a task goes to the agent it is assigned to');
  A.eq(w.whyNot('T2', 'ann') + w.whyNot('T2', 'boss'), '', 'or to that agent\'s manager');
  const sent = []; let work = async () => {};
  const team = w.forTeam({}, { runOnce: async o => { sent.push(o); await work(o); return { reason: 'final', outcome: 'succeeded' }; } });
  A.eq(team.taskGate('T2', 'ann'), '', 'the gate of a dispatch is the same rule');
  await team.runOnce({ agentId: 'ann', runId: 'r1', taskId: 'T2' });
  A.eq(w.taskOf('T2').status + w.taskOf('T2').runs[0].outcome, 'todosucceeded', 'a run that says it finished and hands in nothing leaves the task undone');
  files['ann/a.txt'] = { sha256: 'aa', bytes: 3 };
  work = async o => { no(w.submit('ann', { id: 'T2', path: 'none.txt' }, o), /no such file/, 'a file that is not there is refused'); ok(w.submit('ann', { id: 'T2', path: 'a.txt' }, o), 'a real one is taken'); };
  await team.runOnce({ agentId: 'ann', runId: 'r2', taskId: 'T2' });
  A.eq(w.taskOf('T2').status, 'review', 'an output waits for review');
  A.eq(w.view().projects[0].percent, 0, 'and counts for nothing yet');
  no(w.review('ann', { id: 'T2', verdict: 'accept', reason: 'great' }), /own work/, 'nobody accepts their own work');
  no(w.review('mercury', { id: 'T2', verdict: 'accept', reason: 'great' }), /maker's manager/, 'another department\'s manager does not either');
  no(w.review('boss', { id: 'T2', verdict: 'reject' }), /what must change/, 'a rejection says why');
  ok(w.review('boss', { id: 'T2', verdict: 'reject', reason: 'no colour' }), 'rejected');
  A.ok(w.brief('ann', 'T2').includes('Version 1 was rejected: no colour'), 'the next run is told why');
  await team.runOnce({ agentId: 'ann', runId: 'r3', taskId: 'T2' });
  files['ann/a.txt'].sha256 = 'bb';
  no(w.review('boss', { id: 'T2', verdict: 'accept', reason: 'ok' }), /changed after/, 'a file changed after it was handed in cannot be accepted');
  files['ann/a.txt'].sha256 = 'aa';
  ok(w.review('boss', { id: 'T2', verdict: 'accept', reason: 'opened it' }), 'accepted');
  A.eq(w.taskOf('T2').outputs.map(o => o.version).join(), '1,2', 'versions are kept');
  A.eq(w.view().projects[0].percent, 50, 'progress is accepted tasks over tasks');
  A.eq(w.view().tasks.find(t => t.id === 'T3').late, true, 'a task past its day is late');
  no(w.updateProject('agent', { id: 'P1', status: 'done' }), /T3 still open/, 'a project with open tasks is not done');

  // ---- pause, budget, tries ----
  ok(w.updateProject('commander', { id: 'P1', status: 'paused' }), 'the Commander pauses'); A.ok(/paused/.test(w.whyNot('T3', 'bob')), 'and nothing starts');
  ok(w.updateProject('commander', { id: 'P1', status: 'active', budgetUsd: 2 }), 'resumed with a budget');
  ledger = [{ runId: 'r2', usd: 1.5 }, { runId: 'other', usd: 90 }];
  work = async () => {}; await team.runOnce({ agentId: 'bob', runId: 'r4', taskId: 'T3', maxCostUsd: 5 });
  A.eq(sent[sent.length - 1].maxCostUsd, 0.5, 'a run may spend what is left of the project\'s budget and no more');
  ledger.push({ runId: 'r4', usd: 0.6 }); A.ok(/used its model budget/.test(w.whyNot('T3', 'bob')), 'a spent budget stops the next one');
  const before = sent.length; A.ok(/NOT RUN/.test((await team.runOnce({ agentId: 'bob', runId: 'r5', taskId: 'T3' })).text) && sent.length === before, 'also when the gate was passed before the money ran out');
  ok(w.updateProject('commander', { id: 'P1', budgetUsd: '' }), 'no budget');
  for (let i = 0; i < 4; i++) await team.runOnce({ agentId: 'bob', runId: 't' + i, taskId: 'T3' });
  A.ok(/tried 5 times/.test(w.whyNot('T3', 'bob')), 'five fruitless tries stop the loop');
  no(w.updateTask('agent', { id: 'T3', status: 'todo' }), /only the Commander/, 'an agent cannot restart the count'); ok(w.updateTask('commander', { id: 'T3', status: 'todo' }), 'the Commander can');

  // ---- a manager's task: its team helps; a crash in the middle ----
  ok(w.updateTask('agent', { id: 'T3', assignee: 'boss' }), 'moved'); ok(w.begin('T3', { runId: 'm1', agentId: 'boss' }), 'on it');
  await w.forTeam({ taskId: 'T3' }, { runOnce: async o => { sent.push(o); return {}; } }).runOnce({ agentId: 'ann', runId: 'h1' });
  A.ok(w.taskOf('T3').status === 'doing' && w.taskOf('T3').runs.some(r => r.runId === 'h1' && r.helper) && sent[sent.length - 1].taskId === 'T3', 'a helper\'s run is counted on the task and does not end it');
  w = open(); A.eq(w.taskOf('T3').status, 'todo', 'after a restart nobody is shown working'); A.eq(w.taskOf('T3').runs.find(r => r.runId === 'm1').outcome, 'interrupted', 'and the run is recorded as interrupted');
  broken = true; A.throws(() => w.addDecision('agent', { projectId: 'P1', text: 'lost' }), 'an unsaved change throws'); broken = false; A.eq(w.raw().projects[0].decisions.length, 0, 'and is not kept in memory');

  // ---- approvals ----
  no(w.ask('ann', { kind: 'spend', title: 'Ads', detail: 'run ads' }), /exact amount/, 'money needs an amount');
  no(w.ask('ann', { kind: 'legal_or_financial', title: 'Change the payout account', detail: 'x' }), /Commander alone/, 'bank details cannot even be asked for');
  const a = ok(w.ask('ann', { kind: 'publish', title: 'Publish the post', detail: 'one post on the page', tool: 'social.post' }), 'asked').approval;
  A.ok(w.ask('ann', { kind: 'publish', title: 'publish the post', detail: 'again' }).already, 'the same request is not made twice');
  const mcp = (name, scope) => ({ name, scope: scope || 'write', capability: 'mcp:x' }), call = (tool, args, bypass, agentId) => w.outward({ agentId: agentId || 'ann', runId: 'r9', tool, args, bypass });
  A.eq(call(mcp('social.post'), {}, false), null, 'with approvals on, the station\'s own card decides');
  A.ok(/NEEDS THE COMMANDER/.test(call(mcp('social.post'), {}, true)), 'on Full Access a waiting request lets nothing through');
  no(w.answer({ id: a.id, verdict: 'reject' }), /why/, 'a refusal says why'); ok(w.answer({ id: a.id, verdict: 'approve' }), 'approved');
  A.ok(call(mcp('social.post'), {}, true, 'bob') !== null, 'an approval is for the agent that asked');
  A.eq(call(mcp('social_post'), {}, true), null, 'it lets one call through'); A.ok(call(mcp('social.post'), {}, true) !== null, 'and only one');
  A.eq(call(mcp('social.list', 'read'), {}, true), null, 'reading is free');
  A.ok(/REFUSED/.test(call(mcp('stripe.create_payout'), {}, false)), 'a payout is refused on every setting');
  A.ok(/REFUSED/.test(call({ name: 'web_request', scope: 'write', capability: 'web' }, { method: 'POST', url: 'https://api.stripe.com/v1/transfers' }, false)), 'by its address too');
  A.eq(call(mcp('stripe.create_payout'), {}, true, 'stranger'), null, 'an agent outside the company follows the station\'s own rules');

  // ---- shared memory ----
  A.eq(ok(w.addNote('boss', { scope: 'build', text: 'We ship on Mondays' }), 'n').note.status, 'live', 'a manager\'s note is shared');
  const n = ok(w.addNote('ann', { scope: 'build', text: 'Bob is allergic' }), 'n').note; A.eq(n.status, 'waiting', 'a member\'s waits');
  A.eq(w.addNote('boss', { scope: 'build', text: 'From a page', taintedBy: 'web.fetch' }).note.status, 'waiting', 'so does one from a run that read outside content');
  no(w.addNote('ann', { scope: 'sales', text: 'hi' }), /own department/, 'not into another department');
  A.ok(w.brief('bob').includes('We ship on Mondays') && !w.brief('bob').includes('allergic') && !w.brief('bob').includes('From a page'), 'a run is told what is shared, not what waits');
  A.eq(w.brief('price'), '', 'and another department is not told'); ok(w.judgeNote({ id: n.id, status: 'live' }), 'j'); A.ok(w.brief('bob').includes('allergic'), 'until the Commander lets it');

  // ---- meetings and expected money ----
  no(w.meet('agent', { projectId: 'P1', participants: ['ann', 'price'], summary: 's' }), /price/, 'an agent that never worked on it did not attend');
  ok(w.meet('agent', { projectId: 'P1', participants: ['ann', 'boss'], summary: 'agreed the colours' }), 'met');
  no(w.expect({ amount: '100', currency: 'AED', label: 'x' }), /date/, 'an expectation has a date'); ok(w.expect({ amount: '100', currency: 'AED', label: 'deal', date: '2026-08-01' }), 'e');

  // ---- the tool ----
  let taint = ''; const tool = (agentId, extra) => makeCompanyWorkTool(Object.assign({ work: w, run: { agentId, runId: 'z1' }, taint: () => taint }, extra)).companyWorkTool;
  A.ok(/P1 Shop \[active\] 1\/2 accepted/.test((await tool('ann').run({ action: 'list' })).content), 'the list says what is accepted');
  A.ok((await tool('ann', { guest: true }).run({ action: 'task', projectId: 'P1', title: 'q', criteria: 'c' })).isError, 'a run from outside the station adds nothing');
  taint = 'web.fetch'; await tool('agent').run({ action: 'task', projectId: 'P1', title: 'From a page', criteria: 'c', assignee: 'ann' }); taint = '';
  A.ok(/web\.fetch/.test((await tool('boss').run({ action: 'list' })).taintedBy), 'who reads text from a run that read outside content inherits that');
  const last = w.raw().tasks[w.raw().tasks.length - 1]; A.ok(!w.brief('ann', last.id).includes('From a page'), 'and it is never put in a system note');

  // ---- the real store and the real file check ----
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cw-')); fs.mkdirSync(path.join(dir, 'ann')); fs.writeFileSync(path.join(dir, 'ann', 'out.txt'), 'hello'); fs.writeFileSync(path.join(dir, 'secret'), 'no'); fs.symlinkSync(path.join(dir, 'secret'), path.join(dir, 'ann', 'link'));
  const real = () => openWork({ fs, path, dir, company, now: () => clock, ledger: () => [], onIssue() {}, makeDomainStore, writeDurable: (d, f, t) => fs.writeFileSync(f, t) });
  let r = real(); r.createProject('agent', { name: 'R', goal: 'g' }); r.createTask('agent', { projectId: 'P1', title: 't', criteria: 'c', assignee: 'ann' });
  no(r.submit('ann', { id: 'T2', path: '../secret' }), /no such file/, 'a path outside the workspace is refused'); no(r.submit('ann', { id: 'T2', path: 'link' }), /no such file/, 'so is a link out of it');
  ok(r.submit('ann', { id: 'T2', path: 'out.txt' }), 'the file'); r = real();
  A.eq(r.taskOf('T2').outputs[0].bytes + r.taskOf('T2').status, '5review', 'it is all there after a restart');
  A.report('company-work');
})().catch(e => { console.error(e); process.exit(1); });
