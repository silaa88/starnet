/* sidecar/company-work.js — THE COMPANY'S WORK: projects, tasks, the Commander's approvals, what departments share, meetings.

   Work that counts is work the host can prove:
     - a task is done only when an output is on record AND somebody other than the agent who made it accepted it (its manager,
       the lead or the Commander). A file output is hashed by the host when it is handed in and again when it is accepted;
     - progress is accepted tasks over all tasks that were not cancelled. No agent can type a percentage;
     - a run is linked to its task by the host (team.dispatch taskId), so time, outcome and model cost come from run records;
     - a paused project, an unfinished dependency, a spent budget or five fruitless tries stop the next dispatch.
   APPROVALS: an agent may ask; only the Commander answers, from the station page. Money transfers, bank details and signatures cannot be asked for at all.
   SHARED MEMORY: a manager's or the lead's note reaches its department or project at once; a member's note, and any note from a
   run that had read outside content, waits for the Commander.

   Pure given its edges (store, clock, fileFacts, spend). */
'use strict';
const { PRIORITIES, CEO, parseAmount, realDay, line } = require('./company.js');

const APPROVAL_KINDS = Object.freeze(['spend', 'paid_service', 'publish', 'business_message', 'contract', 'ad_campaign', 'refund', 'permission', 'delete_data', 'legal_or_financial']);
const PROJECT_STATUS = Object.freeze(['active', 'paused', 'done', 'cancelled']);
const MAX = Object.freeze({ projects: 300, tasks: 5000, approvals: 3000, notes: 2000, meetings: 1000, expected: 1000, deps: 20, log: 60, runs: 100, outputs: 30, tries: 5, inject: 12 });
const NEVER_RE = /payout|transfer|bank[_\s-]?account|external[_\s-]?account|beneficiar|e?signature[_\s-]?(?:sign|complete)|sign[_\s-]?(?:contract|document|envelope)/i;
const bad = error => ({ ok: false, error });
const para = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').trim().slice(0, max);
const wire = n => String(n || '').replace(/\./g, '_').toLowerCase();
const same = s => line(s, 200).toLowerCase();
const blank = () => ({ seq: 0, projects: [], tasks: [], approvals: [], notes: [], meetings: [], expected: [], targetAed: 0 });

/* makeWork({ store, now, company, fileFacts, spendByRun, roster, onAsk })
     fileFacts(agentId, path, projectRoot) -> { path, sha256, bytes, root? } or null: a real file in the run's project folder or in
       that agent's own workspace, read by the host
     spendByRun(Set of runIds) -> { usd, unpriced } from the spend ledger */
