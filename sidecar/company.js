/* sidecar/company.js — THE COMPANY: departments, their managers, who may delegate to whom, who goes first, and the books.

   The crew itself stays the browser's roster. This module only says how that crew is organised, and the host enforces it:
     - the lead (the Overseer, id 'agent') delegates to anyone, as before;
     - a department MANAGER the lead sent work to may delegate once more, to its OWN department and nobody else;
     - everyone else, and a manager somebody else sent, delegates to no one. So the depth is two and cannot grow.
   A station with no departments saved is unchanged: no manager power, no queue, no extra words in a prompt.

   THE BOOKS hold what the Commander typed, append-only: a mistake is voided, never edited away. No agent tool writes here.
   Revenue needs a reference (an invoice, order or transaction number). Amounts are kept per currency and never converted.
   Model spend is read from the spend ledger and run outcomes from the run history; this module estimates nothing. A run
   that ended "done" means the agent finished its turn, which is not proof that its work is right, and the report says so.

   Pure given its edges (store, books io, clock, newId): no ambient time, no disk of its own. */
'use strict';
const RunOutcome = require('../frontend/app/runoutcome.js');

const CEO = 'agent';
const PRIORITIES = Object.freeze(['urgent', 'high', 'normal', 'low']);
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/, DAY_MS = 86400000;
const MAX_DEPARTMENTS = 60, MAX_MEMBERS = 200, MAX_AMOUNT = 1e12;
const rankOf = p => { const i = PRIORITIES.indexOf(p); return i < 0 ? PRIORITIES.indexOf('normal') : i; };
// one line of plain text: no control, bidi-override or zero-width characters
const line = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const bad = error => ({ ok: false, error });

/* cleanOrg(raw) -> { ok, departments } | { ok:false, error }. Strict: a chart that cannot be enforced exactly is refused. */
function cleanOrg(raw) {
  const rows = raw && raw.departments;
  if (!Array.isArray(rows)) return bad('departments must be a list');
  if (rows.length > MAX_DEPARTMENTS) return bad('at most ' + MAX_DEPARTMENTS + ' departments');
  const ids = new Set(), seated = new Map(), departments = [];
  for (const d of rows) {
    const id = String((d && d.id) || ''), en = line(d && d.en, 60), ar = line(d && d.ar, 60), manager = String((d && d.manager) || '');
    if (!ID_RE.test(id) || ids.has(id)) return bad('each department needs its own id');
    if (!en) return bad('department ' + id + ' needs a name');
    const members = Array.isArray(d.members) ? d.members.map(String) : [];
    if (!members.length || members.length > MAX_MEMBERS) return bad(en + ' needs 1 to ' + MAX_MEMBERS + ' agents');
    for (const m of members) {
      if (!ID_RE.test(m)) return bad(en + ' lists an agent id that is not valid');
      if (seated.has(m)) return bad(m + ' is listed twice (' + seated.get(m) + ' and ' + en + ')');
      seated.set(m, en);
    }
    if (manager === CEO) return bad(en + ' is managed by the lead: a department needs its own manager');
    if (!members.includes(manager)) return bad('the manager of ' + en + ' must be one of its agents');
    ids.add(id);
    departments.push({ id, en, ar: ar || en, manager, members, priority: PRIORITIES.includes(d.priority) ? d.priority : 'normal' });
  }
  return { ok: true, departments };
}

/* Money as whole thousandths, so no total ever drifts through a float (three decimals: KWD, BHD and OMR need them). */
function parseAmount(v) {
  const m = /^(\d{1,12})(?:\.(\d{1,3}))?$/.exec(String(v == null ? '' : v).trim());
  if (!m) return null;
  const milli = Number(m[1]) * 1000 + Number(((m[2] || '') + '000').slice(0, 3));
  return milli > 0 && milli <= MAX_AMOUNT * 1000 ? milli : null;
}
function realDay(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return null;
  const ts = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return new Date(ts).toISOString().slice(0, 10) === m[0] ? ts : null;
}

