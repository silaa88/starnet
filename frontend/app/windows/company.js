/* STARNET — windows/company.js : the COMPANY window, in Arabic and English (right to left in Arabic).
     OVERVIEW   departments, their managers and priority, who is at work and on what, who waits, today's spend, STOP ALL
     AGENTS     every agent with its department, status and present task
     MONEY      the entries the Commander records; revenue needs a reference; a mistake is voided, never deleted
     REPORTS    runs, model spend and recorded money per department
     SET UP     recruits the missing agents, builds their rooms and saves the chart
   Everything shown comes from the station (/api/company, /api/budget/status) or the live crew. Nothing is estimated: a read
   that failed says so and an unknown cost is shown as unknown. Registers through StationUI.registerWindow. */
'use strict';
(() => {
  if (typeof StationUI === 'undefined' || !StationUI.registerWindow) return;
  const H = StationUI.h, esc = H.esc, LANG_KEY = 'starnet.company.lang';
  // key: [English, Arabic]
  const T = {
    overview: ['OVERVIEW', 'نظرة عامة'], agents: ['AGENTS', 'الموظفون'], money: ['MONEY', 'المال'], reports: ['REPORTS', 'التقارير'], setup: ['SET UP', 'الإعداد'],
    working: ['Working', 'يعملون الآن'], waiting: ['Waiting', 'في الانتظار'], standby: ['Standby', 'استعداد'], aboard: ['Aboard', 'على المحطة'], cap: ['At once', 'الحد المتزامن'], noCap: ['no limit', 'بلا حد'],
    spentToday: ['Model spend, 24 h', 'إنفاق النماذج، 24 ساعة'], dayLimit: ['Daily limit (USD)', 'الحد اليومي (دولار)'], save: ['SAVE', 'حفظ'], saved: ['Saved.', 'تم الحفظ.'], unknown: ['unknown', 'غير معروف'],
    stopAll: ['STOP ALL AGENTS', 'إيقاف جميع الوكلاء'], stopAsk: ['Press again to stop everyone', 'اضغط مرة أخرى لإيقاف الجميع'], haltSent: ['Every agent was told to stop.', 'صدر أمر الإيقاف لجميع الوكلاء.'],
    names: ['NAMES ON THE FLOOR', 'الأسماء على الأرضية'], on: ['ON', 'ظاهرة'], off: ['OFF', 'مخفية'],
    department: ['Department', 'القسم'], manager: ['Manager', 'المدير'], priority: ['Priority', 'الأولوية'], agent: ['Agent', 'الموظف'], status: ['Status', 'الحالة'], task: ['Present task', 'المهمة الحالية'], from: ['sent by', 'من'],
    atWork: ['Working', 'يعمل الآن'], team: ['Waiting for the team', 'بانتظار الفريق'], queuedOne: ['Waiting', 'في الانتظار'],
    urgent: ['Urgent', 'عاجل'], high: ['High', 'مرتفع'], normal: ['Normal', 'عادي'], low: ['Low', 'منخفض'],
    resuming: ['waiting to continue', 'ينتظر ليكمل'], absent: ['not aboard', 'غير موجود'], ceo: ['CEO', 'الرئيس التنفيذي'],
    noCompany: ['No company is set up yet. SET UP adds the 20 departments.', 'لم تُنشأ الشركة بعد. من «الإعداد» تُضاف الأقسام العشرون.'],
    search: ['Search a name, department or task', 'ابحث باسم أو قسم أو مهمة'], none: ['Nothing to show.', 'لا شيء للعرض.'],
    offline: ['The station did not answer. What you see may be out of date.', 'لم ترد المحطة. قد يكون المعروض قديما.'],
    kind: ['Type', 'النوع'], revenue: ['Revenue', 'إيراد'], expense: ['Expense', 'مصروف'], amount: ['Amount', 'المبلغ'], currency: ['Currency', 'العملة'], date: ['Date', 'التاريخ'],
    reference: ['Reference', 'المرجع'], refHint: ['invoice, order or transaction number', 'رقم فاتورة أو طلب أو معاملة'], note: ['Note', 'ملاحظة'], add: ['RECORD', 'تسجيل'], company: ['Whole company', 'الشركة كلها'],
    moneyNote: ['Record only money that has really moved. Agents cannot add entries.', 'سجّل فقط المال الذي تحرك فعلا. لا يستطيع الوكلاء إضافة قيود.'],
    void: ['VOID', 'إلغاء'], voidWhy: ['Why is it void?', 'سبب الإلغاء؟'], voided: ['void', 'ملغى'],
    d1: ['24 hours', '24 ساعة'], d7: ['7 days', '7 أيام'], d30: ['30 days', '30 يوما'], d0: ['Everything kept', 'كل المحفوظ'],
    runs: ['Runs', 'التشغيلات'], ended: ['Ended normally', 'انتهت طبيعيا'], askedYou: ['Asked you', 'سألتك'], unfinishedRuns: ['Did not finish', 'لم تكتمل'], haltedRuns: ['Stopped', 'أُوقفت'], spend: ['Model spend', 'إنفاق النماذج'],
    net: ['Net', 'الصافي'], other: ['Outside departments', 'خارج الأقسام'], total: ['Total', 'المجموع'], unpriced: ['model charges of unknown cost', 'قيود تكلفتها غير معروفة'], plan: ['on a plan or local model', 'باشتراك أو نموذج محلي'],
    reportNote: ['"Ended normally" means the agent finished its turn. It does not prove the work is right: open the result and check it. Model spend is not in the recorded expenses.', '«انتهت طبيعيا» تعني أن الوكيل أنهى دوره، ولا تثبت صحة العمل: افتح النتيجة وراجعها. إنفاق النماذج غير محسوب ضمن المصروفات المسجلة.'],
    setupIntro: ['The company is 20 departments and 170 agents, ATLAS and the 20 managers included.', 'الشركة 20 قسما و170 موظفا، ومنهم ATLAS والمديرون العشرون.'],
    already: ['already aboard', 'موجودون'], toAdd: ['to recruit', 'سيُضافون'], toRename: ['Your lead will be renamed ATLAS.', 'سيُعاد تسمية قائد المحطة إلى ATLAS.'],
    setupKeeps: ['Your other agents, desks and rooms stay as they are. New agents ask before consequential actions, and nobody starts working by themselves.', 'يبقى وكلاؤك ومكاتبك وغرفك كما هي. يطلب الوكلاء الجدد الموافقة قبل الإجراءات المهمة، ولا يبدأ أحد العمل من تلقاء نفسه.'],
    build: ['SET UP THE COMPANY', 'إنشاء الشركة'], recruiting: ['Recruiting', 'جار إضافة'], building: ['Building rooms…', 'جار بناء الغرف…'], charting: ['Saving the chart: confirm it if StarNet asks…', 'جار حفظ الهيكل: أكّده إذا طلب StarNet ذلك…'],
    ready: ['The company is ready.', 'الشركة جاهزة.'], five: ['Limit agents at work to 5 (from the next start of StarNet)', 'حصر العاملين معا في 5 (من التشغيل التالي لـStarNet)'],
    chartFailed: ['The chart was not saved, so managers cannot delegate yet:', 'لم يُحفظ الهيكل، فلا يستطيع المديرون التفويض بعد:'], noDesk: ['without a desk', 'بلا مكتب']
  };
  let lang = 'en', tab = 'overview', data = null, budget = null, failed = false, timer = null, root = null, query = '', days = 7, armed = 0, busy = false, prioritySaving = Promise.resolve();
  try { lang = localStorage.getItem(LANG_KEY) || (/^ar\b/i.test(navigator.language || '') ? 'ar' : 'en'); } catch (_) { /* English */ }
  const t = k => (T[k] || [k, k])[lang === 'ar' ? 1 : 0];
  const deptName = d => lang === 'ar' ? d.ar : d.en;
  const usd = n => '$' + (Number(n) || 0).toFixed(2);
  const coin = milli => { const s = (Math.abs(milli) / 1000).toFixed(3).replace(/0$/, ''); return (milli < 0 ? '-' : '') + s; };
  const ltr = s => '<bdi dir="ltr">' + esc(s) + '</bdi>';
  const api = async (path, body) => {
    if (!body) return Harness.api.get(path);
    const r = await Harness.api.post(path, body); if (!r.ok) throw new Error(Harness.api.why(r)); return r.j;
  };
  const crew = () => (typeof App !== 'undefined' && App.agents) ? App.agents() : [];
  const nameOf = id => (crew().find(a => a.id === id) || {}).name || id;
  const $ = s => root && root.querySelector(s);

  async function load() {
    try {
      const [c, b] = await Promise.all([api('/api/company'), api('/api/budget/status').catch(() => null)]);
      data = c; budget = b; failed = false;
      if (typeof CrewTags !== 'undefined') CrewTags.setCompany(c.departments.length > 0);
    } catch (_) { failed = true; }
  }
  const table = (heads, rows) => rows.length ? '<div class="co-scroll"><table class="co-table"><thead><tr>' + heads.map(h => '<th scope="col">' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>' : '<p class="co-empty">' + esc(t('none')) + '</p>';
  const say = (msg, bad) => { const el = $('.co-say'); if (el) { el.textContent = msg || ''; el.classList.toggle('bad', !!bad); } };
  const live = () => new Map((data ? data.working : []).map(w => [w.agentId, w]));
  // a lead or manager whose own team is at work is waiting for it, not working
  const teamOut = () => new Set((data ? data.working : []).map(w => w.delegatedBy).filter(Boolean));
  const queued = () => new Map((data ? data.waiting : []).map(w => [w.agentId, w]));

  function overview() {
    const aboard = new Set(data.aboard), w = live(), q = queued(), out = teamOut(), atWork = id => w.has(id) && !q.has(id) && !out.has(id);
    const working = [...w.keys()].filter(atWork).length;
    const spent = budget && budget.spentToday != null ? usd(budget.spentToday) : t('unknown'), cap = budget && budget.caps ? budget.caps.perDay : null;
    const stat = (k, v) => '<div class="co-stat"><b>' + esc(v) + '</b><span>' + esc(t(k)) + '</span></div>';
    return '<div class="co-stats">' + stat('aboard', aboard.size) + stat('working', working) + stat('waiting', q.size) + stat('cap', data.max || t('noCap')) + stat('spentToday', spent) + '</div>'
      + '<div class="co-row"><label>' + esc(t('dayLimit')) + ' <input id="co-limit" type="number" min="0" step="1" value="' + esc(cap == null ? '' : cap) + '"></label><button type="button" class="bb sm" data-act="limit">' + esc(t('save')) + '</button>'
      + '<button type="button" class="bb sm" data-act="names">' + esc(t('names')) + ': ' + esc(t(CrewTags.isOn() ? 'on' : 'off')) + '</button><button type="button" class="bb sm co-stop" data-act="stop">' + esc(t(Date.now() < armed ? 'stopAsk' : 'stopAll')) + '</button></div>'
      + (data.departments.length ? table([t('department'), t('manager'), t('aboard'), t('working'), t('waiting'), t('priority')], data.departments.map(d => {
        const n = m => d.members.filter(id => m.has(id)).length;
        return '<tr><th scope="row">' + esc(deptName(d)) + '</th><td>' + ltr(nameOf(d.manager)) + (aboard.has(d.manager) ? '' : ' <span class="bad">' + esc(t('absent')) + '</span>') + '</td><td>' + d.members.filter(id => aboard.has(id)).length + ' / ' + d.members.length
          + '</td><td>' + d.members.filter(atWork).length + '</td><td>' + n(q) + '</td><td><select data-dept="' + esc(d.id) + '" aria-label="' + esc(t('priority') + ': ' + deptName(d)) + '">'
          + ['urgent', 'high', 'normal', 'low'].map(p => '<option value="' + p + '"' + (p === d.priority ? ' selected' : '') + '>' + esc(t(p)) + '</option>').join('') + '</select></td></tr>';
      })) : '<p class="co-empty">' + esc(t('noCompany')) + '</p>');
  }
  function agentRows() {
    const w = live(), q = queued(), out = teamOut(), where = new Map(data.departments.flatMap(d => d.members.map(m => [m, d])));
    const needle = query.trim().toLowerCase(), rank = a => w.has(a.id) ? 0 : 1;
    return crew().map(a => {
      const d = where.get(a.id), run = w.get(a.id), wait = q.get(a.id);
      const state = wait ? t(wait.resuming ? 'resuming' : 'queuedOne') : run ? t(out.has(a.id) ? 'team' : 'atWork') : t('standby');
      const task = run ? run.task : '';
      return { a, d, run, state, task, cls: wait || (run && out.has(a.id)) ? 'wait' : run ? 'work' : '', hay: (a.name + ' ' + (d ? d.en + ' ' + d.ar : '') + ' ' + task + ' ' + state).toLowerCase() };
    }).filter(r => !needle || r.hay.includes(needle)).sort((x, y) => rank(x.a) - rank(y.a)).map(r =>
      '<tr><th scope="row">' + ltr(r.a.name) + (r.a.id === 'agent' ? ' <small>' + esc(t('ceo')) + '</small>' : r.d && r.d.manager === r.a.id ? ' <small>' + esc(t('manager')) + '</small>' : '') + '</th><td>' + esc(r.d ? deptName(r.d) : '—')
      + '</td><td class="co-' + (r.cls || 'idle') + '">' + esc(r.state) + '</td><td dir="auto">' + (r.task ? esc(r.task) + (r.run.delegatedBy ? '<small class="co-from" dir="' + root.dir + '">' + esc(t('from')) + ' ' + ltr(nameOf(r.run.delegatedBy)) + '</small>' : '') : '—') + '</td></tr>');
  }
  const agentsTable = () => table([t('agent'), t('department'), t('status'), t('task')], agentRows());
  const agentsPane = () => '<input id="co-q" class="co-q" type="search" value="' + esc(query) + '" placeholder="' + esc(t('search')) + '" aria-label="' + esc(t('search')) + '"><div id="co-agents">' + agentsTable() + '</div>';

  const deptOptions = () => '<option value="">' + esc(t('company')) + '</option>' + data.departments.map(d => '<option value="' + esc(d.id) + '">' + esc(deptName(d)) + '</option>').join('');
  async function moneyPane() {
    const b = await api('/api/company/books'), byId = new Map(data.departments.map(d => [d.id, d])), now = new Date();
    const today = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    if (b.booksError) return '<p class="bad">' + esc(b.booksError) + '</p>';
    const field = (k, html) => '<label><span>' + esc(t(k)) + '</span>' + html + '</label>';
    return '<p class="co-note">' + esc(t('moneyNote')) + '</p><form id="co-entry" class="co-form">'
      + field('kind', '<select name="kind"><option value="expense">' + esc(t('expense')) + '</option><option value="revenue">' + esc(t('revenue')) + '</option></select>')
      + field('amount', '<input name="amount" inputmode="decimal" autocomplete="off" required>') + field('currency', '<input name="currency" value="AED" maxlength="3" size="4" required>')
      + field('date', '<input name="date" type="date" value="' + today + '" required>') + field('department', '<select name="departmentId">' + deptOptions() + '</select>')
      + field('reference', '<input name="reference" maxlength="80" placeholder="' + esc(t('refHint')) + '">') + field('note', '<input name="note" maxlength="200">')
      + '<button type="submit" class="bb sm">' + esc(t('add')) + '</button></form>'
      + table([t('date'), t('kind'), t('amount'), t('department'), t('reference'), t('note'), ''], b.entries.map(e => '<tr' + (e.void ? ' class="co-void"' : '') + '><td>' + ltr(e.date) + '</td><td>' + esc(t(e.kind)) + '</td><td>' + ltr(coin(e.milli) + ' ' + e.currency)
        + '</td><td>' + esc(byId.has(e.departmentId) ? deptName(byId.get(e.departmentId)) : e.departmentId || t('company')) + '</td><td dir="auto">' + esc(e.reference) + '</td><td dir="auto">' + esc(e.note) + '</td><td>'
        + (e.void ? esc(t('voided')) + ': <span dir="auto">' + esc(e.void) + '</span>' : '<button type="button" class="bb xs" data-void="' + esc(e.id) + '">' + esc(t('void')) + '</button>') + '</td></tr>'));
  }
  async function reportsPane() {
    const r = await api('/api/company/report?days=' + days), byId = new Map(data.departments.map(d => [d.id, d]));
    const money = (l, f) => Object.entries(l.money).map(([c, m]) => ltr(coin(f(m)) + ' ' + c)).join('<br>') || '—';
    const row = (l, name) => '<tr><th scope="row">' + esc(name) + '</th><td>' + l.runs + '</td><td>' + l.finished + '</td><td>' + l.waitingOnYou + '</td><td>' + l.unfinished + '</td><td>' + l.halted + '</td><td>' + ltr(usd(l.spendUsd))
      + (l.unpricedCharges ? '<br><small>' + l.unpricedCharges + ' ' + esc(t('unpriced')) + '</small>' : '') + (l.planCharges ? '<br><small>' + l.planCharges + ' ' + esc(t('plan')) + '</small>' : '') + '</td><td>' + money(l, m => m.revenue) + '</td><td>' + money(l, m => m.expense) + '</td><td>' + money(l, m => m.revenue - m.expense) + '</td></tr>';
    return '<div class="co-row">' + [1, 7, 30, 0].map(n => '<button type="button" class="bb sm' + (n === days ? ' on' : '') + '" aria-pressed="' + (n === days) + '" data-days="' + n + '">' + esc(t('d' + n)) + '</button>').join('') + '</div><p class="co-note">' + esc(t('reportNote')) + '</p>'
      + (r.booksError ? '<p class="bad">' + esc(r.booksError) + '</p>' : '')
      + table([t('department'), t('runs'), t('ended'), t('askedYou'), t('unfinishedRuns'), t('haltedRuns'), t('spend'), t('revenue'), t('expense'), t('net')],
        r.departments.map(l => row(l, deptName(byId.get(l.id) || { en: l.id, ar: l.id }))).concat(row(r.other, t('other')), row(r.total, t('total')).replace('<tr>', '<tr class="co-total">')));
  }
  function setupPane() {
    const plan = CompanyFloor.crew(CompanyData.departments, crew()), all = plan.flatMap(d => d.agents), here = all.filter(a => a.aboard).length;
    return '<p>' + esc(t('setupIntro')) + '</p><p class="co-note">' + esc(t('setupKeeps')) + (nameOf('agent') === 'ATLAS' ? '' : ' ' + esc(t('toRename'))) + '</p><div class="co-stats"><div class="co-stat"><b>' + here + '</b><span>' + esc(t('already')) + '</span></div><div class="co-stat"><b>' + (all.length - here) + '</b><span>' + esc(t('toAdd')) + '</span></div></div>'
      + '<label class="co-check"><input type="checkbox" id="co-five" checked> ' + esc(t('five')) + '</label><button type="button" class="bb" data-act="setup"' + (busy ? ' disabled' : '') + '>' + esc(t('build')) + '</button>'
      + table([t('department'), t('manager'), t('agents')], plan.map(d => '<tr><th scope="row">' + esc(deptName(d)) + '</th><td>' + ltr(d.agents.find(a => a.id === d.manager).name) + '</td><td>' + d.agents.map(a => ltr(a.name) + (a.aboard ? ' ✓' : '')).join(lang === 'ar' ? '، ' : ', ') + '</td></tr>'));
  }

  let drawing = 0;
  async function draw() {
    if (!root || !root.isConnected) return;
    const mine = ++drawing;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr'; root.lang = lang;
    root.querySelectorAll('[data-tab]').forEach(b => { const on = b.dataset.tab === tab; b.textContent = t(b.dataset.tab); b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    $('[data-act="lang"]').textContent = lang === 'ar' ? 'ENGLISH' : 'العربية';
    const pane = $('.co-pane');
    if (!data) { pane.innerHTML = '<p class="' + (failed ? 'bad' : '') + '">' + esc(failed ? t('offline') : '…') + '</p>'; return; }
    let html;
    try { html = await { overview, agents: agentsPane, money: moneyPane, reports: reportsPane, setup: setupPane }[tab](); }
    catch (e) { html = '<p class="bad">' + esc(t('offline')) + ' ' + esc(e.message) + '</p>'; }
    if (mine === drawing) pane.innerHTML = html;
  }
  async function tick() {
    if (!root || !root.isConnected) { clearInterval(timer); timer = null; return; }
    if (document.hidden || busy) return;
    await load();
    if (failed) return say(t('offline'), true);
    // never repaint what the Commander is typing in or choosing from
    if (tab === 'agents') { const el = $('#co-agents'); if (el) el.innerHTML = agentsTable(); }
    else if (tab === 'overview' && !$('.co-pane').contains(document.activeElement)) draw();
  }

  const chart = plan => ({ departments: plan.map(d => ({ id: d.id, en: d.en, ar: d.ar, manager: d.manager, members: d.agents.map(a => a.id), priority: ((data.departments || []).find(x => x.id === d.id) || {}).priority || 'normal' })) });
  async function setUp() {
    if (busy) return; busy = true; const five = $('#co-five').checked; const problems = [];
    try {
      $('[data-act="setup"]').disabled = true;
      let plan = CompanyFloor.crew(CompanyData.departments, crew());
      if (nameOf('agent') !== 'ATLAS') App.agentConfig.setName('agent', 'ATLAS');
      const add = plan.flatMap(d => d.agents).filter(a => !a.aboard);
      for (let i = 0; i < add.length; i++) {
        if (!App.summonAgent({ agentId: add[i].id, name: add[i].name, agentName: add[i].name, purpose: add[i].role }, { activate: false, desk: false, quiet: true })) problems.push(add[i].name);
        if (i % 5 === 0) { say(t('recruiting') + ' ' + (i + 1) + ' / ' + add.length); await new Promise(r => setTimeout(r, 0)); }
      }
      plan = CompanyFloor.crew(CompanyData.departments, crew());
      say(t('building')); await new Promise(r => setTimeout(r, 30));
      const built = CompanyFloor.rooms(App.station(), plan); if (!built.ok) problems.push(built.msg);
      App.persist();
      const without = CompanyFloor.deskless(App.station(), plan); if (without.length) problems.push(without.length + ' ' + t('noDesk'));
      await App.pushRoster();
      say(t('charting'));
      try { await api('/api/company/org', chart(plan)); } catch (e) { problems.push(t('chartFailed') + ' ' + e.message); }
      if (five) { try { await api('/api/runtime/knobs', { maxConcurrentAgents: 5 }); } catch (e) { problems.push(e.message); } }
      await load();
    } catch (e) { problems.push(e.message); }
    busy = false; tab = problems.length ? 'setup' : 'overview'; await draw();
    say(problems.length ? problems.join(' · ') : t('ready'), problems.length > 0);
  }

  async function onClick(ev) {
    const b = ev.target.closest('button'); if (!b || !root.contains(b)) return;
    const act = b.dataset.act;
    try {
      if (b.dataset.tab) { tab = b.dataset.tab; say(''); await draw(); }
      else if (b.dataset.days) { days = Number(b.dataset.days); await draw(); }
      else if (b.dataset.void) {
        const cell = b.parentElement, id = b.dataset.void;
        cell.innerHTML = '<form class="co-why" data-id="' + esc(id) + '"><input maxlength="200" required aria-label="' + esc(t('voidWhy')) + '" placeholder="' + esc(t('voidWhy')) + '"><button type="submit" class="bb xs">' + esc(t('void')) + '</button></form>';
        cell.querySelector('input').focus();
      }
      else if (act === 'lang') I18n.set(lang === 'ar' ? 'en' : 'ar');
      else if (act === 'names') { CrewTags.setOn(!CrewTags.isOn()); await draw(); }
      else if (act === 'limit') { await api('/api/budget/caps', { perDay: $('#co-limit').value === '' ? null : Number($('#co-limit').value) }); await load(); await draw(); say(t('saved')); }
      else if (act === 'stop') {
        if (Date.now() > armed) { armed = Date.now() + 4000; b.textContent = t('stopAsk'); setTimeout(() => { if (b.isConnected) b.textContent = t('stopAll'); }, 4100); return; }
        armed = 0; await api('/api/halt', {}); await load(); await draw(); say(t('haltSent'));
      }
      else if (act === 'setup') await setUp();
    } catch (e) { say(e.message, true); }
  }
  async function onSubmit(ev) {
    ev.preventDefault(); const f = ev.target;
    try {
      if (f.id === 'co-entry') await api('/api/company/books', Object.fromEntries(new FormData(f)));
      else if (f.classList.contains('co-why')) await api('/api/company/books/void', { id: f.dataset.id, reason: f.querySelector('input').value });
      await draw(); say(t('saved'));
    } catch (e) { say(e.message, true); }
  }
  function onChange(ev) {
    const s = ev.target; if (!s.dataset.dept) return;
    const id = s.dataset.dept, priority = s.value;
    // one at a time, each on the newest chart, so two quick changes cannot undo each other
    prioritySaving = prioritySaving.then(async () => {
      try { data = Object.assign({}, data, { departments: (await api('/api/company/org', { departments: data.departments.map(d => d.id === id ? Object.assign({}, d, { priority }) : d) })).departments }); say(t('saved')); }
      catch (e) { say(e.message, true); await load(); await draw(); }
    });
  }
  function build(body) {
    body.innerHTML = '<div class="co"><div class="co-head"><div class="co-tabs" role="tablist">' + ['overview', 'agents', 'money', 'reports', 'setup'].map(k => '<button type="button" role="tab" class="bb sm" data-tab="' + k + '"></button>').join('')
      + '</div><button type="button" class="bb sm" data-act="lang"></button></div><div class="co-say" role="status" aria-live="polite"></div><div class="co-pane" role="tabpanel"></div></div>';
    root = body.firstChild;
    root.addEventListener('click', onClick); root.addEventListener('submit', onSubmit); root.addEventListener('change', onChange);
    root.addEventListener('input', ev => { if (ev.target.id === 'co-q') { query = ev.target.value; $('#co-agents').innerHTML = agentsTable(); } });
    draw(); load().then(draw);
    clearInterval(timer); timer = setInterval(tick, 2000);
    H.scopeOf(body).own('company-poll', () => { clearInterval(timer); timer = null; });
  }
  window.addEventListener('starnet-lang', e => { lang = e.detail; if (root && root.isConnected) { say(''); draw(); } });
  StationUI.registerWindow('company', 'COMPANY', build, { wide: true, className: 'company-win', onClose: () => { clearInterval(timer); timer = null; root = null; } });
  // the floor shows a company's names from the first load, without opening the window
  setTimeout(load, 3000);
})();
