/* sidecar/remote/company.js — what a paired phone sees and may do about the company.

     overview()                       departments, projects, open tasks, requests that wait, model spend, and whether everything is stopped
     answer({ id, verdict, note })    the Commander's answer to one request an agent wrote down
     halt()                           the desk's own E-STOP. A phone stops everything; starting again is done at the desk

   A request that names a TOOL would let that exact outside call through, so its approval is given at the desk (the same rule
   POST /api/company/work keeps with the desk proof). A phone may always refuse one. */
'use strict';

const { note } = require('../failopen.js');
const MAX_PROJECTS = 40, MAX_ASKS = 40, MAX_TASKS = 60;

function makeRemoteCompany(d) {
  const clip = (s, n) => String(d.redact(String(s == null ? '' : s))).slice(0, n);
  const name = id => id === 'commander' ? '' : clip(d.nameOf(id), 60);

  function overview() {
    const on = d.company.active(), w = d.work.view(), runs = new Set(d.liveRunIds()), departments = d.company.departments();
    const working = d.company.live().filter(r => runs.has(r.runId)), names = new Map(w.projects.map(p => [p.id, p.name]));
    let money = null; try { money = d.money(); } catch (e) { note('remote.company.money', e); }
    return {
      on, stopped: !!d.stopped(), max: d.max(), active: d.active(), agents: departments.reduce((n, x) => n + x.members.length, 0), departments: departments.length,
      working: working.slice(0, 20).map(r => ({ runId: r.runId, agentId: r.agentId, name: name(r.agentId) })),
      money,   // { today, total, cap } in dollars, known:false when the ledger is not whole; null = could not be read
      projects: w.projects.filter(p => p.status !== 'cancelled').reverse().slice(0, MAX_PROJECTS).map(p => ({ id: p.id, name: clip(p.name, 120), status: p.status, percent: p.percent, tasks: p.tasks, done: p.done, review: p.review,
        late: p.late === true, lateTasks: p.lateTasks, due: p.due || '', spentUsd: p.spentUsd, budgetUsd: p.budgetUsd || 0, unpriced: p.unpriced || 0, owner: name(p.ownerId) })),
      tasks: w.tasks.filter(t => t.status === 'doing' || t.status === 'review').slice(0, MAX_TASKS).map(t => ({ id: t.id, title: clip(t.title, 140), status: t.status, project: clip(names.get(t.projectId), 120), name: name(t.assignee), late: t.late === true })),
      asks: w.approvals.filter(a => a.status === 'waiting').slice(0, MAX_ASKS).map(a => ({ id: a.id, kind: a.kind, title: clip(a.title, 160), detail: clip(a.detail, 1500), by: name(a.by), ts: a.ts,
        amount: a.milli ? (a.milli / 1000).toFixed(2) + ' ' + a.currency : '', outside: !!a.taintedBy, desk: !!a.tool, tool: clip(a.tool, 80) }))
    };
  }

  function answer(o) {
    const id = String((o && o.id) || '').toUpperCase(), a = d.work.raw().approvals.find(x => x.id === id);
    if (!a) return { ok: false, error: 'that request is no longer there' };
    if (o.verdict === 'approve' && a.tool) return { ok: false, error: 'this one opens an outside action: approve it at the desk' };
    const said = clip(o.note, 300).trim();
    const r = d.work.answer({ id, verdict: o.verdict, note: said || (o.verdict === 'reject' ? 'Rejected from the phone.' : '') });
    return r.ok ? { ok: true, status: r.approval.status } : { ok: false, error: r.error };
  }

  return { overview, answer, halt: () => d.halt() };
}

module.exports = { makeRemoteCompany };
