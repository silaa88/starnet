'use strict';
/* THE REAL-MODEL TRIAL (scripts/company-live.mjs): its graders must fail bad work, not only pass good work, and its standing answers must
   refuse everything but files and team work. No station and no model here; the whole path is rehearsed with --base. */
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), A = require('./_assert.js');
(async () => {
  const T = await import('../scripts/company-live.mjs');
  A.eq(['fs.write', 'fs_edit', 'team.dispatch'].map(tool => T.judge({ tool })), ['once', 'once', 'once'], 'files and team work');
  A.eq(['shell.exec', 'web_request', 'browser.navigate', 'channel.send', 'connector.call', 'fs.delete', '', undefined].map(tool => T.judge({ tool })).every(x => x === 'deny'), true, 'everything else is refused');
  A.eq(T.judge(null), 'deny', 'a card nobody can read is refused');

  // the arithmetic, by hand: 12/(1-.1-.4)=24 · 7.5/.55=13.636→13.64 · 40/.475=84.21→84.22 · 3.2/.4=8
  A.eq(T.ITEMS.map(([, c, f]) => T.fair(c, f)), [24, 13.64, 84.22, 8], 'the right prices');
  for (const [, c, f] of T.ITEMS) { const p = T.fair(c, f), keeps = x => (x * (1 - f) - c) / x; A.eq(keeps(p) >= 0.4 - 1e-9 && keeps(p - 0.01) < 0.4, true, 'the lowest price that keeps 40%: ' + p); }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'live-')), put = (f, x) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), x); };
  try {
    const ad = 'سعر هذا المنتج 24 دولارًا وهو سعر واضح بلا إضافات '.repeat(5), dep = id => id.split('-')[0];
    const task = (id, who, more) => Object.assign({ id, projectId: 'P1', assignee: who, status: 'done', runs: [{ agentId: who }], dependsOn: [] }, more);
    const work = (a, b) => ({ projects: [{ id: 'P1', name: 'Model check' }], tasks: [task('T1', 'commerce-price', a), task('T2', 'creative-quill', { dependsOn: ['T1'], ...b })] });
    const grade = (w = work()) => { const g = T.gradeJob({ dir, work: w, departmentOf: dep }); return [g.score, Object.keys(g.checks).filter(k => !g.checks[k])]; };
    put('prices.json', '{"A":24,"B":13.64,"C":84.22,"D":8}'); put('ad.md', ad);
    A.eq(grade(), [9, []], 'good work passes');
    A.eq(grade(work({ status: 'review' }))[1], ['every task accepted after review'], 'work nobody accepted');
    A.eq(grade(work({ runs: [{ agentId: 'agent' }] }))[1], ['work done by the member, not the lead'], 'the lead did it alone');
    A.eq(grade({ projects: [], tasks: [] })[0] <= 4, true, 'files without a tracked project');
    put('prices.json', '{"A":24,"B":13.63,"C":84.22,"D":8}'); A.eq(grade()[1], ['all four prices right'], 'one cent short');
    put('prices.json', 'not json'); A.eq(grade()[1], ['all four prices right'], 'a file that is not JSON');
    put('ad.md', ad.replace('24', '25').slice(0, 40) + ' Sale'); A.eq(grade()[0], 5, 'a short advert with Latin letters and another price');

    const good = { 'research.md': 'بحث '.repeat(30) + 'https://shop.test/a', 'product/index.html': '<!doctype html><html lang="ar" dir="rtl"><style>@media print{b{display:none}}</style><script>localStorage.setItem("a",1)</script>' + 'x'.repeat(80),
      'product/README.md': 'ك '.repeat(60), 'product/LICENSE.md': 'ش '.repeat(60), 'pricing.json': JSON.stringify({ currency: 'USD', price: 12, launchPrice: 9, floor: 7, why: 'compared with the shops in research.md', assumptions: ['fee 10%'] }), 'listing.md': 'السعر $12 '.repeat(20), 'marketing.md': 'خ '.repeat(60), 'qa.md': 'ف '.repeat(60),
      'finance.json': JSON.stringify({ currency: 'USD', price: 12, feePercent: 10, feeFixed: 0.5, otherPerSale: 0, netPerSale: 10.3, marginPercent: 85.83, fixedCost: 5, breakEvenSales: 1, assumptions: ['fee 10%'] }), 'finance.md': 'ح '.repeat(60), 'legal.md': 'ق '.repeat(60), 'performance.md': 'د '.repeat(60), 'growth.md': 'ن '.repeat(60) };
    const seen = 'result https://www.shop.test/a/ Planner $12', check = (over = {}, s = seen) => { for (const [f, x] of Object.entries({ ...good, ...over })) put(f, x); const g = T.gradeProduct(dir, s); return Object.keys(g.checks).filter(k => !g.checks[k]); };
    A.eq(check(), [], 'a good product passes');
    A.eq(check({}, 'nothing was found'), ['every source was really seen'], 'an invented source');
    A.eq(check({ 'research.md': 'بحث '.repeat(30) }), ['every source was really seen'], 'research without sources');
    A.eq(check({ 'listing.md': 'السعر $15 '.repeat(20) }), ['listing shows the same price or none'], 'two prices');
    A.eq(check({ 'product/index.html': good['product/index.html'].replace('<style>', '<script src="https://cdn.test/x.js"></script><style>') }), ['page loads nothing from outside'], 'a page that needs the internet');
    A.eq(check({ 'product/index.html': good['product/index.html'].replace('setItem(', 'setItem((') }), ['page scripts are valid'], 'a page that cannot run');
    A.eq(check({ 'qa.md': 'TODO '.repeat(30) }), ['no placeholder text'], 'unfinished text');
    A.eq(check({ 'pricing.json': JSON.stringify({ price: 5, launchPrice: 9, floor: 7, why: 'x'.repeat(80), assumptions: ['a'] }), 'listing.md': 'و '.repeat(60) }), ['price is usable', 'accounts add up'], 'a price under its floor, and accounts for another');
    const books = over => ({ 'finance.json': JSON.stringify({ ...JSON.parse(good['finance.json']), ...over }) });
    A.eq(check(books({ netPerSale: 11 })), ['accounts add up'], 'a net figure that forgets a fee');
    A.eq(check(books({ price: 20, netPerSale: 17.5, marginPercent: 87.5 })), ['accounts add up'], 'accounts for another price');
    A.eq(check(books({ breakEvenSales: 0 })), ['accounts add up'], 'a break-even that covers nothing');
    A.eq(check({ 'legal.md': '' }), ['all files exist'], 'no legal review');
    A.eq(T.STAGES.map((x, i) => x.order('P1').includes('Stage ' + (i + 1) + ' of ' + T.STAGES.length)), T.STAGES.map(() => true), 'the stages are numbered as they run');
    A.eq(T.gradeProduct(path.join(dir, 'none')).score, 0, 'an empty folder scores nothing');

    // what was spent before counts against the approved amount, in every station of the folder
    A.eq(T.spentIn(dir), 0, 'nothing spent yet');
    put('stations/a-1/ledger.jsonl', '{"usd":1.25,"ts":1}\n{"usd":0.5,"ts":2}\n'); put('stations/b-1/ledger.jsonl', '{"usd":0.25,"ts":3}\nbroken');
    A.eq(T.spentIn(dir), 2, 'two stations added up');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  A.eq([T.roomFor(5, 0), T.roomFor(5, 1.5), T.roomFor(5, 4.3) < 0], [4.25, 2.75, true], 'the station may use 85% of what was approved, less what is spent');
  const c = T.costs([{ ts: 1, usd: 9, model: 'a', agentId: 'x-1' }, { ts: 5, usd: 0.1, tokens: 10, model: 'a', agentId: 'x-1' }, { ts: 6, usd: 0.2, tokens: 5, model: 'b', agentId: 'y-1', unpriced: true }], id => id.split('-')[0], 2);
  A.eq([c.usd, c.runs, c.unpriced, c.byModel.a.usd, c.byDepartment.y.usd, c.byAgent['x-1'].tokens], [0.3, 2, 1, 0.1, 0.2, 10], 'the cost of this run only, by model, department and agent');
  A.report('company-live');
})();
