/* node test/remote-company.test.js — the company on a paired phone: what it is shown, which requests it may answer, the stop, and the page's Arabic. */
'use strict';
const A = require('./_assert.js'), fs = require('fs'), path = require('path');
const { makeWork } = require('../sidecar/company-work.js'), { makeRemoteCompany, wireRemoteCompany } = require('../sidecar/remote/company.js'), { makeGateway } = require('../sidecar/remote/gateway.js');
(async () => {
  const departments = [{ id: 'build', manager: 'boss', members: ['boss', 'ann'] }];
  const company = { active: () => true, live: () => [{ runId: 'r1', agentId: 'ann' }, { runId: 'gone', agentId: 'boss' }], departments: () => departments, departmentOf: id => departments.find(d => d.members.includes(id)) || null, managerScope: () => null };
  let disk = {}, halts = 0, broken = false; const asked = [];
  const work = makeWork({ now: () => 1e12, company, fileFacts: () => null, spendByRun: () => ({ usd: 0.25, unpriced: 0 }), onAsk: a => asked.push(a.id),
    store: { load: () => ({ value: disk }), save: v => ({ value: (disk = JSON.parse(JSON.stringify(v))) }) } });
  const phone = makeRemoteCompany({ redact: s => String(s).replace(/sk-\w+/g, '[key]'), nameOf: id => id.toUpperCase(), company, work, liveRunIds: () => ['r1'], active: () => 1, max: () => 5, stopped: () => halts > 0,
    money: () => { if (broken) throw new Error('ledger'); return { today: 0.1, total: 0.4, cap: 5, known: true }; }, halt: () => { halts += 1; return { halted: 1 }; } });
  const gw = makeGateway({ host: {}, approvals: { size: () => 0 }, company: phone, now: () => 1 }), call = (verb, args) => gw.call({ verb, args }, { deviceId: 'd1' });

  work.createProject('commander', { name: 'Planner', goal: 'Sell a planner', ownerId: 'boss', budgetUsd: 2 });
  const asks = [work.ask('ann', { kind: 'spend', title: 'Buy a font', detail: 'One licence, with sk-abc123 in the text', amount: 12, currency: 'USD' }), work.ask('boss', { kind: 'publish', title: 'Publish the page', detail: 'The shop page goes live', tool: 'web_request' }), work.ask('boss', { kind: 'refund', title: 'Refund', detail: 'One order', amount: 3, currency: 'USD', taintedBy: 'https://x.test' })];
  A.eq(asks.map(a => a.ok), [true, true, true], 'three requests'); A.eq(work.ask('ann', { kind: 'spend', title: 'Buy a font', detail: 'again', amount: 12, currency: 'USD' }).already, true, 'the same request once');
  A.eq(asked, asks.map(a => a.approval.id), 'the phone is told once per request');

  const first = await call('company'), c = first.data; A.eq(first.error, undefined, 'the overview answers');
  A.eq([c.agents, c.departments, c.active, c.max, c.stopped], [2, 1, 1, 5, false], 'the company in numbers');
  A.eq(c.working.map(w => w.name), ['ANN'], 'only a run the station really has is shown as working');
  A.eq([c.projects[0].name, c.projects[0].budgetUsd, c.projects[0].spentUsd, c.projects[0].percent], ['Planner', 2, 0.25, null], 'a project, its money, and no invented percentage');
  const [ref, pub, font] = c.asks.map(a => [a.by, a.amount, a.desk, a.outside]);
  A.eq([font, pub, ref], [['ANN', '12.00 USD', false, false], ['BOSS', '', true, false], ['BOSS', '3.00 USD', false, true]], 'who asks, how much, which one belongs to the desk, which one read outside content');
  A.eq(/sk-abc/.test(JSON.stringify(c)), false, 'a key inside a text never reaches the phone');

  const id = i => asks[i].approval.id, status = i => work.raw().approvals.find(a => a.id === id(i)).status;
  A.eq([(await call('companyAnswer', { id: id(1), verdict: 'approve' })).ok, status(1)], [false, 'waiting'], 'a request that opens an outside action is not approved from a phone');
  A.eq([(await call('companyAnswer', { id: id(1), verdict: 'reject' })).ok, status(1)], [true, 'rejected'], 'but it can be refused there');
  A.eq([(await call('companyAnswer', { id: id(0), verdict: 'approve', note: 'one licence' })).ok, status(0)], [true, 'approved'], 'an ordinary request is answered');
  A.eq((await call('companyAnswer', { id: id(0), verdict: 'reject' })).ok, false, 'and answered once');
  A.eq([(await call('companyAnswer', { id: id(2), verdict: 'full' })).ok, (await call('companyAnswer', { id: 'A999', verdict: 'approve' })).ok, (await call('companyAnswer', {})).ok, status(2)], [false, false, false, 'waiting'], 'nothing else is an answer');

  A.eq([(await call('halt', {})).ok, (await call('halt', { sure: 'true' })).ok, halts], [false, false, 0], 'the stop needs a clear yes');
  A.eq([(await call('halt', { sure: true })).ok, halts, (await call('company')).data.stopped], [true, 1, true], 'and then stops the station');
  A.eq(gw.verbs.filter(v => /resume|unhalt|arm|project|task|org|cap|key/i.test(v)), ['pushKey'], 'a phone has no verb that starts things again, changes the chart or a limit');
  broken = true; A.eq((await call('company')).data.money, null, 'money that cannot be read is said to be unread, not zero');
  A.eq((await makeGateway({ host: {}, approvals: {}, now: () => 1 }).call({ verb: 'halt', args: { sure: true } }, {})).ok, false, 'a station without the company part says so');

  const sent = [], wired = wireRemoteCompany({ redact: s => String(s).replace(/sk-\w+/g, '[key]'), nameOf: id => id.toUpperCase(), broadcast: e => sent.push(e.type), push: m => sent.push(m.title, m.body, m.url), host: () => ({}) });
  wired.asked({ id: 'A9', by: 'ann', title: 'Buy sk-abc123', detail: 'private words' });
  A.eq(sent, ['company.ask', 'ANN needs your OK', 'Buy [key]', '#company'], 'a new request taps the phone with its title and nothing more');

  /* the page's Arabic */
  const app = fs.readFileSync(path.join(__dirname, '../relay/app/app.js'), 'utf8'), { list, rules } = require('../relay/app/ar.js'), I18n = require('../frontend/app/i18n.js'); I18n._use(list, rules);
  A.eq(Object.entries(list).filter(([k, v]) => !/[\u0600-\u06ff]/.test(v) || (k.match(/#/g) || []).length !== (v.match(/#/g) || []).length), [], 'every entry is Arabic and keeps its numbers');
  const part = app.slice(app.indexOf('the company: what waits for the Commander'), app.indexOf('function openThread(')), said = [...part.matchAll(/'([A-Z][^'\\]{2,})'/g)].map(m => m[1].replace(/ · $/, ''));
  A.ok(said.length > 30, 'the company tab\'s words were found'); A.eq(said.filter(s => !I18n.tr(s) && !I18n.tr(s + ' · 3')), [], 'every word on the company tab has its Arabic');
  A.eq([I18n.tr('ATLAS wants to write research.md'), I18n.tr('3 of 4 tasks accepted'), I18n.tr('Station offline. Showing what it last reported, 5m ago.')], ['ATLAS يطلب كتابة research.md', 'قُبلت 3 من 4 مهام', 'المحطة غير متصلة. المعروض آخر ما أبلغت به قبل 5 د.'], 'sentences with a name or a number inside');
  A.report('remote-company');
})();
