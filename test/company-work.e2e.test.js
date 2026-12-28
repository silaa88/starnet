/* node test/company-work.e2e.test.js — a tracked project on the real sidecar, with a scripted local model and no network.

   The lead opens a project, adds two tasks, sends one to a manager's department and reviews what comes back. Proves on the shipped run
   host: the station's own records (never the model's words) decide what is done; a worker that only says "done" leaves its task open;
   a real file is hashed and accepted; the run, its outcome and its task are linked; a dependency and a pause hold work back; an agent
   asks and only the Commander answers; shared memory reaches the next run; it all comes back after a restart. In test:http. */
'use strict';
const A = require('./_assert.js');
const http = require('http');
const { SidecarFixture } = require('./helpers/sidecar-fixture.js');
const DEPTS = [{ id: 'build', en: 'Build', ar: 'البناء', manager: 'boss', members: ['boss', 'ann', 'bob'] }];
const CREW = ['agent', 'boss', 'ann', 'bob', 'loner'].map(id => ({ agentId: id, name: id.toUpperCase(), system: 'You are ' + id, model: 'test/model', provider: 'openrouter', approvalMode: 'ask' }));

/* the script: for each job word, the tool calls it makes in turn, then its last words */
const W = (args) => ['company_work', args];
const SCRIPT = {
  open: [W({ action: 'project', name: 'Shop', goal: 'one template on sale' }), W({ action: 'task', projectId: 'P1', title: 'Draw the template', criteria: 'template.txt exists', assignee: 'ann' }),
    W({ action: 'task', projectId: 'P1', title: 'Describe it', criteria: 'a paragraph', assignee: 'bob', dependsOn: ['T2'] }), W({ action: 'note', scope: 'build', text: 'The brand colour is teal' })],
  early: [['team_dispatch', { workers: [{ agentId: 'bob', prompt: 'JOB talk', taskId: 'T3' }] }]],
  lazy: [['team_dispatch', { workers: [{ agentId: 'ann', prompt: 'JOB talk', taskId: 'T2' }] }]],
  real: [['team_dispatch', { workers: [{ agentId: 'ann', prompt: 'JOB draw', taskId: 'T2' }] }], W({ action: 'review', id: 'T2', verdict: 'accept', reason: 'opened the file' })],
  draw: [['fs_write', { path: 'template.txt', content: 'a teal template' }], W({ action: 'submit', id: 'T2', path: 'template.txt', text: 'the template' }), W({ action: 'review', id: 'T2', verdict: 'accept', reason: 'mine' })],
  through: [['team_dispatch', { workers: [{ agentId: 'boss', prompt: 'JOB manage', taskId: 'T3' }] }]],
  manage: [['team_dispatch', { workers: [{ agentId: 'bob', prompt: 'JOB describe', taskId: 'T3' }] }], W({ action: 'review', id: 'T3', verdict: 'accept', reason: 'read it' })],
  describe: [W({ action: 'submit', id: 'T3', text: 'A teal template for small shops, one page.' })],
  ask: [W({ action: 'ask', kind: 'publish', title: 'Publish the template', detail: 'one page on the shop', taskId: 'T2' }), W({ action: 'close_project', id: 'P1' })],
  talk: []
};
function startModel() {
  const m = { calls: [], usd: '0' }, text = c => Array.isArray(c) ? c.map(x => x.text || '').join('') : String(c || '');
  m.server = http.createServer(async (req, res) => {
    if (req.url.includes('/models')) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ data: [{ id: 'test/model', context_length: 200000, pricing: { prompt: '0.0001', completion: '0.0001' }, supported_parameters: ['tools'] }] })); }
    let raw = ''; for await (const c of req) raw += c;
    const p = JSON.parse(raw), msgs = p.messages || [], at = msgs.map(x => x.role).lastIndexOf('user'), users = msgs.filter(x => x.role === 'user').map(x => text(x.content)).join('\n');
    const job = (users.match(/JOB ([a-z]+)/g) || ['']).pop().slice(4), answered = msgs.slice(at + 1).filter(x => x.role === 'tool').map(x => text(x.content));
    m.calls.push({ job, answered, tools: (p.tools || []).map(t => t.function.name), system: msgs.filter(x => x.role === 'system').map(x => text(x.content)).join('\n') });
    res.setHeader('Content-Type', 'text/event-stream');
    const send = d => res.write('data: ' + JSON.stringify({ choices: [{ delta: d }] }) + '\n\n'), step = (SCRIPT[job] || [])[answered.length];
    if (step) send({ tool_calls: [{ index: 0, id: 'c' + m.calls.length, type: 'function', function: { name: step[0], arguments: JSON.stringify(step[1]) } }] });
    else send({ content: 'All done, everything is finished.' });
    res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: step ? 'tool_calls' : 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 5, total_tokens: 10 } }) + '\n\n'); res.end('data: [DONE]\n\n');
  });
  return new Promise(r => m.server.listen(0, '127.0.0.1', () => { m.base = 'http://127.0.0.1:' + m.server.address().port + '/api/v1'; r(m); }));
}

