/* sidecar/company-owner.js — THE OWNER'S PAGE: one calendar day, week, month or year of the company, computed from the station's own
   records each time it is asked for. Pure.

     collected   money entries the Commander recorded, with a reference. Nothing else is revenue
     expected    money the Commander wrote down as still to come: its own block, never added to collected
     projection  this month's collected money carried on at the same daily pace. Shown only once five days with a collection exist,
                 and always named an estimate
     agents      what each agent's recorded runs and reviewed tasks say. No score is made up from them
   The run history is bounded (runstore.js RAM_ROWS_MAX): keptFrom says how far back it goes, and `partial` is true when it is full and the period starts before it. */
'use strict';
const RunOutcome = require('../frontend/app/runoutcome.js');
const { realDay } = require('./company.js');

const PERIODS = Object.freeze(['day', 'week', 'month', 'year']);
const STAGES = Object.freeze([1, 10000, 100000, 250000, 500000, 1000000]);   // the plan's steps in AED a month: the first sale, then these
const RUNS_KEPT = 10000;
const pad = n => String(n).padStart(2, '0'), iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

// the local calendar period holding `date`; weeks start on Monday
function span(period, date) {
  const [y, m, d] = date.split('-').map(Number);
  const from = period === 'year' ? new Date(y, 0, 1) : period === 'month' ? new Date(y, m - 1, 1) : period === 'week' ? new Date(y, m - 1, d - (new Date(y, m - 1, d).getDay() + 6) % 7) : new Date(y, m - 1, d);
  const to = period === 'year' ? new Date(y + 1, 0, 1) : period === 'month' ? new Date(y, m, 1) : new Date(from.getFullYear(), from.getMonth(), from.getDate() + (period === 'week' ? 7 : 1));
  const last = new Date(to.getFullYear(), to.getMonth(), to.getDate() - 1), before = new Date(from.getFullYear(), from.getMonth(), from.getDate() - 1);
  return { from: from.getTime(), to: to.getTime(), fromDay: iso(from), toDay: iso(last), previous: iso(before), next: iso(to) };
}

