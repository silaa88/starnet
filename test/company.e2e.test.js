/* node test/company.e2e.test.js — a company at work on the real sidecar, with a scripted local model and no network.

   The lead sends one job to three department managers at a cap of three agents, and every manager hands work to its team.
   Proves on the shipped run host: a manager holds team.dispatch and its members do not; a manager cannot reach another
   department; managers holding every slot do not starve their own teams; the cap is never passed; urgent work goes first; the
   station names the real task of each agent at work; the approval card still comes, for a manager too; E-STOP stops both
   levels; the chart and the books come back after a restart. In test:http (it boots a station). */
'use strict';
const A = require('./_assert.js');
const http = require('http');
const { SidecarFixture } = require('./helpers/sidecar-fixture.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const DEPTS = ['alpha', 'beta', 'gamma'].map(id => ({ id, en: id.toUpperCase(), ar: 'قسم ' + id, manager: id + '-boss', members: ['boss', 'one', 'two', 'three'].map(m => id + '-' + m) }));
const CREW = [{ agentId: 'agent', name: 'ATLAS' }].concat(DEPTS.flatMap(d => d.members.map(id => ({ agentId: id, name: id.toUpperCase(), role: 'test ' + id }))))
  .map(a => Object.assign({ system: 'You are ' + a.name, model: 'test/model', provider: 'openrouter', approvalMode: 'ask', executionProfile: 'trusted-project' }, a));

function startModel() {
  const m = { calls: [], live: 0, peak: 0, memberMs: 120, priorities: {}, order: [] };
  const text = c => Array.isArray(c) ? c.map(x => x.text || '').join('') : String(c || '');
  m.server = http.createServer(async (req, res) => {
    if (req.url.includes('/models')) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ data: [{ id: 'test/model', context_length: 200000, pricing: { prompt: '0', completion: '0' }, supported_parameters: ['tools'] }] })); }
    let raw = ''; for await (const c of req) raw += c;
    const p = JSON.parse(raw), msgs = p.messages || [], at = msgs.map(x => x.role).lastIndexOf('user'), ask = text((msgs[at] || {}).content);
    const tools = (p.tools || []).map(t => t.function.name), answered = msgs.slice(at + 1).filter(x => x.role === 'tool').map(x => text(x.content));
    const job = (ask.match(/JOB (lead|[a-z]+-[a-z]+)/g) || ['']).pop().slice(4);   // the last one: a worker's message opens with the lead's context
    const system = msgs.filter(x => x.role === 'system').map(x => text(x.content)).join('\n');
    m.calls.push({ job, tools, answered, system });
    res.setHeader('Content-Type', 'text/event-stream');
    const send = d => res.write('data: ' + JSON.stringify({ choices: [{ delta: d }] }) + '\n\n');
    const dispatch = args => send({ tool_calls: [{ index: 0, id: 'c' + m.calls.length, type: 'function', function: { name: 'team_dispatch', arguments: JSON.stringify(args) } }] });
    m.live++; m.peak = Math.max(m.peak, m.live);
    let open = true; const shut = () => { if (open) { open = false; m.live--; } }; res.on('close', shut);
    if (job === 'lead' && !answered.length) dispatch({ parallel: true, workers: DEPTS.map(d => ({ agentId: d.manager, prompt: 'JOB ' + d.manager, priority: m.priorities[d.id] })) });
    else if (/-boss$/.test(job) && tools.includes('team_dispatch') && !answered.length) {
      const d = DEPTS.find(x => x.manager === job);
      dispatch({ parallel: true, workers: d.members.slice(1).map(id => ({ agentId: id, prompt: 'JOB ' + id })).concat(job === 'alpha-boss' ? [{ agentId: 'beta-one', prompt: 'JOB beta-one' }] : []) });
    } else { if (job && !answered.length) { m.order.push(job); await sleep(m.memberMs); } send({ content: 'RESULT ' + (job || 'none') }); }
    res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 5, total_tokens: 10 } }) + '\n\n');
    shut(); res.end('data: [DONE]\n\n');
  });
  return new Promise(r => m.server.listen(0, '127.0.0.1', () => { m.base = 'http://127.0.0.1:' + m.server.address().port + '/api/v1'; r(m); }));
}

