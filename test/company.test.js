/* node test/company.test.js — the company module: the chart, the delegation rule, the waiting line, the lent slot, the books. */
'use strict';
const A = require('./_assert.js');
const { makeCompany, makeAdmission, makeSlot, cleanOrg, parseAmount } = require('../sidecar/company.js');
const { makeConcurrencyGate } = require('../sidecar/concurrency.js');
const tick = () => new Promise(r => setImmediate(r));

const ORG = { departments: [
  { id: 'exec', en: 'Executive', ar: 'الإدارة', manager: 'axis', members: ['agent', 'axis', 'vision'] },
  { id: 'sales', en: 'Sales', ar: 'المبيعات', manager: 'mercury', members: ['mercury', 'price', 'ship'], priority: 'high' }
] };
let clock = Date.UTC(2026, 5, 15, 12), n = 0;
function station(rows) {
  let saved = { departments: [] };
  const disk = rows || [];
  return { disk, c: makeCompany({ now: () => clock, newId: () => 'id' + (++n),
    store: { load: () => ({ value: saved }), save: v => ({ value: (saved = JSON.parse(JSON.stringify(v))) }) },
    books: { readAll: () => disk.slice(), append: r => disk.push(r) } }) };
}

(async () => {
  // the chart
  A.ok(cleanOrg(ORG).ok, 'a good chart is taken');
  const broken = (fn, why) => { const o = JSON.parse(JSON.stringify(ORG)); fn(o.departments); A.ok(!cleanOrg(o).ok, why); };
  broken(d => { d[1].members.push('vision'); }, 'an agent sits in one department only');
  broken(d => { d[0].manager = 'agent'; }, 'the lead manages no department');
  broken(d => { d[1].manager = 'axis'; }, 'a manager belongs to its own department');
  broken(d => { d[1].id = 'exec'; }, 'department ids are unique');
  broken(d => { d[1].members.push('../x'); }, 'an id that is not an agent id is refused');

  // who may delegate
  const { c, disk } = station();
  const run = (agentId, delegatedBy, isTask) => c.managerScope({ agentId, delegatedBy, isTask: isTask !== false });
  A.eq(run('mercury', 'agent'), null, 'no chart, no manager power');
  A.ok(c.setOrg(ORG).ok, 'the chart is saved');
  A.eq(run('mercury', 'agent').id, 'sales', 'a manager the lead sent work to may delegate');
  A.eq(run('price', 'agent'), null, 'a member may not');
  A.eq(run('price', 'mercury'), null, 'a member its manager sent work to may not: depth two');
  A.eq(run('mercury', 'axis'), null, 'a manager another agent sent may not');
  A.eq(run('mercury', ''), null, 'a manager nobody sent gets nothing extra');
  A.eq(run('mercury', 'agent', false), null, 'a chat turn is not a job');
  const roster = new Map([['agent', { name: 'ATLAS' }], ['axis', { name: 'AXIS' }], ['vision', { name: 'VISION' }], ['mercury', { name: 'MERCURY' }], ['price', { name: 'PRICE' }], ['loose', { name: 'LOOSE' }]]);
  A.eq([...c.crewOf(c.departmentOf('mercury'), roster).keys()].join(), 'mercury,price', 'a manager sees only its own agents who are aboard');
  A.eq([...c.crewOf(c.departmentOf('axis'), roster).keys()].join(), 'axis,vision', 'never the lead, even in the lead\'s own department');
  const brief = c.leadBrief(roster);
  A.ok(brief.text.includes('mercury (MERCURY, manager, high priority) — team: PRICE') && !brief.text.includes('SHIP'), 'the lead is told the managers and who is really aboard');
  A.ok(!brief.listed.has('loose'), 'an agent outside every department stays in the plain list');
  A.eq(c.priorityOf('price', ''), 'high', 'work takes its department\'s priority');
  A.eq(c.priorityOf('price', 'low'), 'low', 'and its own when it has one');

  // the waiting line
  const gate = makeConcurrencyGate({ max: 1 }), line = makeAdmission(gate), order = [];
  A.eq(await line.enter('a', {}), true, 'a free slot is taken at once');
  const stop = new AbortController();
  line.enter('low', { rank: 3 }).then(g => order.push('low:' + g));
  line.enter('gone', { rank: 0, signal: stop.signal }).then(g => order.push('gone:' + g));
  line.enter('n1', { rank: 2 }).then(g => order.push('n1:' + g));
  line.enter('n2', { rank: 2 }).then(g => order.push('n2:' + g));
  line.enter('urgent', { rank: 0 }).then(g => order.push('urgent:' + g));
  stop.abort(); await tick();
  A.eq(line.waiting().length, 4, 'a stopped wait leaves the line');
  for (const id of ['a', 'urgent', 'n1', 'n2', 'low']) { line.leave(id); await tick(); }
  A.eq(order.join(), 'gone:false,urgent:true,n1:true,n2:true,low:true', 'by priority, then by arrival');
  A.eq(gate.active(), 0, 'no slot leaks');

  // managers fill every slot, then each needs one for its team: nobody stands still, and the cap holds throughout
  const g2 = makeConcurrencyGate({ max: 2 }), l2 = makeAdmission(g2); let peak = 0, done = 0, thinking = 0;
  const think = async () => { thinking++; peak = Math.max(peak, thinking); await tick(); thinking--; };
  const member = async id => { await l2.enter(id, { rank: 2 }); await think(); done++; l2.leave(id); };
  const manager = async (id, k) => {
    await l2.enter(id, { rank: 2 }); const slot = makeSlot(l2, id); await think();
    await Promise.all(Array.from({ length: k }, (_, i) => slot.whileWorkerRuns(() => member(id + i))));
    await think(); slot.release();
  };
  await Promise.all([manager('m1', 3), manager('m2', 3), manager('m3', 3)]);
  A.eq(done, 9, 'every member ran');
  A.ok(peak <= 2, 'never more than the cap at work (peak ' + peak + ')');
  A.eq(g2.active(), 0, 'every slot came back');
  // a manager stopped while it waits for its slot back holds nothing and frees nothing twice
  const g3 = makeConcurrencyGate({ max: 1 }), l3 = makeAdmission(g3), ac = new AbortController();
  await l3.enter('m', {}); const slot = makeSlot(l3, 'm', ac.signal);
  const wait = slot.whileWorkerRuns(async () => { await l3.enter('x', {}); });
  await tick(); ac.abort(); await wait; slot.release();
  A.eq(g3.inFlight('x'), 1, 'the other agent keeps its slot');

  // the books
  A.eq(parseAmount('12.345'), 12345, 'three decimals are kept');
  for (const v of ['0', '-5', '1e9', '1.2345', 'abc', '', null]) A.eq(parseAmount(v), null, 'not an amount: ' + v);
  const base = { kind: 'revenue', amount: '100.10', currency: 'aed', date: '2026-06-14', departmentId: 'sales', reference: 'INV-1' };
  A.ok(!c.record(Object.assign({}, base, { reference: ' ' })).ok, 'revenue without a reference is refused');
  A.ok(!c.record(Object.assign({}, base, { date: '2026-02-30' })).ok, 'a date that does not exist is refused');
  A.ok(!c.record(Object.assign({}, base, { date: '2026-08-01' })).ok, 'money that has not moved yet is refused');
  A.ok(!c.record(Object.assign({}, base, { departmentId: 'nope' })).ok, 'an unknown department is refused');
  A.eq(disk.length, 0, 'a refused entry writes nothing');
  const sale = c.record(base).entry;
  c.record(Object.assign({}, base, { amount: '0.20', reference: 'INV-2' }));
  c.record({ kind: 'expense', amount: '30', currency: 'USD', date: '2026-06-14', note: 'hosting' });
  const day = 86400000, runs = [
    { runId: '1', agentId: 'price', reason: 'done', ts: clock - 1000 }, { runId: '2', agentId: 'price', reason: 'error', ts: clock - 1000 },
    { runId: '3', agentId: 'loose', reason: 'cancelled', ts: clock - 1000 }, { runId: '4', agentId: 'price', reason: 'done', ts: clock - 9 * day }, { runId: '5', agentId: 'price', reason: 'done', internal: true, ts: clock }];
  const spend = [{ agentId: 'price', usd: 0.5, ts: clock }, { agentId: 'price', usd: 9, unmetered: true, ts: clock }, { agentId: 'loose', usd: 0.25, unpriced: true, ts: clock }];
  let r = c.report({ days: 7, runs, spend }), s = r.departments.find(d => d.id === 'sales');
  A.eq([s.runs, s.finished, s.unfinished, s.spendUsd, s.planCharges].join(), '2,1,1,0.5,1', 'a department\'s own runs and paid spend, in the period');
  A.eq(s.money.AED.revenue, 100300, 'revenue adds up exactly');
  const ends = c.report({ days: 0, spend: [], runs: ['empty', 'asked', 'cut_short', 'succeeded'].map((outcome, i) => ({ runId: 'o' + i, agentId: 'price', reason: 'done', outcome, ts: clock })) }).total;
  A.eq([ends.finished, ends.waitingOnYou, ends.unfinished].join(), '1,1,2', 'an empty or cut short answer is not counted as finished, though its turn ended "done"');
  A.eq(r.other.halted, 1, 'work outside the departments has its own line');
  A.eq(r.total.spendUsd, 0.75, 'and the lines add up to the total');
  A.eq(r.total.unpricedCharges, 1, 'a run whose cost is unknown is counted as unknown');
  A.eq(JSON.stringify(r.total.money), '{"AED":{"revenue":100300,"expense":0},"USD":{"revenue":0,"expense":30000}}', 'currencies are never mixed');
  A.eq(c.report({ days: 0, runs, spend }).total.runs, 4, 'everything: older runs too, self-talk never');
  A.ok(!c.voidEntry({ id: sale.id }).ok, 'a void says why');
  A.ok(c.voidEntry({ id: sale.id, reason: 'typed twice' }).ok, 'an entry can be voided');
  A.ok(!c.voidEntry({ id: sale.id, reason: 'again' }).ok, 'once');
  A.eq(c.report({ days: 0 }).total.money.AED.revenue, 200, 'a void entry stops counting');
  A.eq(c.entries().find(e => e.id === sale.id).void, 'typed twice', 'and stays on record');
  A.eq(station(disk).c.entries().length, 3, 'the books come back after a restart');
  const torn = makeCompany({ now: () => clock, newId: () => 'x', store: { load: () => ({ value: { departments: [] } }) }, books: { readAll() { throw new Error('torn'); }, append() { throw new Error('must not write'); } } });
  A.ok(!torn.record(base).ok && torn.report({}).booksError, 'unreadable books say so and take nothing new');

  // the shipped company
  const data = require('../frontend/app/companydata.js').departments, all = data.flatMap(d => d.agents);
  A.eq(data.length + ' ' + all.length + ' ' + new Set(all.map(a => a.name)).size + ' ' + new Set(all.map(a => a.id)).size, '20 170 170 170', '20 departments, 170 agents, no duplicate');
  A.ok(cleanOrg({ departments: data.map(d => ({ id: d.id, en: d.en, ar: d.ar, manager: d.manager, members: d.agents.map(a => a.id) })) }).ok, 'the shipped chart is valid');
  A.eq(all.filter(a => a.id === 'agent').map(a => a.name).join(), 'ATLAS', 'ATLAS is the lead');
  A.eq(require('child_process').spawnSync(process.execPath, [require('path').join(__dirname, '../company/build.mjs'), '--check']).status, 0, 'the generated files match company/departments.json');
  A.report('company');
})().catch(e => { console.error(e); process.exit(1); });