/* o: { period, date, now, departments, departmentOf, roster:[{id,name}], entries, runs, spend, work, booksError } — work is company-work.js view() */
function ownerReport(o) {
  const today = iso(new Date(o.now)), period = PERIODS.includes(o.period) ? o.period : 'month', date = o.date && realDay(o.date) != null ? o.date : today;
  const s = span(period, date), inside = ts => ts >= s.from && ts < s.to, entries = (o.entries || []).filter(e => !e.void), w = o.work;
  const sum = (from, to) => { const out = {}; for (const e of entries) if (e.date >= from && e.date <= to) { const c = out[e.currency] || (out[e.currency] = { revenue: 0, expense: 0, sales: 0 }); c[e.kind] += e.milli; if (e.kind === 'revenue') c.sales += 1; } return out; };
  const at = p => { const x = span(p, today); return sum(x.fromDay, x.toDay); };

  // ---- runs and spend of the period, per agent ----
  const blank = (id, name) => ({ id, name, departmentId: (o.departmentOf(id) || {}).id || '', runs: 0, finished: 0, unfinished: 0, stopped: 0, asked: 0, spendUsd: 0, unpriced: 0, accepted: 0, rejected: 0, lastRunAt: 0 });
  const agents = new Map(o.roster.map(a => [a.id, blank(a.id, a.name)])), others = blank('', ''), lineOf = id => agents.get(id) || others;
  let keptFrom = 0, readOutside = 0;
  for (const r of o.runs || []) {
    if (!r || r.internal) continue;
    if (!keptFrom || r.ts < keptFrom) keptFrom = r.ts;
    const l = lineOf(r.agentId); l.lastRunAt = Math.max(l.lastRunAt, r.ts);
    if (!inside(r.ts)) continue;
    const end = RunOutcome.ofRow(r).outcome; l.runs += 1; l[end === 'succeeded' ? 'finished' : end === 'asked' ? 'asked' : end === 'stopped' ? 'stopped' : 'unfinished'] += 1;
    if (r.taintedBy) readOutside += 1;
  }
  const spend = { usd: 0, unpriced: 0, plan: 0, todayUsd: 0, monthUsd: 0 }, day = span('day', today), month = span('month', today);
  for (const r of o.spend || []) {
    if (!r) continue; const c = r.unmetered ? 0 : Number(r.usd) || 0;
    if (r.ts >= day.from && r.ts < day.to) spend.todayUsd += c; if (r.ts >= month.from && r.ts < month.to) spend.monthUsd += c;
    if (!inside(r.ts)) continue;
    const l = lineOf(r.agentId); spend.usd += c; l.spendUsd += c; if (r.unpriced) { spend.unpriced += 1; l.unpriced += 1; } if (r.unmetered) spend.plan += 1;
  }

  // ---- work: what was handed in, accepted and rejected in the period; what stands in the way today ----
  const work = { opened: 0, handedIn: 0, accepted: 0, rejected: 0, decisions: [], done: [], reasons: [] };
  for (const t of w.tasks) {
    if (inside(t.createdAt)) work.opened += 1;
    for (const x of t.outputs) if (inside(x.ts)) work.handedIn += 1;
    for (const r of t.reviews) if (inside(r.ts)) {
      const out = t.outputs.find(x => x.version === r.version), yes = r.verdict === 'accept'; work[yes ? 'accepted' : 'rejected'] += 1; if (out) lineOf(out.by)[yes ? 'accepted' : 'rejected'] += 1;
      if (yes) work.done.push({ id: t.id, title: t.title, by: out ? out.by : '', reviewer: r.by, ts: r.ts, kind: out ? out.kind : '' }); else work.reasons.push({ id: t.id, title: t.title, reason: r.reason, by: r.by, ts: r.ts });
    }
  }
  for (const p of w.projects) for (const d of p.decisions) if (inside(d.ts)) work.decisions.push({ projectId: p.id, project: p.name, by: d.by, text: d.text, ts: d.ts });
  const live = new Set(w.projects.filter(p => p.status === 'active').map(p => p.id)), open = w.tasks.filter(t => live.has(t.projectId));
  const attention = { approvals: w.approvals.filter(a => a.status === 'waiting').length, reviews: open.filter(t => t.status === 'review').length, late: open.filter(t => t.late).length, lateProjects: w.projects.filter(p => p.late).length,
    stuck: open.filter(t => t.status === 'todo' && t.tries >= 5).length, unassigned: open.filter(t => t.status === 'todo' && !t.assignee).length, notes: w.notes.filter(n => n.status === 'waiting').length, readOutside };
  // where work piles up: per department, tasks waiting for a review and tasks waiting for another task
  const jams = o.departments.map(d => { const mine = open.filter(t => d.members.includes(t.assignee)); return { id: d.id, open: mine.filter(t => t.status !== 'done' && t.status !== 'cancelled').length, review: mine.filter(t => t.status === 'review').length, waits: mine.filter(t => t.waitsFor.length).length, late: mine.filter(t => t.late).length }; })
    .filter(j => j.review || j.waits || j.late).sort((a, b) => (b.review + b.late + b.waits) - (a.review + a.late + a.waits));

  const deptMoney = {}; for (const e of entries) if (e.date >= s.fromDay && e.date <= s.toDay) { const d = deptMoney[e.departmentId] || (deptMoney[e.departmentId] = {}), c = d[e.currency] || (d[e.currency] = { revenue: 0, expense: 0 }); c[e.kind] += e.milli; }
  // ---- expected money, the target and the estimate ----
  const expected = {}; for (const e of w.expected) { const c = expected[e.currency] || (expected[e.currency] = { milli: 0, count: 0, overdue: 0 }); c.milli += e.milli; c.count += 1; if (e.date < today) c.overdue += 1; }
  const collected = { day: at('day'), month: at('month'), year: at('year') }, monthAed = ((collected.month.AED || {}).revenue || 0) / 1000;
  const daysWith = new Set(entries.filter(e => e.kind === 'revenue' && e.date >= month.fromDay && e.date <= today).map(e => e.date)).size, dayNo = Number(today.slice(8)), daysIn = Number(month.toDay.slice(8));
  const projection = daysWith >= 5 ? Object.fromEntries(Object.entries(collected.month).filter(([, c]) => c.revenue).map(([k, c]) => [k, Math.round(c.revenue / dayNo * daysIn)])) : null;
  const best = {}; for (const e of entries) if (e.kind === 'revenue' && e.currency === 'AED') best[e.date.slice(0, 7)] = (best[e.date.slice(0, 7)] || 0) + e.milli / 1000;
  const top = Math.max(0, ...Object.values(best)), months = [];
  for (let i = 11; i >= 0; i--) { const d = new Date(new Date(o.now).getFullYear(), new Date(o.now).getMonth() - i, 1), x = span('month', iso(d)); months.push({ month: x.fromDay.slice(0, 7), money: sum(x.fromDay, x.toDay) }); }

  return { period, date, today, ...s, booksError: o.booksError || null, partial: (o.runs || []).length >= RUNS_KEPT && s.from < keptFrom, keptFrom, money: sum(s.fromDay, s.toDay), deptMoney, collected, expected, projection, months,
    stages: STAGES.map(aed => ({ aed, reached: top >= aed || (aed === 1 && entries.some(e => e.kind === 'revenue')) })), monthAed, bestMonthAed: top, targetAed: (w.targetAed || 0) / 1000,
    spend, work, attention, jams, projects: w.projects, agents: [...agents.values()], others };
}
module.exports = { ownerReport, span, PERIODS, STAGES };