/* makeAdmission(gate) — a waiting line in front of the concurrency gate. Work goes in by priority, then by arrival. */
function makeAdmission(gate) {
  let seq = 0, waiting = [];
  function pump() {
    waiting.sort((a, b) => a.rank - b.rank || a.seq - b.seq);
    for (const w of waiting.slice()) if (gate.tryEnter(w.agentId)) w.settle(true);
  }
  return {
    // true: a slot is held for this agent and the caller owes one leave(). false: stopped while it waited, nothing is held.
    enter(agentId, o) {
      const signal = o && o.signal;
      if (signal && signal.aborted) return Promise.resolve(false);
      if ((gate.inFlight(agentId) || !waiting.length) && gate.tryEnter(agentId)) return Promise.resolve(true);
      return new Promise(resolve => {
        const w = { agentId, seq: ++seq, rank: o && Number.isFinite(o.rank) ? o.rank : rankOf('normal'), resuming: !!(o && o.resuming) };
        const stop = () => w.settle(false);
        w.settle = got => { waiting = waiting.filter(x => x !== w); if (signal) signal.removeEventListener('abort', stop); resolve(got); };
        if (signal) signal.addEventListener('abort', stop, { once: true });
        waiting.push(w); pump();
      });
    },
    leave(agentId) { gate.leave(agentId); pump(); },
    waiting: () => waiting.map(w => ({ agentId: w.agentId, priority: PRIORITIES[w.rank] || 'urgent', resuming: w.resuming }))
  };
}

/* makeSlot(admission, agentId, signal) — one run's own slot. A run whose workers are running is only waiting for them, so it
   lends its slot for that time and takes one back, ahead of everyone, before it thinks again. Without this, managers
   holding every slot while they wait for members who need one would stand still until the clock ran out. */
function makeSlot(admission, agentId, signal) {
  let held = true, out = 0, back = null;
  const lend = () => { if (held) { held = false; admission.leave(agentId); } };
  async function reclaim() {
    while (!held && out === 0) {
      if (!back) back = admission.enter(agentId, { rank: -1, signal, resuming: true }).then(got => { held = got; back = null; return got; });
      if (!(await back)) return;
      if (out > 0) lend();
    }
  }
  return {
    async whileWorkerRuns(fn) {
      out += 1; lend();
      try { return await fn(); } finally { out -= 1; if (out === 0) await reclaim(); }
    },
    release() { if (held) { held = false; admission.leave(agentId); } }
  };
}

/* makeCompany({ store, books, now, newId }) — store: a domain store holding { departments }; books: { readAll(), append(row) },
   where append throws when the row is not durable. */