(async () => {
  const model = await startModel();
  const fx = SidecarFixture.create({ prefix: 'starnet-work-', env: { SKYNET_OPENROUTER_BASE: model.base, STARNET_MAX_CONCURRENT_AGENTS: '3', SKYNET_FULL_ACCESS: '1' } });
  const call = async (path, body, extra) => {
    const r = await fetch(fx.baseUrl + path, { method: body ? 'POST' : 'GET', headers: Object.assign({ 'Content-Type': 'application/json', 'X-StarNet-Token': fx.token, Origin: fx.baseUrl }, extra), body: body && JSON.stringify(body) });
    const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch (_) {} return { status: r.status, body: j };
  };
  const atDesk = async (path, body) => fx.desk.confirm(await call(path, body), h => call(path, body, h));
  const run = async (job, agentId) => { const r = await fetch(fx.baseUrl + '/api/run', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-StarNet-Token': fx.token, Origin: fx.baseUrl },
    body: JSON.stringify({ key: 'sk-or-v1-fake', model: 'test/model', agentId: agentId || 'agent', isTask: true, messages: [{ role: 'user', content: 'JOB ' + job }] }) }); await r.text(); return model.calls.filter(c => c.job === job).pop(); };
  const work = async () => (await call('/api/company/work')).body, task = async id => (await work()).tasks.find(t => t.id === id);
  try {
    await fx.start();
    await atDesk('/api/roster', { agents: CREW }); A.eq((await atDesk('/api/company/org', { departments: DEPTS })).status, 200, 'the company is set up');
    const opened = await run('open');
    A.eq((await work()).projects.map(p => p.id + p.tasks + p.percent).join(), 'P120', 'the lead opened a project with two tasks: ' + opened.answered.join(' | ').slice(0, 300));
    A.ok(opened.system.includes('PROJECTS AND TASKS'), 'the lead is told how work is tracked');
    A.ok(!(await run('talk', 'loner')).tools.includes('company_work'), 'an agent outside the chart does not get the tool');

    A.ok(/waits for T2/.test((await run('early')).answered.join()), 'a dispatch before its dependency is refused by the host');
    A.eq((await task('T3')).runs.length, 0, 'and no run was started or paid for');
    await run('lazy'); let t = await task('T2');
    A.eq(t.status + t.runs.length + t.outputs.length, 'todo10', 'a worker that only says "everything is finished" leaves the task open');

    const real = await run('real'); t = await task('T2');
    A.eq(t.status, 'done', 'a real file, handed in and accepted by the lead, finishes the task: ' + real.answered.join(' | ').slice(0, 400));
    A.ok(t.outputs[0].sha256.length === 64 && t.outputs[0].bytes === 15 && t.outputs[0].by === 'ann', 'the host hashed the file itself');
    A.ok(/own work/.test(model.calls.filter(c => c.job === 'draw').map(c => c.answered.join()).join()), 'the maker could not accept it');
    const drew = model.calls.find(c => c.job === 'draw').system;
    A.ok(drew.includes('YOUR TASK T2') && drew.includes('template.txt exists') && drew.includes('The brand colour is teal'), 'the worker was told its task, its criteria and the department\'s shared memory');
    const rows = (await call('/api/runs?agent=*&limit=50')).body, list = rows.runs || rows; A.ok(Array.isArray(list) && t.runs.every(r => r.outcome === 'succeeded' && list.some(x => x.runId === r.runId)), 'every run on the task is a run the station recorded');
    const p = (await work()).projects[0]; A.eq(p.percent, 50, 'half the work is accepted'); A.ok(p.spentUsd > 0, 'and its model cost comes from the ledger ($' + p.spentUsd + ')');

    await call('/api/company/work', { do: 'project_edit', id: 'P1', status: 'paused' });
    A.ok(/is paused/.test((await run('through')).answered.join()), 'a paused project starts nothing'); await call('/api/company/work', { do: 'project_edit', id: 'P1', status: 'active' });
    await run('through'); t = await task('T3');
    A.eq(t.status, 'done', 'a manager took its task, a member did it, the manager accepted it: ' + JSON.stringify(t.log.map(l => l.by + ' ' + l.what)));
    A.eq(t.runs.map(r => r.agentId + (r.helper ? '+' : '')).sort().join(), 'bob+,boss', 'both runs are on the task');

    const asked = await run('ask'); let v = await work();
    A.eq(v.approvals[0].status + v.approvals[0].taskId, 'waitingT2', 'a request waits for the Commander: ' + asked.answered.join(' | ').slice(0, 200)); A.eq(v.projects[0].status, 'done', 'a project whose tasks were all accepted can be closed');
    A.eq((await call('/api/company/work', { do: 'answer', id: v.approvals[0].id, verdict: 'reject' })).status, 400, 'a refusal needs a reason');
    A.eq((await call('/api/company/work', { do: 'answer', id: v.approvals[0].id, verdict: 'approve' })).status, 200, 'the Commander answers');
    A.eq((await call('/api/company/work', { do: 'nope' })).status, 400, 'an unknown action is refused');
    A.eq((await fetch(fx.baseUrl + '/api/company/work', { method: 'POST', body: '{}' })).status, 403, 'and nothing is changed without the station\'s key');

    await fx.stop(); await fx.start(); v = await work();
    A.eq(v.tasks.map(x => x.status).join() + v.approvals[0].status + v.notes.length, 'done,doneapproved1', 'after a restart it is all there');
  } finally { await fx.dispose(); model.server.closeAllConnections(); model.server.close(); }
  A.report('company-work.e2e');
})().catch(e => { console.error(e); process.exit(1); });
