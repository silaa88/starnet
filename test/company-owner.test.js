/* node test/company-owner.test.js — the owner's page: calendar periods, money that was collected kept apart from money that is hoped for. */
'use strict';
const A = require('./_assert.js');
const { ownerReport, span } = require('../sidecar/company-owner.js');
const now = new Date(2026, 5, 17, 12).getTime(), at = (d, h) => new Date(2026, 5, d, h || 9).getTime();   // Wednesday 17 June 2026
A.eq([span('week', '2026-06-17').fromDay, span('week', '2026-06-17').toDay, span('month', '2026-02-10').toDay, span('year', '2026-06-17').next].join(), '2026-06-15,2026-06-21,2026-02-28,2027-01-01', 'calendar periods');
const work = () => ({ projects: [{ id: 'P1', name: 'Shop', status: 'active', late: true, decisions: [{ ts: at(16), by: 'agent', text: 'one page' }] }], targetAed: 0, notes: [], expected: [{ milli: 9e6, currency: 'AED', date: '2026-06-01' }], approvals: [{ status: 'waiting' }, { status: 'approved' }],
  tasks: [{ id: 'T2', projectId: 'P1', title: 'Draw', assignee: 'ann', status: 'done', late: false, waitsFor: [], tries: 1, createdAt: at(1), outputs: [{ version: 1, by: 'ann', ts: at(16), kind: 'file' }, { version: 2, by: 'ann', ts: at(17), kind: 'file' }], reviews: [{ version: 1, verdict: 'reject', reason: 'no colour', by: 'boss', ts: at(16) }, { version: 2, verdict: 'accept', reason: 'ok', by: 'boss', ts: at(17) }] },
    { id: 'T3', projectId: 'P1', title: 'Tell', assignee: 'ann', status: 'review', late: true, waitsFor: [], tries: 1, createdAt: at(17), outputs: [], reviews: [] }] });
const run = (agentId, d, reason, extra) => Object.assign({ runId: agentId + d, agentId, ts: at(d), reason, outcome: reason === 'done' ? 'succeeded' : 'failed' }, extra);
const base = { now, departments: [{ id: 'build', members: ['boss', 'ann'] }], departmentOf: id => id === 'ann' ? { id: 'build' } : null, roster: [{ id: 'ann', name: 'ANN' }, { id: 'idle', name: 'IDLE' }],
  entries: [{ kind: 'revenue', milli: 5e6, currency: 'AED', date: '2026-06-17' }, { kind: 'revenue', milli: 7e6, currency: 'AED', date: '2026-03-02' }, { kind: 'expense', milli: 1e6, currency: 'AED', date: '2026-06-02' }, { kind: 'revenue', milli: 99e6, currency: 'AED', date: '2026-06-17', void: 'typo' }],
  runs: [run('ann', 17, 'done'), run('ann', 17, 'error'), run('ann', 10, 'done'), run('gone', 17, 'done', { taintedBy: 'web.fetch' }), run('ann', 17, 'done', { internal: true })], spend: [{ agentId: 'ann', ts: at(17), usd: 0.5 }, { agentId: 'ann', ts: at(17), usd: 3, unmetered: true }, { agentId: 'ann', ts: at(17), usd: 0, unpriced: true }] };
const get = (period, extra) => ownerReport(Object.assign({}, base, { period, work: work() }, extra));
const d = get('day'), m = get('month'), y = get('year');
A.eq([d.money.AED.revenue, m.money.AED.revenue - m.money.AED.expense, y.money.AED.revenue].join(), '5000000,4000000,12000000', 'collected money by day, month and year; a voided entry counts nowhere');
A.eq(m.expected.AED.milli + ' ' + m.expected.AED.overdue, '9000000 1', 'expected money is its own block, with what is overdue');
A.eq(m.projection, null, 'one day with a sale is no basis for an estimate');
A.eq(get('month', { entries: [1, 2, 3, 4, 5].map(n => ({ kind: 'revenue', milli: 1e6, currency: 'AED', date: '2026-06-0' + n })) }).projection.AED, Math.round(5e6 / 17 * 30), 'five days are: the same pace to the end of the month');
A.eq(m.stages.filter(s => s.reached).length + ' ' + get('month', { entries: [] }).stages.filter(s => s.reached).length, '1 0', 'the first sale is reached by a recorded sale only');
const ann = d.agents.find(a => a.id === 'ann'), idle = d.agents.find(a => a.id === 'idle');
A.eq([ann.runs, ann.finished, ann.unfinished, ann.accepted, ann.rejected, ann.spendUsd].join(), '2,1,1,1,0,0.5', 'an agent\'s line is its own recorded runs, reviews and spend');
A.eq(idle.runs + idle.lastRunAt, 0, 'an agent that never ran shows nothing');
A.eq(d.others.runs, 1, 'a run of an agent that is gone is still counted'); A.eq(d.spend.unpriced + ' ' + d.spend.usd, '1 0.5', 'an unknown cost is counted as unknown');
A.eq([d.attention.approvals, d.attention.reviews, d.attention.late, d.attention.lateProjects, d.attention.readOutside].join(), '1,1,1,1,1', 'what needs the owner'); A.eq(d.jams[0].id + d.jams[0].review, 'build1', 'where work piles up');
const wk = get('week'); A.eq([wk.work.handedIn, wk.work.accepted, wk.work.rejected, wk.work.reasons[0].reason, wk.work.decisions.length].join(), '2,1,1,no colour,1', 'the week\'s work, its reasons and decisions');
const full = { runs: Array.from({ length: 10000 }, (_, i) => run('ann', 10 + i % 7, 'done')) };
A.ok(!m.partial && get('month', full).partial && !get('day', full).partial, 'only a full history that starts inside the period makes it incomplete'); A.eq(get('nope', { date: '2026-13-45' }).period + get('day', { date: 'x' }).date, 'month2026-06-17', 'bad input falls back to this month and today');
A.report('company-owner');