function makeWork(deps) {
  const { store, now, company, fileFacts, spendByRun } = deps;
  let s = Object.assign(blank(), store.load().value);
  const mine = v => JSON.parse(JSON.stringify(v));
  // one change = one durable save; a save that throws leaves the state as it was
  function change(fn) {
    const next = mine(s), out = fn(next);
    if (out && out.ok === false) return out;
    s = Object.assign(blank(), store.save(next).value);
    return out;
  }
  const newId = (d, letter) => letter + (++d.seq);
  const byId = (list, id) => list.find(x => x.id === String(id || '').toUpperCase());
  const stamp = (x, who, what, text) => { x.log = (x.log || []).concat([{ ts: now(), by: who, what, ...(text ? { text: line(text, 300) } : {}) }]).slice(-MAX.log); };
  const isBoss = who => who === CEO || who === 'commander';
  const deptOf = id => (company.departmentOf(id) || {}).id || '';
  const manages = (who, agentId) => { const d = company.departmentOf(agentId); return !!d && d.manager === who; };
  const day = v => v === '' || v == null ? { ok: true, v: '' } : realDay(v) == null ? bad('a date must be written YYYY-MM-DD') : { ok: true, v: String(v) };
  const today = () => { const d = new Date(now()); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const usd = v => { const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= 1e6 ? Math.round(n * 100) / 100 : null; };

  /* ---- projects ---- */
  // the lead and a manager may open and run a project; only the Commander sets or raises its budget and pauses it
  const mayLead = (who, p) => isBoss(who) || (!!company.departmentOf(who) && company.departmentOf(who).manager === who && (!p || p.ownerId === who));
  function createProject(who, raw) {
    raw = raw || {};
    const name = line(raw.name, 80), goal = para(raw.goal, 600), ownerId = String(raw.ownerId || (who === 'commander' ? CEO : who)), due = day(raw.due), budget = who === 'commander' && raw.budgetUsd !== '' && raw.budgetUsd != null ? usd(raw.budgetUsd) : 0;
    if (!mayLead(who)) return bad('only the Commander, the lead or a department manager opens a project');
    if (!name) return bad('the project needs a name');
    if (!goal) return bad('say what the project must achieve');
    if (!due.ok) return due;
    if (budget == null) return bad('the model budget must be a number of dollars');
    if (ownerId !== CEO && !(company.departmentOf(ownerId) || {}).id) return bad('the owner must be the lead or an agent of the company');
    return change(d => {
      const open = d.projects.find(p => same(p.name) === same(name) && (p.status === 'active' || p.status === 'paused'));
      if (open) return bad('an open project already has this name: ' + open.id);
      if (d.projects.length >= MAX.projects) return bad('the project list is full (' + MAX.projects + ')');
      const p = { id: newId(d, 'P'), name, goal, ownerId, departmentId: deptOf(ownerId), due: due.v, budgetUsd: budget, status: 'active', by: who, createdAt: now(), decisions: [], log: [] };
      stamp(p, who, 'opened'); d.projects.push(p); return { ok: true, project: p };
    });
  }
  function updateProject(who, raw) {
    raw = raw || {};
    return change(d => {
      const p = byId(d.projects, raw.id); if (!p) return bad('no such project');
      if (!mayLead(who, p)) return bad('only the project owner, the lead or the Commander changes this project');
      if (raw.status != null && raw.status !== p.status) {
        if (!PROJECT_STATUS.includes(raw.status)) return bad('no such project status');
        if (raw.status !== 'done' && who !== 'commander') return bad('only the Commander pauses, resumes or cancels a project');
        const left = d.tasks.filter(t => t.projectId === p.id && t.status !== 'done' && t.status !== 'cancelled');
        const any = d.tasks.some(t => t.projectId === p.id && t.status === 'done');
        if (raw.status === 'done' && (left.length || !any)) return bad(left.length ? 'not done: ' + left.map(t => t.id).slice(0, 8).join(', ') + ' still open' : 'not done: no task of this project was accepted yet');
        p.status = raw.status; stamp(p, who, raw.status);
      }
      if (raw.budgetUsd != null) {
        if (who !== 'commander') return bad('only the Commander sets a budget: ask with approval kind "spend"');
        const b = raw.budgetUsd === '' ? 0 : usd(raw.budgetUsd); if (b == null) return bad('the model budget must be a number of dollars');
        p.budgetUsd = b; stamp(p, who, 'budget', b ? '$' + b : 'none');
      }
      if (raw.due != null) { const v = day(raw.due); if (!v.ok) return v; p.due = v.v; stamp(p, who, 'due', v.v || 'none'); }
      if (raw.goal) p.goal = para(raw.goal, 600);
      return { ok: true, project: p };
    });
  }
  function addDecision(who, raw) {
    raw = raw || {}; const text = para(raw.text, 500);
    if (!text) return bad('write the decision');
    return change(d => {
      const p = byId(d.projects, raw.projectId); if (!p) return bad('no such project');
      if (!mayLead(who, p)) return bad('only the project owner, the lead or the Commander records a decision');
      if (p.decisions.length >= 300) return bad('this project holds 300 decisions already');
      p.decisions.push(Object.assign({ ts: now(), by: who, text }, raw.taintedBy ? { taintedBy: line(raw.taintedBy, 200) } : {})); return { ok: true, project: p };
    });
  }

  /* ---- tasks ---- */
  const loops = (d, id, deps) => { const seen = new Set(), go = x => { if (x === id) return true; if (seen.has(x)) return false; seen.add(x); return ((byId(d.tasks, x) || {}).dependsOn || []).some(go); }; return deps.some(go); };
  function readTask(d, who, p, raw, own) {
    const assignee = raw.assignee == null ? (own ? own.assignee : '') : String(raw.assignee || '');
    if (assignee && assignee !== CEO && !company.departmentOf(assignee)) return bad('no agent "' + line(assignee, 40) + '" in the company');
    if (assignee && !isBoss(who) && !manages(who, assignee)) return bad('a manager gives tasks to its own department only');
    const due = raw.due == null && own ? { ok: true, v: own.due } : day(raw.due); if (!due.ok) return due;
    const deps = raw.dependsOn == null ? (own ? own.dependsOn : []) : [...new Set((Array.isArray(raw.dependsOn) ? raw.dependsOn : String(raw.dependsOn).split(/[\s,،]+/)).map(x => String(x).toUpperCase()).filter(Boolean))];
    if (deps.length > MAX.deps) return bad('at most ' + MAX.deps + ' dependencies');
    for (const x of deps) { const t = byId(d.tasks, x); if (!t || t.projectId !== p.id) return bad('dependency ' + line(x, 12) + ' is not a task of this project'); }
    if (own && loops(d, own.id, deps)) return bad('these dependencies go round in a circle');
    return { ok: true, assignee, due: due.v, dependsOn: deps, priority: PRIORITIES.includes(raw.priority) ? raw.priority : own ? own.priority : 'normal' };
  }
  function createTask(who, raw) {
    raw = raw || {}; const title = line(raw.title, 140), criteria = para(raw.criteria, 800);
    if (!title) return bad('the task needs a title');
    if (!criteria) return bad('say how the result will be checked (criteria)');
    return change(d => {
      const p = byId(d.projects, raw.projectId); if (!p) return bad('no such project');
      if (p.status === 'done' || p.status === 'cancelled') return bad('this project is closed');
      const dept = company.departmentOf(who);
      if (!isBoss(who) && !(dept && dept.manager === who)) return bad('only the Commander, the lead or a manager adds a task');
      const dup = d.tasks.find(t => t.projectId === p.id && same(t.title) === same(title) && t.status !== 'cancelled');
      if (dup) return bad('this task exists already: ' + dup.id + ' (' + dup.status + ')');
      if (d.tasks.length >= MAX.tasks) return bad('the task list is full (' + MAX.tasks + ')');
      const r = readTask(d, who, p, raw); if (!r.ok) return r;
      const t = { id: newId(d, 'T'), projectId: p.id, title, criteria, detail: para(raw.detail, 1500), assignee: r.assignee, due: r.due, dependsOn: r.dependsOn, priority: r.priority, status: 'todo', by: who, createdAt: now(), outputs: [], reviews: [], runs: [], tries: 0, log: [] };
      if (raw.taintedBy) t.taintedBy = line(raw.taintedBy, 200);
      stamp(t, who, 'added'); d.tasks.push(t); return { ok: true, task: t };
    });
  }
  function updateTask(who, raw) {
    raw = raw || {};
    return change(d => {
      const t = byId(d.tasks, raw.id); if (!t) return bad('no such task');
      const p = byId(d.projects, t.projectId);
      if (!isBoss(who) && p.ownerId !== who && !(t.assignee && manages(who, t.assignee))) return bad('only its manager, the project owner, the lead or the Commander changes this task');
      if (raw.status != null) {
        if (raw.status === 'cancelled') { if (t.status === 'done') return bad('an accepted task is kept, not cancelled'); t.status = 'cancelled'; stamp(t, who, 'cancelled', raw.reason); }
        else if (raw.status === 'todo' && (t.status === 'cancelled' || (t.status === 'done' && who === 'commander') || t.tries >= MAX.tries)) { if (t.tries >= MAX.tries && who !== 'commander') return bad('after ' + MAX.tries + ' tries only the Commander opens it again'); t.status = 'todo'; t.tries = 0; stamp(t, who, 'reopened', raw.reason); }
        else return bad('a status is not typed: a dispatched run starts a task, an output sends it to review, and an acceptance finishes it');
      }
      if (t.status === 'done' && ['title', 'criteria', 'assignee', 'dependsOn'].some(k => raw[k] != null)) return bad('this task was accepted; add a new one instead');
      const r = readTask(d, who, p, raw, t); if (!r.ok) return r;
      if (r.assignee !== t.assignee) stamp(t, who, 'assigned', r.assignee || 'nobody');
      Object.assign(t, { assignee: r.assignee, due: r.due, dependsOn: r.dependsOn, priority: r.priority });
      if (raw.title) t.title = line(raw.title, 140); if (raw.criteria) t.criteria = para(raw.criteria, 800); if (raw.detail != null) t.detail = para(raw.detail, 1500);
      return { ok: true, task: t };
    });
  }
  const openDeps = (d, t) => t.dependsOn.filter(x => (byId(d.tasks, x) || {}).status !== 'done');
  const runsOf = pid => new Set(s.tasks.filter(t => t.projectId === pid).flatMap(t => t.runs.map(r => r.runId)));
  const spentOn = pid => spendByRun(runsOf(pid));

  /* THE GATE in front of a dispatch with a taskId. '' = it may start; else why not, in words the lead can act on. */
  function whyNot(taskId, agentId) {
    const t = byId(s.tasks, taskId); if (!t) return 'no task ' + line(taskId, 12) + ': list the work first (company_work action:list)';
    const p = byId(s.projects, t.projectId);
    if (p.status !== 'active') return 'project ' + p.id + ' is ' + p.status + ', so its tasks do not start';
    if (t.status === 'done' || t.status === 'cancelled') return t.id + ' is already ' + t.status;
    if (t.status === 'review') return t.id + ' has an output waiting for review: accept or reject it first';
    if (t.status === 'doing') return t.id + ' is already being worked on';
    if (t.assignee && t.assignee !== agentId && !manages(agentId, t.assignee)) return t.id + ' belongs to ' + t.assignee;
    const wait = openDeps(s, t); if (wait.length) return t.id + ' waits for ' + wait.join(', ');
    if (t.tries >= MAX.tries) return t.id + ' was tried ' + t.tries + ' times without an accepted result: tell the Commander, who can open it again';
    if (p.budgetUsd) { const c = spentOn(p.id); if (c.usd >= p.budgetUsd) return 'project ' + p.id + ' has used its model budget ($' + c.usd.toFixed(2) + ' of $' + p.budgetUsd + '): ask the Commander'; }
    return '';
  }
  // the largest amount one more run may spend here, or null when the project has no budget
  function leftUsd(taskId) { const t = byId(s.tasks, taskId), p = t && byId(s.projects, t.projectId); return p && p.budgetUsd ? Math.max(0, p.budgetUsd - spentOn(p.id).usd) : null; }
  const taskOf = id => byId(s.tasks, id) || null;
  /* begin/end: the host reports the run it really started for this task. helper: a team member working inside its manager's task */
  function begin(taskId, run, helper) {
    return change(d => {
      const t = byId(d.tasks, taskId); if (!t) return bad('no such task');
      t.runs = t.runs.concat([{ runId: run.runId, agentId: run.agentId, startedAt: now(), ...(helper ? { helper: true } : {}) }]).slice(-MAX.runs);
      if (!helper) { t.status = 'doing'; t.tries += 1; if (!t.assignee) t.assignee = run.agentId; stamp(t, run.agentId, 'started'); }
      return { ok: true };
    });
  }
  function end(taskId, runId, outcome) {
    return change(d => {
      const t = byId(d.tasks, taskId), r = t && t.runs.find(x => x.runId === runId); if (!r || r.endedAt) return { ok: true };
      r.endedAt = now(); r.outcome = outcome;
      if (!r.helper && t.status === 'doing') { t.status = 'todo'; stamp(t, r.agentId, 'ended without an output', outcome); }
      return { ok: true };
    });
  }
  // a station that stopped in the middle: nobody is working on these any more
  if (s.tasks.some(t => t.runs.some(r => !r.endedAt))) change(d => { for (const t of d.tasks) { for (const r of t.runs) if (!r.endedAt) { r.endedAt = now(); r.outcome = 'interrupted'; } if (t.status === 'doing') { t.status = 'todo'; stamp(t, 'station', 'interrupted', 'the station stopped while this was worked on'); } } return { ok: true }; });

  function submit(who, raw, run) {
    raw = raw || {}; const t0 = byId(s.tasks, raw.id); if (!t0) return bad('no such task');
    if (who !== t0.assignee && !(run && t0.runs.some(r => r.runId === run.runId))) return bad('only the agent working on ' + t0.id + ' hands in its output');
    if (t0.status === 'done' || t0.status === 'cancelled') return bad(t0.id + ' is already ' + t0.status);
    const text = para(raw.text, 6000); let out;
    if (raw.path) {
      const f = fileFacts(who, String(raw.path), (run && run.projectRoot) || ''); if (!f) return bad('there is no such file in your workspace: save it first, then hand in its path');
      if (!f.bytes) return bad('that file is empty');
      out = { kind: 'file', path: f.path, sha256: f.sha256, bytes: f.bytes, ...(f.root ? { root: f.root } : {}), summary: line(text, 300) };
    } else if (text.length >= 20) out = { kind: 'text', text };
    else return bad('hand in a file path, or the result itself as text');
    return change(d => {
      const t = byId(d.tasks, t0.id);
      out = Object.assign(out, { version: t.outputs.length ? t.outputs[t.outputs.length - 1].version + 1 : 1, by: who, runId: (run && run.runId) || '', ts: now() }, raw.taintedBy ? { taintedBy: line(raw.taintedBy, 200) } : {});
      t.outputs = t.outputs.concat([out]).slice(-MAX.outputs); t.status = 'review'; stamp(t, who, 'handed in', 'version ' + out.version);
      return { ok: true, task: t };
    });
  }
  function review(who, raw) {
    raw = raw || {}; const t0 = byId(s.tasks, raw.id), reason = line(raw.reason, 500), accept = raw.verdict === 'accept'; if (!t0) return bad('no such task');
    if (!accept && raw.verdict !== 'reject') return bad('the verdict is accept or reject');
    if (t0.status !== 'review') return bad(t0.id + ' has no output waiting for review');
    const out = t0.outputs[t0.outputs.length - 1];
    if (who === out.by) return bad('nobody accepts their own work: ' + (manages(who, who) ? 'the lead' : 'your manager') + ' reviews it');
    if (!isBoss(who) && !manages(who, out.by)) return bad('only the maker\'s manager, the lead or the Commander reviews this');
    if (!reason) return bad(accept ? 'say what you checked' : 'say what must change');
    if (accept && out.kind === 'file') { const f = fileFacts(out.by, out.path, out.root || ''); if (!f || f.sha256 !== out.sha256) return bad('the file ' + (f ? 'changed after it was handed in' : 'is gone') + ': it must be handed in again'); }
    return change(d => {
      const t = byId(d.tasks, t0.id);
      t.reviews = t.reviews.concat([{ by: who, verdict: raw.verdict, why: reason, version: out.version, ts: now() }]).slice(-MAX.outputs);
      t.status = accept ? 'done' : 'todo'; if (accept) t.doneAt = now(); stamp(t, who, accept ? 'accepted' : 'rejected', reason);
      return { ok: true, task: t };
    });
  }

  /* ---- approvals ---- */
  function ask(who, raw, run) {
    raw = raw || {}; const title = line(raw.title, 160), detail = para(raw.detail, 1500), tool = line(raw.tool, 120);
    if (NEVER_RE.test(tool) || NEVER_RE.test(title)) return bad('transferring money, bank details and signatures are for the Commander alone: say plainly what is needed, and stop there');
    if (!APPROVAL_KINDS.includes(raw.kind)) return bad('kind is one of: ' + APPROVAL_KINDS.join(', '));
    if (!title || !detail) return bad('say what you want to do (title) and exactly what will happen, to whom and at what cost (detail)');
    const money = raw.amount == null || raw.amount === '' ? null : parseAmount(raw.amount), currency = String(raw.currency || '').toUpperCase();
    if (raw.amount && (!money || !/^[A-Z]{3}$/.test(currency))) return bad('an amount needs a number and a three-letter currency');
    if ((raw.kind === 'spend' || raw.kind === 'refund') && !money) return bad('say the exact amount and currency');
    const made = change(d => {
      const same1 = d.approvals.find(a => a.status === 'waiting' && a.by === who && a.kind === raw.kind && same(a.title) === same(title));
      if (same1) return { ok: true, approval: same1, already: true };
      if (d.approvals.filter(a => a.status === 'waiting').length >= 200) return bad('200 requests already wait for the Commander');
      if (d.approvals.length >= MAX.approvals) d.approvals.splice(d.approvals.findIndex(a => a.status !== 'waiting'), 1);
      const a = { id: newId(d, 'A'), kind: raw.kind, title, detail, tool, by: who, runId: (run && run.runId) || '', taskId: raw.taskId && byId(d.tasks, raw.taskId) ? byId(d.tasks, raw.taskId).id : '', status: 'waiting', ts: now(), ...(money ? { milli: money, currency } : {}), ...(raw.taintedBy ? { taintedBy: line(raw.taintedBy, 200) } : {}) };
      d.approvals.push(a); return { ok: true, approval: a };
    });
    if (made.ok && !made.already && deps.onAsk) deps.onAsk(made.approval);
    return made;
  }
  function answer(raw) {
    raw = raw || {}; const note = line(raw.note, 300), yes = raw.verdict === 'approve';
    if (!yes && raw.verdict !== 'reject') return bad('the verdict is approve or reject');
    return change(d => {
      const a = byId(d.approvals, raw.id); if (!a) return bad('no such request');
      if (a.status !== 'waiting') return bad('this request was already ' + a.status);
      if (!yes && !note) return bad('say why, so the agent can act on it');
      Object.assign(a, { status: yes ? 'approved' : 'rejected', note, answeredAt: now() }); return { ok: true, approval: a };
    });
  }
  /* AN OUTWARD CALL ON FULL ACCESS. With approvals on, the Commander sees a card for the exact call. An agent of the company that
     has Full Access has no card, so a call that changes something outside the station needs an approved request that names its
     tool, and one approval lets through one call. -> null, or the refusal's words. */
  function outward(o) {
    const name = String((o.tool && o.tool.name) || ''), args = o.args || {}, web = name === 'web_request' || name === 'web.request';
    const mcp = /^mcp:/.test(String((o.tool && o.tool.capability) || ''));
    if (!company.active() || !(o.agentId === CEO || company.departmentOf(o.agentId)) || !(mcp || web)) return null;
    if (o.tool.scope === 'read' || (web && /^(GET|HEAD)?$/i.test(String(args.method || '')))) return null;
    const target = [name].concat(['method', 'operation', 'path', 'url', 'endpoint', 'resource', 'action', 'tool'].map(k => typeof args[k] === 'string' ? args[k] : '')).join(' ');
    if (NEVER_RE.test(target)) return 'REFUSED: moving money, changing bank details and signing are for the Commander alone. Do not try another route. Say what is needed and leave it to them.';
    if (!o.bypass) return null;
    const a = s.approvals.find(x => x.status === 'approved' && x.by === o.agentId && x.tool && wire(x.tool) === wire(name));
    if (!a) return 'NEEDS THE COMMANDER: "' + name + '" changes something outside the station. Ask first with company_work action:ask, tool:"' + name + '", a kind, a title and the exact detail; then finish what you can and report that it waits.';
    const r = change(d => { const x = byId(d.approvals, a.id); x.status = 'used'; x.usedAt = now(); x.usedRunId = o.runId || ''; return { ok: true }; });
    return r.ok ? null : 'The approval could not be marked as used, so nothing was sent.';
  }

  /* ---- shared memory ---- */
  function addNote(who, raw, run) {
    raw = raw || {}; const text = para(raw.text, 500), scope = String(raw.scope || '');
    if (!text) return bad('write the note');
    const d0 = company.departments().find(x => x.id === scope), p0 = byId(s.projects, scope);
    if (scope !== 'company' && !d0 && !p0) return bad('scope is a department id, a project id or "company"');
    if (who !== 'commander' && who !== CEO && d0 && deptOf(who) !== d0.id) return bad('you share notes with your own department or a project');
    const lead = who === CEO || (company.departmentOf(who) || {}).manager === who;
    const live = who === 'commander' || (lead && scope !== 'company' && !raw.taintedBy);
    return change(d => {
      const key = d0 ? d0.id : p0 ? p0.id : 'company', dup = d.notes.find(n => n.scope === key && same(n.text) === same(text) && n.status !== 'retired');
      if (dup) return { ok: true, note: dup, already: true };
      if (d.notes.length >= MAX.notes) { const i = d.notes.findIndex(n => n.status === 'retired'); if (i < 0) return bad('the shared memory is full: retire a note first'); d.notes.splice(i, 1); }
      const n = { id: newId(d, 'N'), scope: key, text, by: who, runId: (run && run.runId) || '', ts: now(), status: live ? 'live' : 'waiting', ...(raw.taintedBy ? { taintedBy: line(raw.taintedBy, 200) } : {}) };
      d.notes.push(n); return { ok: true, note: n };
    });
  }
  function judgeNote(raw) {
    raw = raw || {}; if (raw.status !== 'live' && raw.status !== 'retired') return bad('a note is made live or retired');
    // the Commander read it and lets it through: from here it is their own word, so it carries no outside-content mark
    return change(d => { const n = byId(d.notes, raw.id); if (!n) return bad('no such note'); n.status = raw.status; n.judgedAt = now(); if (raw.status === 'live') delete n.taintedBy; return { ok: true, note: n }; });
  }
  const notesFor = (agentId, projectId) => { const dep = deptOf(agentId); return s.notes.filter(n => n.status === 'live' && (n.scope === 'company' || (dep && n.scope === dep) || (projectId && n.scope === projectId))).slice(-MAX.inject); };

  /* ---- meetings: a record of who really worked on it, never a list of names ---- */
  function meet(who, raw) {
    raw = raw || {}; const summary = para(raw.summary, 2000), people = [...new Set((Array.isArray(raw.participants) ? raw.participants : []).map(String))];
    const p0 = byId(s.projects, raw.projectId); if (!p0) return bad('a meeting belongs to a project');
    if (!mayLead(who, p0)) return bad('only the project owner, the lead or the Commander records a meeting');
    if (!summary || people.length < 2) return bad('a meeting needs a summary and at least two participants');
    const worked = new Set(s.tasks.filter(t => t.projectId === p0.id).flatMap(t => t.runs.map(r => r.agentId)));
    const absent = people.filter(x => x !== who && !worked.has(x)); if (absent.length) return bad('not in this project so far, so they cannot have attended: ' + absent.slice(0, 6).join(', '));
    return change(d => {
      if (d.meetings.length >= MAX.meetings) d.meetings.shift();
      const m = { id: newId(d, 'M'), projectId: p0.id, by: who, participants: people, summary, ts: now(), ...(raw.taintedBy ? { taintedBy: line(raw.taintedBy, 200) } : {}) };
      d.meetings.push(m); return { ok: true, meeting: m };
    });
  }

  /* ---- money that is only expected, and the target: the Commander's own figures, never mixed with what was collected ---- */
  function expect(raw) {
    raw = raw || {}; const milli = parseAmount(raw.amount), currency = String(raw.currency || '').toUpperCase(), due = day(raw.date), label = line(raw.label, 160);
    if (!milli || !/^[A-Z]{3}$/.test(currency)) return bad('an amount needs a number and a three-letter currency');
    if (!label || !due.ok || !due.v) return bad('say what is expected and by which date');
    return change(d => { if (d.expected.filter(x => x.status === 'open').length >= MAX.expected) return bad('too many open expectations'); const e = { id: newId(d, 'E'), milli, currency, date: due.v, label, projectId: (byId(d.projects, raw.projectId) || {}).id || '', status: 'open', ts: now() }; d.expected.push(e); d.expected = d.expected.slice(-2 * MAX.expected); return { ok: true, expected: e }; });
  }
  function closeExpected(raw) { return change(d => { const e = byId(d.expected, raw && raw.id); if (!e || e.status !== 'open') return bad('no such open expectation'); e.status = raw.status === 'collected' ? 'collected' : 'dropped'; e.closedAt = now(); return { ok: true, expected: e }; }); }
  function setTarget(raw) { const m = raw && (raw.amount === '' || raw.amount === 0) ? 0 : parseAmount(raw && raw.amount); if (m == null) return bad('the target is an amount in AED'); return change(d => { d.targetAed = m; return { ok: true, targetAed: m }; }); }

  /* ---- views ---- */
  const isLate = (x, t = today()) => !!x.due && x.due < t && x.status !== 'done' && x.status !== 'cancelled';
  const viewTask = t => Object.assign({}, t, { late: isLate(t), waitsFor: t.status === 'todo' ? openDeps(s, t) : [], log: t.log.slice(-20) });
  function viewProject(p) {
    const all = s.tasks.filter(t => t.projectId === p.id && t.status !== 'cancelled'), done = all.filter(t => t.status === 'done').length, c = spentOn(p.id);
    return Object.assign({}, p, { late: isLate(p), tasks: all.length, done, percent: all.length ? Math.floor(done * 100 / all.length) : null, review: all.filter(t => t.status === 'review').length, lateTasks: all.filter(t => isLate(t)).length, spentUsd: c.usd, unpriced: c.unpriced });
  }
  const view = () => ({ projects: s.projects.map(viewProject), tasks: s.tasks.map(viewTask), approvals: s.approvals.slice(-300).reverse(), notes: s.notes.filter(n => n.status !== 'retired').reverse(), meetings: s.meetings.slice(-100).reverse(), expected: s.expected.filter(e => e.status === 'open'), targetAed: s.targetAed, kinds: APPROVAL_KINDS });

  // what a run of the company is told: the task it was given, and what its department and project share. Text from a run that read outside content is never put here
  function brief(agentId, taskId) {
    const t = taskId ? byId(s.tasks, taskId) : null, p = t && byId(s.projects, t.projectId), notes = notesFor(agentId, p && p.id).filter(n => !n.taintedBy), out = [];
    if (t && !t.taintedBy) {
      out.push('YOUR TASK ' + t.id + ': ' + t.title, 'Project ' + p.id + ' ' + p.name + ' — goal: ' + p.goal, 'Accepted when: ' + t.criteria);
      if (t.due) out.push('Due ' + t.due + '.');
      const last = t.reviews[t.reviews.length - 1]; if (last && last.verdict === 'reject') out.push('Version ' + last.version + ' was rejected: ' + last.why);
      const dec = p.decisions.filter(x => !x.taintedBy).slice(-5); if (dec.length) out.push('Decisions: ' + dec.map(x => x.text).join(' | '));
      out.push('When the result exists, hand it in with company_work action:submit id:"' + t.id + '" (path of the saved file, or text). A task nobody handed in is not done, whatever your answer says.');
    }
    if (notes.length) out.push('Shared memory:', ...notes.map(n => '- ' + n.text));
    return out.length ? '\n\n[COMPANY WORK]\n' + out.join('\n') : '';
  }
  // how the lead and a manager use it, said once in their brief
  const HOWTO = '\n• PROJECTS AND TASKS: for work with more than one step, or that must be tracked, use company_work: list first, open a project, add tasks with checkable criteria, then dispatch each worker with its taskId. Read what comes back and accept or reject it. Only an accepted task is done.';
  /* the deps of one run's team.dispatch: a worker may carry a taskId. The host refuses it when the task may not start, records the run
     it really starts, and hands the project's remaining model budget to the run as its ceiling. A team member dispatched inside a
     manager's task works on that task too. */
  function forTeam(run, deps) {
    if (!company.active()) return deps;
    const inside = () => run.taskId || (run.startedTask && run.startedTask()) || '';
    return Object.assign({}, deps, { taskGate: (id, agentId) => same(id) === same(inside()) ? '' : whyNot(id, agentId), taskTitle: id => { const t = byId(s.tasks, id); return t ? t.id + ' ' + t.title : ''; },
      runOnce: async wo => {
        const own = String((wo && wo.taskId) || '').toUpperCase(), taskId = own || inside(); if (!taskId || !byId(s.tasks, taskId)) return deps.runOnce(wo);
        const t = byId(s.tasks, taskId), helper = !own || same(own) === same(inside()) || t.status !== 'todo', left = leftUsd(taskId);
        // checked again here: another worker of the same wave may have taken the task or spent the budget
        const no = helper ? (left === 0 ? 'the project has used its model budget' : '') : whyNot(taskId, wo.agentId); if (no) return { reason: 'error', text: 'NOT RUN: ' + no, usd: 0, turns: 0, toolTrace: [], error: no };
        begin(taskId, wo, helper); let r;
        try { r = await deps.runOnce(Object.assign({}, wo, { taskId, taskHelper: helper }, left != null ? { maxCostUsd: wo.maxCostUsd > 0 ? Math.min(wo.maxCostUsd, left) : left } : {})); return r; }
        finally { end(taskId, wo.runId, (r && (r.outcome || r.reason)) || 'failed'); }
      } });
  }
  // a run that took a task itself (action:start) lets go of it when it ends; the host says how it ended first
  const ended = new Map(), outcome = (runId, how) => { if (startedBy(runId)) ended.set(runId, how); };
  function endRun(runId) { const how = ended.get(runId) || 'failed'; ended.delete(runId); for (const t of s.tasks) if (t.runs.some(r => r.runId === runId && !r.endedAt)) end(t.id, runId, how); }
  const startedBy = runId => (s.tasks.find(t => t.runs.some(r => r.runId === runId && !r.endedAt)) || {}).id || '';
  return { HOWTO, forTeam, outcome, endRun, startedBy, createProject, updateProject, addDecision, createTask, updateTask, whyNot, leftUsd, taskOf, begin, end, submit, review, ask, answer, outward, addNote, judgeNote, meet, expect, closeExpected, setTarget, view, viewTask, viewProject, brief, raw: () => s, today, isLate };
}

/* openWork — the host's edges: company-work.json, the agents' own folders, and the spend ledger. */
function openWork(h) {
  const crypto = require('crypto'), { fs, path } = h;
  const fileFacts = (agentId, p, project) => { const f = project ? inFolder(project, p) : null; return f ? Object.assign(f, { root: project }) : inFolder(path.join(h.dir, agentId), p); };
  function inFolder(folder, p) {
    try {
      const root = fs.realpathSync(folder), real = fs.realpathSync(path.resolve(root, String(p))), rel = path.relative(root, real);
      if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return null;
      const st = fs.statSync(real); if (!st.isFile() || st.size > 200 * 1024 * 1024) return null;
      return { path: rel.split(path.sep).join('/'), bytes: st.size, sha256: crypto.createHash('sha256').update(fs.readFileSync(real)).digest('hex') };
    } catch (_) { return null; }
  }
  function spendByRun(ids) { let usd = 0, unpriced = 0; if (ids.size) for (const r of h.ledger()) if (r && ids.has(r.runId)) { usd += Number(r.usd) || 0; if (r.unpriced) unpriced += 1; } return { usd, unpriced }; }
  return makeWork({ now: h.now, company: h.company, fileFacts, spendByRun, onAsk: h.onAsk,
    store: h.makeDomainStore({ fs, path, file: path.join(h.dir, 'company-work.json'), version: 1, writeDurable: h.writeDurable, twin: true, onIssue: h.onIssue,
      defaults: blank, normalize: v => { const b = blank(); for (const k of Object.keys(b)) if (typeof b[k] === typeof (v || {})[k] && Array.isArray(b[k]) === Array.isArray(v[k])) b[k] = v[k]; return b; },
      encode: v => v, decode: e => e && Array.isArray(e.projects) && Array.isArray(e.tasks) ? e : undefined }) });
}
module.exports = { makeWork, openWork, APPROVAL_KINDS, NEVER_RE, MAX };