(async () => {
  const model = await startModel();
  const fx = SidecarFixture.create({ prefix: 'starnet-company-', env: { SKYNET_OPENROUTER_BASE: model.base, STARNET_MAX_CONCURRENT_AGENTS: '3', SKYNET_FULL_ACCESS: '1' } });
  const call = async (path, body, extra) => {
    const r = await fetch(fx.baseUrl + path, { method: body ? 'POST' : 'GET', headers: Object.assign({ 'Content-Type': 'application/json', 'X-StarNet-Token': fx.token, Origin: fx.baseUrl }, extra), body: body && JSON.stringify(body) });
    const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch (_) {} return { status: r.status, body: j };
  };
  const atDesk = async (path, body) => fx.desk.confirm(await call(path, body), h => call(path, body, h));
  // onEvent sees every event; it may answer a permission card
  async function lead(prompt, onEvent) {
    const res = await fetch(fx.baseUrl + '/api/run', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-StarNet-Token': fx.token, Origin: fx.baseUrl },
      body: JSON.stringify({ key: 'sk-or-v1-fake', model: 'test/model', agentId: 'agent', isTask: true, messages: [{ role: 'user', content: prompt }] }) });
    const events = [], dec = new TextDecoder(); let buf = '';
    for await (const chunk of res.body) {
      buf += dec.decode(chunk, { stream: true }); let nl;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const l = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1); if (!l) continue;
        try { const e = JSON.parse(l); events.push(e); if (onEvent) onEvent(e); } catch (_) {}
      }
    }
    return events;
  }
  try {
    await fx.start();
    A.eq((await atDesk('/api/roster', { agents: CREW })).status, 200, 'the crew is aboard');
    const first = await call('/api/company/org', { departments: DEPTS });
    A.eq(first.body.code, 'desk_confirm_required', 'the page key alone cannot say who may delegate');
    A.eq((await fx.desk.confirm(first, h => call('/api/company/org', { departments: DEPTS }, h))).status, 200, 'confirmed at the desk, the chart is saved');
    const calm = DEPTS.map(d => Object.assign({}, d, { priority: d.id === 'gamma' ? 'low' : 'normal' }));
    A.eq((await call('/api/company/org', { departments: calm })).status, 200, 'a priority alone needs no confirmation');

    // ---- one job through three departments at a cap of three ----
    let named = false, overCap = false, polling = true;
    const watch = (async () => { while (polling) { const s = (await call('/api/company')).body; if (s.active > s.max) overCap = true; if ((s.working || []).some(w => w.agentId === 'alpha-one' && w.task === 'JOB alpha-one' && w.delegatedBy === 'alpha-boss')) named = true; await sleep(20); } })();
    const t0 = Date.now(); await lead('JOB lead'); polling = false; await watch;
    const members = DEPTS.flatMap(d => d.members.slice(1));
    A.eq(members.filter(id => !model.order.includes(id)).join(), '', 'every member did its part (' + (Date.now() - t0) + ' ms)');
    A.eq(model.order.filter(id => id === 'beta-one').length, 1, 'beta-one worked for its own manager only');
    const bossSaw = model.calls.filter(c => c.job === 'alpha-boss' && c.answered.length).map(c => c.answered.join()).join();
    A.ok(bossSaw.includes('not in your department'), 'a manager that names another department\'s agent is told no');
    A.ok(model.calls.filter(c => c.job === 'alpha-boss').every(c => c.tools.includes('team_dispatch') && !c.tools.includes('team_spawn') && !c.tools.includes('team_summon')), 'a manager holds dispatch and nothing else of the lead\'s kit');
    A.ok(model.calls.filter(c => members.includes(c.job)).every(c => !c.tools.includes('team_dispatch')), 'no member can delegate, on Full Access either');
    A.ok(model.calls.find(c => c.job === 'lead').system.includes('alpha-boss (ALPHA-BOSS, manager) — team: ALPHA-ONE'), 'the lead is briefed by department');
    A.ok(model.calls.find(c => c.job === 'alpha-boss').system.includes('You manage ALPHA'), 'a manager is told its team');
    A.ok(!overCap && model.peak <= 3, 'never more than three at work (peak ' + model.peak + ')');
    A.ok(named, 'the station names the real task of an agent at work, and who sent it');
    A.eq((await call('/api/company')).body.working.length, 0, 'and nobody is shown working once the job is over');
    const rep = (await call('/api/company/report?days=1')).body, alpha = rep.departments.find(d => d.id === 'alpha');
    A.eq(alpha.runs + ' ' + alpha.finished + ' ' + rep.other.runs, '4 4 1', 'the report counts the real runs of a department; the lead, in no department here, is on the other line');
    A.eq(rep.departments.find(d => d.id === 'beta').runs, 4, 'a refused hand-off is no run');

    // ---- urgent first ----
    model.order.length = 0; model.priorities = { gamma: 'urgent' };
    await lead('JOB lead');
    const pos = id => model.order.indexOf(id);
    A.ok(Math.max(pos('gamma-one'), pos('gamma-two')) < Math.max(...['alpha', 'beta'].flatMap(d => ['one', 'two', 'three'].map(m => pos(d + '-' + m)))), 'the urgent department is not last: ' + model.order.join(' '));

    // ---- E-STOP reaches both levels ----
    model.memberMs = 15000; model.order.length = 0;
    const stopped = lead('JOB lead');
    for (let i = 0; i < 200 && !model.order.some(id => members.includes(id)); i++) await sleep(25);
    A.ok(model.order.some(id => members.includes(id)), 'members are at work');
    const h0 = Date.now(); A.eq((await call('/api/halt', {})).status, 200, 'E-STOP');
    await stopped; for (let i = 0; i < 80 && model.live; i++) await sleep(25);
    A.eq(model.live, 0, 'every level stopped (' + (Date.now() - h0) + ' ms)');
    const after = (await call('/api/company')).body;
    A.eq(after.working.length + after.waiting.length + after.active, 0, 'nobody works, waits or holds a slot');
    model.memberMs = 50;

    // ---- the books and the chart outlive the process; without Full Access every hand-off still asks ----
    A.eq((await call('/api/company/books', { kind: 'revenue', amount: '10', currency: 'AED', date: '2026-01-02', departmentId: 'alpha' })).status, 400, 'revenue without a reference is refused');
    A.eq((await call('/api/company/books', { kind: 'revenue', amount: '10', currency: 'AED', date: '2026-01-02', departmentId: 'alpha', reference: 'INV-1' })).status, 200, 'with one it is kept');
    await fx.stop(); await fx.start({ SKYNET_FULL_ACCESS: '0' });
    A.eq((await call('/api/company')).body.departments.length, 3, 'the chart is back after a restart');
    A.eq((await call('/api/company/report')).body.total.money.AED.revenue, 10000, 'and so is the money');
    const asked = []; model.order.length = 0;
    let leadRun = '';
    await lead('JOB lead', e => {
      const p = e.payload || {}; if (!leadRun && p.runId) leadRun = p.runId;
      if (e.name !== 'permission.prompt') return;
      asked.push(p.agentId + ':' + p.tool);
      call('/api/consent', { runId: p.runId || leadRun, promptId: p.promptId, decision: p.agentId === 'agent' ? 'once' : 'deny' });
    });
    A.ok(asked.some(a => /team/.test(a)), 'delegating asks the person first: ' + JSON.stringify(asked.slice(0, 8)));
    A.eq(model.order.filter(id => members.includes(id)).join(), '', 'and a manager whose card is declined hands on nothing');
  } finally { await fx.dispose(); model.server.closeAllConnections(); model.server.close(); }
  A.report('company.e2e');
})().catch(e => { console.error(e); process.exit(1); });