function makeCompany(deps) {
  const { store, books, now, newId } = deps;
  let departments = [], byAgent = new Map(), rows = [], live = new Map(), booksError = '';
  // money records that cannot be read whole are not shown in part and take no new entry until the file is put right
  try { rows = books.readAll(); } catch (e) { booksError = 'The company books could not be read, so no money is shown and nothing can be added. Nothing was changed.'; }
  function index() {
    byAgent = new Map();
    for (const d of departments) for (const m of d.members) byAgent.set(m, d);
  }
  departments = store.load().value.departments; index();

  const active = () => departments.length > 0;
  const departmentOf = id => byAgent.get(String(id)) || null;
  function setOrg(raw) {
    const c = cleanOrg(raw);
    if (!c.ok) return c;
    departments = store.save({ departments: c.departments }).value.departments; index();
    return { ok: true, departments };
  }
  // THE DELEGATION RULE. -> the department this run may hand work to, or null. Read once per run, from host facts only.
  function managerScope(run) {
    const d = departmentOf(run.agentId);
    return d && d.manager === run.agentId && run.delegatedBy === CEO && run.isTask === true ? d : null;
  }
  const crewOf = (d, roster) => new Map([...roster].filter(([id]) => id !== CEO && d.members.includes(id)));
  const priorityOf = (agentId, asked) => PRIORITIES.includes(asked) ? asked : ((departmentOf(agentId) || {}).priority || 'normal');

  const rankFor = (agentId, asked) => rankOf(priorityOf(agentId, asked));
  // what team.dispatch needs to know (tools/builtin/orchestration.js): nothing at all on a station with no departments
  const dispatchDeps = run => !active() ? {} : Object.assign({ companyPriorities: PRIORITIES, priorityFor: (id, asked) => priorityOf(id, asked || run.priority) },
    run.department ? { departmentLead: run.department.en } : {});

  // the deps one run's team.dispatch is built with. A manager lends its waiting team its slot; the lead keeps its own (the Commander may talk
  // to it) unless every slot is taken. A background worker outlives the run: no loan. A station with no departments gets its deps back as they were
  function forTeam(run, slot, gate, deps) {
    if (!active()) return deps;
    const lendsSlot = wo => !(wo && wo.detachedConsent) && (!!run.department || (gate.max() > 0 && gate.active() >= gate.max()));
    return Object.assign({}, deps, dispatchDeps(run), { lendsSlot, roster: () => run.department ? crewOf(run.department, deps.roster()) : deps.roster(),
      runOnce: wo => {
        if (wo && !wo.priority && run.priority) wo = Object.assign({}, wo, { priority: run.priority });   // a team works at the priority of the job it was given
        return lendsSlot(wo) ? slot.whileWorkerRuns(() => deps.runOnce(wo)) : deps.runOnce(wo);
      } });
  }

  const TRUTH = ' Report only what the results prove: work nobody finished is unfinished, and money exists only when the Commander recorded it in the company books.';
  const nameOf = (roster, id) => String((roster.get(id) || {}).name || id);
  // the lead's crew list by department: managers with their ids, members by name (team.dispatch takes a name too)
  function leadBrief(roster) {
    const listed = new Set(), out = [];
    for (const d of departments) {
      const aboard = d.members.filter(m => m !== CEO && roster.has(m));
      if (!roster.has(d.manager)) continue;   // a department whose manager is not aboard stays in the plain list
      aboard.forEach(m => listed.add(m));
      out.push('  - ' + d.en + ': ' + d.manager + ' (' + nameOf(roster, d.manager) + ', manager' + (d.priority === 'normal' ? '' : ', ' + d.priority + ' priority') + ')'
        + (aboard.length > 1 ? ' — team: ' + aboard.filter(m => m !== d.manager).map(m => nameOf(roster, m)).join(', ') : ''));
    }
    return { listed, text: out.length ? '\n• DEPARTMENTS — the crew is a company and you lead it. Give a job to the MANAGER of the department it belongs to; that manager '
      + 'splits it among its own team and answers to you. Send work straight to a member (by name) only for one small, clear task. Set priority (urgent, high, normal, low) '
      + 'when it matters: waiting work starts in that order.' + TRUTH + '\n' + out.join('\n') : '' };
  }
  function managerBrief(d, roster) {
    const team = [...crewOf(d, roster)].filter(([id]) => id !== d.manager);
    return '\n\n[DEPARTMENT] You manage ' + d.en + '. The lead sent you this job. Do it yourself when it is small; otherwise split it with team.dispatch among your own team only, '
      + 'check what comes back, and answer the lead with one result.' + TRUTH + '\n' + team.map(([id, a]) => '  - ' + id + ' (' + (a.name || id) + ')' + (a.role ? ' — ' + a.role : '')).join('\n');
  }

  // what each live run is really doing, for the station window
  function startRun(run) { live.set(run.runId, { runId: run.runId, agentId: run.agentId, delegatedBy: run.delegatedBy || '', task: line(run.task, 160), startedAt: now() }); }
  function endRun(runId) { live.delete(runId); }

  /* ---- the books ---- */
  function record(raw) {
    if (booksError) return bad(booksError);
    raw = raw || {};
    const milli = parseAmount(raw.amount), currency = String(raw.currency || '').toUpperCase(), day = realDay(raw.date), reference = line(raw.reference, 80);
    if (raw.kind !== 'revenue' && raw.kind !== 'expense') return bad('choose revenue or expense');
    if (!milli) return bad('the amount must be a number above zero with at most three decimals');
    if (!/^[A-Z]{3}$/.test(currency)) return bad('the currency must be a three-letter code');
    if (day == null) return bad('the date must be a real date');
    if (day > now() + DAY_MS) return bad('the date is in the future: record money once it has moved');
    if (raw.kind === 'revenue' && !reference) return bad('revenue needs a reference: an invoice, order or transaction number');
    const departmentId = String(raw.departmentId || '');
    if (departmentId && !departments.some(d => d.id === departmentId)) return bad('no such department');
    const row = { id: newId(), kind: raw.kind, milli, currency, date: raw.date, departmentId, reference, note: line(raw.note, 200), ts: now() };
    books.append(row); rows.push(row);
    return { ok: true, entry: row };
  }
  function voidEntry(raw) {
    if (booksError) return bad(booksError);
    const id = String((raw && raw.id) || ''), reason = line(raw && raw.reason, 200);
    if (!rows.some(r => r.id === id && r.kind !== 'void')) return bad('no such entry');
    if (rows.some(r => r.kind === 'void' && r.of === id)) return bad('this entry is already void');
    if (!reason) return bad('say why this entry is void');
    const row = { id: newId(), kind: 'void', of: id, reason, ts: now() };
    books.append(row); rows.push(row);
    return { ok: true, entry: row };
  }
  function entries() {
    const voided = new Map(rows.filter(r => r.kind === 'void').map(r => [r.of, r.reason]));
    return rows.filter(r => r.kind !== 'void').map(r => voided.has(r.id) ? Object.assign({}, r, { void: voided.get(r.id) }) : r).reverse();
  }

  /* report({ days, runs, spend, metered }) — days 0 = everything. Every figure is a count or a sum of saved rows; whatever belongs to
     no department goes in its own "other" line, so the lines always add up to the total. */
  function report(o) {
    const days = [1, 7, 30].includes(Number(o.days)) ? Number(o.days) : 0, from = days ? now() - days * DAY_MS : 0;
    const blank = d => ({ id: d ? d.id : '', runs: 0, finished: 0, waitingOnYou: 0, halted: 0, unfinished: 0, spendUsd: 0, unpricedCharges: 0, planCharges: 0, lastRunAt: 0, money: {} });
    const lines = new Map(departments.map(d => [d.id, blank(d)])), other = blank(null);
    const lineOf = d => (d && lines.get(d.id)) || other;
    for (const r of o.runs || []) {
      if (!r || r.internal || !(r.ts >= from)) continue;
      const l = lineOf(departmentOf(r.agentId));
      l.runs += 1; l.lastRunAt = Math.max(l.lastRunAt, r.ts);
      const end = RunOutcome.ofRow(r).outcome;   // the run's own verdict, never its bare reason: an empty, cut short or refused run did not finish
      l[end === 'succeeded' ? 'finished' : end === 'asked' ? 'waitingOnYou' : end === 'stopped' ? 'halted' : 'unfinished'] += 1;
    }
    for (const r of o.spend || []) {
      if (!r || !(r.ts >= from)) continue;
      const l = lineOf(departmentOf(r.agentId));
      if (r.unmetered) l.planCharges += 1; else l.spendUsd += Number(r.usd) || 0;
      if (r.unpriced) l.unpricedCharges += 1;
    }
    const fromDay = days ? new Date(from).toISOString().slice(0, 10) : '';
    for (const e of entries()) {
      if (e.void || e.date < fromDay) continue;
      const l = lines.get(e.departmentId) || other, c = l.money[e.currency] || (l.money[e.currency] = { revenue: 0, expense: 0 });
      c[e.kind] += e.milli;
    }
    const all = [...lines.values(), other], total = blank(null);
    for (const l of all) {
      for (const k of ['runs', 'finished', 'waitingOnYou', 'halted', 'unfinished', 'spendUsd', 'unpricedCharges', 'planCharges']) total[k] += l[k];
      total.lastRunAt = Math.max(total.lastRunAt, l.lastRunAt);
      for (const [cur, m] of Object.entries(l.money)) { const t = total.money[cur] || (total.money[cur] = { revenue: 0, expense: 0 }); t.revenue += m.revenue; t.expense += m.expense; }
    }
    return { days, booksError, departments: [...lines.values()], other, total };
  }

  return { active, departments: () => departments, departmentOf, setOrg, managerScope, crewOf, priorityOf, rankFor, dispatchDeps, forTeam, leadBrief, managerBrief,
    startRun, endRun, live: () => [...live.values()], record, voidEntry, entries, booksError: () => booksError, report };
}

/* openCompany — the host's edges: company.json (the chart) and company-books.jsonl (the money, append-only) beside the other station files. */
function openCompany(h) {
  const file = h.path.join(h.dir, 'company-books.jsonl');
  return makeCompany({ now: h.now, newId: h.newId,
    store: h.makeDomainStore({ fs: h.fs, path: h.path, file: h.path.join(h.dir, 'company.json'), version: 1, writeDurable: h.writeDurable, twin: true, onIssue: h.onIssue,
      defaults: () => ({ departments: [] }),
      normalize: value => { const c = cleanOrg(value); return { departments: c.ok ? c.departments : [] }; },
      encode: value => value, decode: e => e && Array.isArray(e.departments) ? { departments: e.departments } : undefined }),
    books: {
      readAll() {
        let text;
        try { text = h.fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
        return text.split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
      },
      append: row => h.appendJsonlDurable({ fs: h.fs, note: h.note }, file, row)
    } });
}

module.exports = { makeCompany, openCompany, makeAdmission, makeSlot, cleanOrg, parseAmount, realDay, line, rankOf, PRIORITIES, CEO };
