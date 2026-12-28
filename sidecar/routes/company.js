/* sidecar/routes/company.js — the COMPANY window's routes (behind the central /api auth gate).
     GET  /api/company                 departments, who is working on what, who waits, and the cap
     POST /api/company/org             { departments } the chart. A new structure needs the desk proof: it says who may delegate
     GET  /api/company/report?days=N   runs, model spend and recorded money per department (1, 7, 30; else everything)
     GET  /api/company/books           the entries, newest first
     POST /api/company/books           { kind, amount, currency, date, departmentId, reference, note }
     POST /api/company/books/void      { id, reason }
     GET  /api/company/owner?period=day|week|month|year&date=   the owner's page for that calendar period
     GET  /api/company/work            projects, tasks, approvals, shared notes, meetings and expected money
     POST /api/company/work            { do, ... } one change by the Commander (WORK below names each) */
'use strict';

function makeCompanyRoutes(deps) {
  const { company, work, admission, gate, runTable, runStore, ledger, redact, readBody, deskGate, roster } = deps;
  const send = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
  async function bodyOf(req, res, max) {
    let b;
    try { b = JSON.parse(await readBody(req, max, res)); } catch (_) { if (!res.headersSent) send(res, 400, { error: 'bad json' }); return null; }
    if (!b || typeof b !== 'object' || Array.isArray(b)) { send(res, 400, { error: 'expected an object' }); return null; }
    return b;
  }
  const answer = (res, r) => send(res, r.ok ? 200 : 400, r);

  function status(_req, res) {
    const inTable = new Set(runTable.live().map(r => r.runId));
    send(res, 200, { departments: company.departments(), aboard: [...roster().keys()], active: gate.active(), max: gate.max(),
      working: company.live().filter(r => inTable.has(r.runId)), waiting: admission.waiting() });
  }
  async function saveOrg(req, res) {
    const body = await bodyOf(req, res, 1 << 20); if (!body) return;
    const { cleanOrg } = require('../company.js'), next = cleanOrg(body);
    if (!next.ok) return answer(res, next);
    // who manages whom is authority, so it is confirmed at the desk; a name, an order or a priority is not
    const shape = list => JSON.stringify(list.map(d => [d.id, d.manager, [...d.members].sort()]).sort());
    if (next.departments.length && shape(next.departments) !== shape(company.departments())
      && !deskGate(req, res, 'company-org', require('crypto').createHash('sha256').update(shape(next.departments)).digest('hex'),
        { departments: next.departments.length, agents: next.departments.reduce((n, d) => n + d.members.length, 0) })) return;
    answer(res, company.setOrg({ departments: next.departments }));
  }
  function report(req, res) {
    const days = new URL(req.url, 'http://station').searchParams.get('days');
    send(res, 200, company.report({ days, runs: runStore.all(), spend: ledger.all() }));
  }
  function owner(req, res) {
    const q = new URL(req.url, 'http://station').searchParams;
    send(res, 200, require('../company-owner.js').ownerReport({ period: q.get('period'), date: q.get('date'), now: Date.now(), departments: company.departments(), departmentOf: company.departmentOf,
      roster: [...roster()].map(([id, a]) => ({ id, name: (a && a.name) || id })), entries: company.entries(), booksError: company.booksError(), runs: runStore.all(), spend: ledger.all(), work: work.view() }));
  }
  const write = fn => async (req, res) => {
    const body = await bodyOf(req, res, 8192); if (!body) return;
    const clean = Object.assign({}, body);
    for (const k of ['note', 'reference', 'reason']) if (clean[k] != null) clean[k] = redact(String(clean[k]));   // a pasted key never reaches the file
    try { answer(res, fn(clean)); }
    catch (_) { send(res, 507, { ok: false, error: 'the entry could not be saved to disk, so it was not recorded' }); }
  };
  // what the Commander does from the station page. An agent has no way in here: its own door is the company_work tool
  const WORK = { project: b => work.createProject('commander', b), project_edit: b => work.updateProject('commander', b), decision: b => work.addDecision('commander', b),
    task: b => work.createTask('commander', b), task_edit: b => work.updateTask('commander', b), review: b => work.review('commander', b), answer: b => work.answer(b),
    note: b => work.addNote('commander', b), note_judge: b => work.judgeNote(b), expect: b => work.expect(b), expect_close: b => work.closeExpected(b), target: b => work.setTarget(b) };
  async function change(req, res) {
    const body = await bodyOf(req, res, 16384); if (!body) return;
    if (!Object.prototype.hasOwnProperty.call(WORK, body.do)) return send(res, 400, { ok: false, error: 'no such action' });
    const clean = {}; for (const [k, v] of Object.entries(body)) if (k !== 'taintedBy') clean[k] = typeof v === 'string' ? redact(v) : v;   // a pasted key never reaches the file
    const asked = body.do === 'answer' && body.verdict === 'approve' ? work.raw().approvals.find(a => a.id === String(body.id).toUpperCase()) : null;
    if (asked && asked.tool && asked.status === 'waiting' && !deskGate(req, res, 'company-approve', asked.id, { by: asked.by, tool: asked.tool, title: asked.title, detail: asked.detail.slice(0, 600) })) return;
    try { answer(res, WORK[body.do](clean)); } catch (_) { send(res, 507, { ok: false, error: 'the change could not be saved to disk, so it was not made' }); }
  }
  return { routes: [
    { m: 'GET', exact: '/api/company/work', h: (_req, res) => send(res, 200, work.view()) },
    { m: 'POST', exact: '/api/company/work', h: change },
    { m: 'GET', exact: '/api/company', h: status },
    { m: 'POST', exact: '/api/company/org', h: saveOrg },
    { m: 'GET', qsplit: '/api/company/owner', h: owner },
    { m: 'GET', qsplit: '/api/company/report', h: report },
    { m: 'GET', exact: '/api/company/books', h: (_req, res) => send(res, 200, { entries: company.entries(), booksError: company.booksError() }) },
    { m: 'POST', exact: '/api/company/books', h: write(company.record) },
    { m: 'POST', exact: '/api/company/books/void', h: write(company.voidEntry) }
  ] };
}

module.exports = { makeCompanyRoutes };
