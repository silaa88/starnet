/* sidecar/routes/company.js — the COMPANY window's routes (behind the central /api auth gate).
     GET  /api/company                 departments, who is working on what, who waits, and the cap
     POST /api/company/org             { departments } the chart. A new structure needs the desk proof: it says who may delegate
     GET  /api/company/report?days=N   runs, model spend and recorded money per department (1, 7, 30; else everything)
     GET  /api/company/books           the entries, newest first
     POST /api/company/books           { kind, amount, currency, date, departmentId, reference, note }
     POST /api/company/books/void      { id, reason } */
'use strict';

function makeCompanyRoutes(deps) {
  const { company, admission, gate, runTable, runStore, ledger, redact, readBody, deskGate, roster } = deps;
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
  const write = fn => async (req, res) => {
    const body = await bodyOf(req, res, 8192); if (!body) return;
    const clean = Object.assign({}, body);
    for (const k of ['note', 'reference', 'reason']) if (clean[k] != null) clean[k] = redact(String(clean[k]));   // a pasted key never reaches the file
    try { answer(res, fn(clean)); }
    catch (_) { send(res, 507, { ok: false, error: 'the entry could not be saved to disk, so it was not recorded' }); }
  };
  return { routes: [
    { m: 'GET', exact: '/api/company', h: status },
    { m: 'POST', exact: '/api/company/org', h: saveOrg },
    { m: 'GET', qsplit: '/api/company/report', h: report },
    { m: 'GET', exact: '/api/company/books', h: (_req, res) => send(res, 200, { entries: company.entries(), booksError: company.booksError() }) },
    { m: 'POST', exact: '/api/company/books', h: write(company.record) },
    { m: 'POST', exact: '/api/company/books/void', h: write(company.voidEntry) }
  ] };
}

module.exports = { makeCompanyRoutes };
