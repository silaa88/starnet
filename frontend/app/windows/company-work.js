/* STARNET — windows/company-work.js : the COMPANY window's working panes: the owner's page, projects, approvals, shared memory and period
   reports. company.js draws the window and hands this file its helpers. Every figure is read from the station's records
   (/api/company/owner, /api/company/work); a number nobody recorded is shown as unknown or not at all. */
'use strict';
const CompanyWork = (() => {
  // key: [English, Arabic]
  const T = {
    owner: ['OWNER', 'لوحة المالك'], projects: ['PROJECTS', 'المشاريع'], approvals: ['APPROVALS', 'الموافقات'], memory: ['MEMORY', 'الذاكرة'],
    needsYou: ['Needs you', 'يحتاج إليك'], allClear: ['Nothing waits for you.', 'لا شيء ينتظرك.'],
    waitApprovals: ['Requests to answer', 'طلبات بانتظار ردك'], waitReviews: ['Results to review', 'نتائج بانتظار المراجعة'], lateTasks: ['Late tasks', 'مهام متأخرة'], lateProjects: ['Late projects', 'مشاريع متأخرة'], stuck: ['Tasks stopped after 5 tries', 'مهام توقفت بعد 5 محاولات'],
    unassigned: ['Tasks without an agent', 'مهام بلا موظف'], waitNotes: ['Notes to read', 'ملاحظات بانتظار قراءتك'], outside: ['Runs that read outside content', 'تشغيلات قرأت محتوى خارجيا'],
    collected: ['Collected', 'المحصّل'], today: ['Today', 'اليوم'], thisMonth: ['This month', 'هذا الشهر'], thisYear: ['This year', 'هذه السنة'], sales: ['Sales', 'المبيعات'], nothingYet: ['nothing recorded', 'لا شيء مسجل'],
    expected: ['Expected, not collected', 'متوقع ولم يُحصّل'], overdue: ['past its date', 'تجاوز موعده'], label: ['What is expected', 'ما المتوقع'], gotIt: ['COLLECTED', 'تم التحصيل'], drop: ['DROP', 'إسقاط'],
    collectedHint: ['Now record it under MONEY with its reference.', 'سجّله الآن في «المال» مع مرجعه.'],
    projection: ['Estimate for the month at this pace', 'تقدير الشهر بهذه الوتيرة'], noProjection: ['No estimate: fewer than five days with a sale this month.', 'لا تقدير: أقل من خمسة أيام فيها بيع هذا الشهر.'],
    stages: ['Steps (AED a month, collected)', 'المراحل (درهم شهريا، محصّل)'], firstSale: ['First sale', 'أول بيع'], target: ['My monthly target (AED)', 'هدفي الشهري (درهم)'], targetNote: ['A target is a wish, not a promise.', 'الهدف رغبة وليس ضمانا.'],
    months: ['Last 12 months', 'آخر 12 شهرا'], month: ['Month', 'الشهر'], modelSpend: ['Model spend', 'إنفاق النماذج'], unpricedRuns: ['charges of unknown cost', 'قيود تكلفتها غير معروفة'],
    day: ['DAY', 'يوم'], week: ['WEEK', 'أسبوع'], monthP: ['MONTH', 'شهر'], year: ['YEAR', 'سنة'], prev: ['Earlier', 'السابق'], next: ['Later', 'التالي'], partial: ['The run history kept on this station starts inside this period, so its run counts are incomplete.', 'يبدأ سجل التشغيلات المحفوظ داخل هذه الفترة، فأعدادها ناقصة.'],
    workDone: ['Work in this period', 'العمل في هذه الفترة'], opened: ['Tasks added', 'مهام أضيفت'], handedIn: ['Handed in', 'نتائج سُلّمت'], accepted: ['Accepted', 'قُبلت'], rejected: ['Rejected', 'رُفضت'],
    doneList: ['Accepted results', 'النتائج المقبولة'], reasons: ['Why results were rejected', 'أسباب الرفض'], decisions: ['Decisions', 'القرارات'], reviewer: ['Accepted by', 'قبلها'], reason: ['Reason', 'السبب'],
    jams: ['Where work waits', 'مواضع تعطل العمل'], openTasks: ['Open', 'مفتوحة'], inReview: ['In review', 'قيد المراجعة'], blocked: ['Waits for another task', 'تنتظر مهمة أخرى'], late: ['Late', 'متأخرة'],
    perf: ['Every agent in this period', 'كل موظف في هذه الفترة'], idleHidden: ['agents did nothing in this period', 'موظفا لم يعملوا في هذه الفترة'], showAll: ['SHOW ALL', 'عرض الكل'], hideIdle: ['ONLY ACTIVE', 'العاملون فقط'], export: ['EXPORT CSV', 'تصدير CSV'],
    project: ['Project', 'المشروع'], goal: ['Goal', 'الهدف'], owner_: ['Owner', 'المسؤول'], due: ['Due', 'الموعد'], budget: ['Model budget (USD)', 'ميزانية النماذج (دولار)'], progress: ['Accepted tasks', 'المهام المقبولة'], state: ['State', 'الحالة'], newProject: ['OPEN A PROJECT', 'فتح مشروع'], create: ['OPEN', 'فتح'],
    active: ['Active', 'نشط'], paused: ['Paused', 'متوقف'], done: ['Done', 'مكتمل'], cancelled: ['Cancelled', 'ملغى'], todo: ['To do', 'للتنفيذ'], doing: ['Being done', 'قيد التنفيذ'], review: ['Waits for review', 'بانتظار المراجعة'],
    pause: ['PAUSE', 'إيقاف مؤقت'], resume: ['RESUME', 'استئناف'], cancel: ['CANCEL', 'إلغاء'], back: ['ALL PROJECTS', 'كل المشاريع'], tellAtlas: ['HAND TO ATLAS', 'تسليم إلى ATLAS'], tellNote: ['Writes the order in the chat box. Nothing starts, and nothing is spent, until you send it.', 'يكتب الأمر في مربع المحادثة. لا يبدأ شيء ولا يُنفق شيء حتى ترسله.'],
    addTask: ['ADD A TASK', 'إضافة مهمة'], title: ['Title', 'العنوان'], criteria: ['Accepted when', 'تُقبل عندما'], dependsOn: ['After (T2, T3)', 'بعد (T2, T3)'], add: ['ADD', 'إضافة'], waitsFor: ['waits for', 'تنتظر'], noOne: ['nobody yet', 'لا أحد بعد'], tries: ['tries', 'محاولات'], versions: ['version', 'نسخة'],
    accept: ['ACCEPT', 'قبول'], reject: ['REJECT', 'رفض'], checked: ['What did you check, or what must change?', 'ماذا راجعت، أو ما الذي يجب تغييره؟'], reopen: ['REOPEN', 'إعادة فتح'], output: ['Result', 'النتيجة'], spentHere: ['Model spend here', 'إنفاق النماذج هنا'], addDecision: ['Record a decision', 'تسجيل قرار'], meetings: ['Meetings', 'الاجتماعات'],
    taskNote: ['A task is done only when a result was handed in and somebody other than its maker accepted it.', 'لا تكتمل المهمة إلا بعد تسليم نتيجة يقبلها شخص غير منفذها.'], noProjects: ['No project yet. Open one here, or ask ATLAS to.', 'لا مشاريع بعد. افتح مشروعا هنا أو اطلب ذلك من ATLAS.'],
    apprNote: ['Agents can only ask. Approving lets nothing be spent or sent by itself: a request that names a tool lets that agent use it once.', 'يستطيع الوكلاء الطلب فقط. الموافقة لا تنفق ولا ترسل شيئا بذاتها: الطلب الذي يذكر أداة يسمح لذلك الموظف باستخدامها مرة واحدة.'],
    neverNote: ['Moving money, changing bank details and signing are never open to an agent.', 'تحويل الأموال وتغيير بيانات البنك والتوقيع غير متاحة لأي وكيل أبدا.'],
    approve: ['APPROVE', 'موافقة'], refuse: ['REFUSE', 'رفض'], answerWhy: ['Note (needed to refuse)', 'ملاحظة (لازمة للرفض)'], askedBy: ['Asked by', 'الطالب'], waiting_: ['Waiting for you', 'بانتظارك'], answered: ['Answered', 'تم الرد عليها'], approved: ['Approved', 'مقبول'], used: ['Approved and used', 'مقبول واستُخدم'], refused: ['Refused', 'مرفوض'],
    fromOutside: ['Written by a run that had read outside content', 'كتبه تشغيل قرأ محتوى خارجيا'], tool: ['Tool', 'الأداة'],
    spend: ['Spend money', 'إنفاق مال'], paid_service: ['Start a paid service', 'تشغيل خدمة مدفوعة'], publish: ['Publish', 'نشر'], business_message: ['Send a business message', 'إرسال رسالة تجارية'], contract: ['Contract', 'عقد'], ad_campaign: ['Ad campaign', 'حملة إعلانية'], refund: ['Refund', 'استرداد مبلغ'], permission: ['Change a permission', 'تغيير صلاحية'], delete_data: ['Delete data', 'حذف بيانات'], legal_or_financial: ['Legal or financial decision', 'قرار قانوني أو مالي'],
    memNote: ['What a department or a project should know. Each run of its agents is told. A member\'s note, and any note from a run that read outside content, waits here for you.', 'ما يجب أن يعرفه القسم أو المشروع، ويُبلّغ به كل تشغيل لموظفيه. ملاحظة الموظف، وأي ملاحظة من تشغيل قرأ محتوى خارجيا، تنتظرك هنا.'],
    scope: ['Shared with', 'مشتركة مع'], everyone: ['Whole company', 'الشركة كلها'], note: ['Note', 'ملاحظة'], share: ['SHARE', 'مشاركة'], retire: ['RETIRE', 'سحب'], live: ['Shared', 'مشتركة'], waiting: ['Waits for you', 'بانتظارك'], commander: ['You', 'أنت'], failed: ['Refused by the station', 'رفضته المحطة']
  };
  let c = null, open = '', period = 'month', date = '', showIdle = false, last = null;
  const t = k => T[k] ? T[k][c.lang() === 'ar' ? 1 : 0] : c.t(k);   // the window's own words are the rest
  const who = id => id === 'commander' ? c.esc(t('commander')) : id ? c.ltr(c.nameOf(id)) : c.esc(t('noOne'));
  const money = (m, f) => Object.entries(m || {}).filter(([, x]) => f(x)).map(([cur, x]) => c.ltr(c.coin(f(x)) + ' ' + cur)).join('<br>');
  const stat = (k, html, to) => '<' + (to ? 'button type="button" data-go="' + to + '"' : 'div') + ' class="co-stat"><b>' + html + '</b><span>' + c.esc(t(k)) + '</span></' + (to ? 'button' : 'div') + '>';
  const head = k => '<h4 class="co-h">' + c.esc(t(k)) + '</h4>', note = k => '<p class="co-note">' + c.esc(t(k)) + '</p>';
  const field = (k, html) => '<label><span>' + c.esc(t(k)) + '</span>' + html + '</label>';
  const btn = (k, data, cls) => '<button type="button" class="bb sm' + (cls || '') + '" ' + data + '>' + c.esc(t(k)) + '</button>';
  const deptOf = id => c.data().departments.find(d => d.id === id), dName = id => { const d = deptOf(id); return d ? c.deptName(d) : ''; };
  const auto = s => '<span dir="auto">' + c.esc(s) + '</span>', when = ts => c.ltr(new Date(ts).toLocaleDateString('en-CA'));
  const bar = p => p.percent == null ? '—' : '<progress max="100" value="' + p.percent + '"></progress> ' + c.ltr(p.done + ' / ' + p.tasks);
  const owner = () => c.api('/api/company/owner?period=' + period + '&date=' + encodeURIComponent(date)), work = () => c.api('/api/company/work');
  const agentOptions = () => '<option value="">' + c.esc(t('noOne')) + '</option><option value="agent">ATLAS</option>' + c.data().departments.map(d => '<optgroup label="' + c.esc(c.deptName(d)) + '">' + d.members.filter(m => m !== 'agent').map(m => '<option value="' + c.esc(m) + '">' + c.esc(c.nameOf(m)) + '</option>').join('') + '</optgroup>').join('');

  /* ---- the owner's page ---- */
  async function ownerPane() {
    const r = await owner(), a = r.attention, none = '<small>' + c.esc(t('nothingYet')) + '</small>', rev = m => money(m, x => x.revenue) || none;
    const need = [['waitApprovals', a.approvals, 'approvals'], ['waitReviews', a.reviews, 'projects'], ['lateTasks', a.late, 'projects'], ['lateProjects', a.lateProjects, 'projects'], ['stuck', a.stuck, 'projects'], ['unassigned', a.unassigned, 'projects'], ['waitNotes', a.notes, 'memory']].filter(x => x[1]);
    const w = await work();
    return head('needsYou') + (need.length ? '<div class="co-stats co-need">' + need.map(([k, n, to]) => stat(k, n, to)).join('') + '</div>' : note('allClear'))
      + (r.booksError ? '<p class="bad">' + c.esc(r.booksError) + '</p>' : '')
      + head('collected') + '<div class="co-stats">' + stat('today', rev(r.collected.day)) + stat('thisMonth', rev(r.collected.month)) + stat('thisYear', rev(r.collected.year)) + stat('net', Object.entries(r.collected.month).map(([k, m]) => c.ltr(c.coin(m.revenue - m.expense) + ' ' + k)).join('<br>') || none)
      + stat('sales', Object.values(r.collected.month).reduce((n, m) => n + m.sales, 0)) + stat('modelSpend', c.ltr(c.usd(r.spend.todayUsd)) + ' · ' + c.ltr(c.usd(r.spend.monthUsd))) + '</div>'
      + '<p class="co-note">' + (r.projection ? c.esc(t('projection')) + ': ' + Object.entries(r.projection).map(([k, v]) => c.ltr('≈ ' + c.coin(v) + ' ' + k)).join(' · ') : c.esc(t('noProjection'))) + '</p>'
      + head('stages') + '<ol class="co-stages">' + r.stages.map(s => '<li class="' + (s.reached ? 'on' : '') + '">' + (s.reached ? '✓ ' : '') + (s.aed === 1 ? c.esc(t('firstSale')) : c.ltr(s.aed.toLocaleString('en-US'))) + '</li>').join('') + '</ol>'
      + '<form class="co-row" data-do="target"><label>' + c.esc(t('target')) + ' <input name="amount" inputmode="decimal" size="10" value="' + (r.targetAed || '') + '"></label><button class="bb sm">' + c.esc(t('save')) + '</button><span class="co-note">' + c.esc(t('targetNote')) + '</span></form>'
      + head('expected') + (w.expected.length ? c.table([t('due'), t('label'), t('amount'), ''], w.expected.map(e => '<tr><td>' + c.ltr(e.date) + (e.date < r.today ? ' <span class="bad">' + c.esc(t('overdue')) + '</span>' : '') + '</td><td>' + auto(e.label) + '</td><td>' + c.ltr(c.coin(e.milli) + ' ' + e.currency) + '</td><td>' + btn('gotIt', 'data-expect="' + e.id + '" data-to="collected"') + ' ' + btn('drop', 'data-expect="' + e.id + '" data-to="dropped"') + '</td></tr>')) : '')
      + '<form class="co-form" data-do="expect">' + field('label', '<input name="label" maxlength="160" required>') + field('amount', '<input name="amount" inputmode="decimal" required>') + field('currency', '<input name="currency" value="AED" maxlength="3" required>') + field('due', '<input name="date" type="date" required>') + '<button class="bb sm">' + c.esc(t('add')) + '</button></form>'
      + (r.projects.some(p => p.status === 'active' || p.status === 'paused') ? head('projects') + projectTable(r.projects.filter(p => p.status === 'active' || p.status === 'paused')) : '')
      + (r.jams.length ? head('jams') + c.table([t('department'), t('openTasks'), t('inReview'), t('blocked'), t('late')], r.jams.map(j => '<tr><th scope="row">' + c.esc(dName(j.id)) + '</th><td>' + j.open + '</td><td>' + j.review + '</td><td>' + j.waits + '</td><td>' + j.late + '</td></tr>')) : '')
      + head('months') + c.table([t('month'), t('collected'), t('expense'), t('sales')], r.months.slice().reverse().map(m => '<tr><td>' + c.ltr(m.month) + '</td><td>' + (money(m.money, x => x.revenue) || '—') + '</td><td>' + (money(m.money, x => x.expense) || '—') + '</td><td>' + (Object.values(m.money).reduce((n, x) => n + x.sales, 0) || '—') + '</td></tr>'));
  }

  /* ---- projects ---- */
  const projectTable = list => c.table([t('project'), t('owner_'), t('state'), t('progress'), t('due'), t('spentHere')], list.map(p => '<tr><th scope="row"><button type="button" class="co-link" data-open="' + p.id + '">' + c.ltr(p.id) + ' ' + auto(p.name) + '</button></th><td>' + who(p.ownerId) + '</td><td>' + c.esc(t(p.status)) + '</td><td>' + bar(p) + '</td><td>' + (p.due ? c.ltr(p.due) : '—') + (p.late ? ' <span class="bad">' + c.esc(t('late')) + '</span>' : '') + '</td><td>' + c.ltr(c.usd(p.spentUsd) + (p.budgetUsd ? ' / $' + p.budgetUsd : '')) + (p.unpriced ? '<br><small>' + p.unpriced + ' ' + c.esc(t('unpricedRuns')) + '</small>' : '') + '</td></tr>'));
  function taskCard(k) {
    const out = k.outputs[k.outputs.length - 1], rev = k.reviews[k.reviews.length - 1];
    return '<article class="co-task ' + k.status + '"><div class="co-row"><b>' + c.ltr(k.id) + ' ' + auto(k.title) + '</b><span class="co-state">' + c.esc(t(k.status)) + (k.late ? ' · <span class="bad">' + c.esc(t('late')) + '</span>' : '') + '</span></div>'
      + '<div class="co-note">' + who(k.assignee) + (k.due ? ' · ' + c.ltr(k.due) : '') + ' · ' + c.esc(c.t(k.priority)) + (k.tries ? ' · ' + k.tries + ' ' + c.esc(t('tries')) : '') + (k.waitsFor.length ? ' · ' + c.esc(t('waitsFor')) + ' ' + c.ltr(k.waitsFor.join(', ')) : '') + '</div>'
      + '<div>' + c.esc(t('criteria')) + ': ' + auto(k.criteria) + '</div>' + (k.taintedBy ? '<div class="co-wait">' + c.esc(t('fromOutside')) + '</div>' : '')
      + (out ? '<details' + (k.status === 'review' ? ' open' : '') + '><summary>' + c.esc(t('output')) + ' · ' + c.esc(t('versions')) + ' ' + out.version + ' · ' + who(out.by) + '</summary>' + (out.kind === 'file' ? '<div>' + c.ltr(out.path) + ' <small>' + c.ltr(out.bytes + ' B · sha256 ' + out.sha256.slice(0, 12)) + '</small></div>' + auto(out.summary) : '<div class="co-out" dir="auto">' + c.esc(out.text) + '</div>') + (out.taintedBy ? '<div class="co-wait">' + c.esc(t('fromOutside')) + '</div>' : '') + '</details>' : '')
      + (rev ? '<div class="co-note">' + c.esc(t(rev.verdict === 'accept' ? 'accepted' : 'rejected')) + ' · ' + who(rev.by) + ': ' + auto(rev.reason) + '</div>' : '')
      + (k.status === 'review' ? '<form class="co-row" data-do="review" data-id="' + k.id + '"><input name="reason" maxlength="500" required placeholder="' + c.esc(t('checked')) + '" aria-label="' + c.esc(t('checked')) + '"><button class="bb sm" value="accept">' + c.esc(t('accept')) + '</button><button class="bb sm" value="reject">' + c.esc(t('reject')) + '</button></form>' : '')
      + (k.status === 'cancelled' || (k.status === 'todo' && k.tries >= 5) ? btn('reopen', 'data-task="' + k.id + '" data-to="todo"') : k.status === 'todo' ? btn('cancel', 'data-task="' + k.id + '" data-to="cancelled"') : '') + '</article>';
  }
  async function projectsPane() {
    const w = await work(), p = w.projects.find(x => x.id === open); last = w;
    if (!p) return note('taskNote') + (w.projects.length ? projectTable(w.projects.slice().reverse()) : note('noProjects')) + '<details class="co-new"' + (w.projects.length ? '' : ' open') + '><summary>' + c.esc(t('newProject')) + '</summary><form class="co-form" data-do="project">' + field('project', '<input name="name" maxlength="80" required>') + field('goal', '<input name="goal" maxlength="600" required>') + field('owner_', '<select name="ownerId">' + agentOptions().replace(/<option value="">.*?<\/option>/, '') + '</select>') + field('due', '<input name="due" type="date">') + field('budget', '<input name="budgetUsd" inputmode="decimal">') + '<button class="bb sm">' + c.esc(t('create')) + '</button></form></details>';
    const live = p.status === 'active' || p.status === 'paused', tasks = w.tasks.filter(k => k.projectId === p.id);
    return '<div class="co-row">' + btn('back', 'data-open=""') + (live ? btn(p.status === 'active' ? 'pause' : 'resume', 'data-project="' + (p.status === 'active' ? 'paused' : 'active') + '"') + btn('cancel', 'data-project="cancelled"') + btn('tellAtlas', 'data-tell="1"') : '') + '</div>' + (live ? note('tellNote') : '')
      + '<h3 class="co-h">' + c.ltr(p.id) + ' ' + auto(p.name) + ' · ' + c.esc(t(p.status)) + '</h3><p>' + auto(p.goal) + '</p><div class="co-stats">' + stat('progress', bar(p)) + stat('owner_', who(p.ownerId)) + stat('due', p.due ? c.ltr(p.due) : '—') + stat('spentHere', c.ltr(c.usd(p.spentUsd) + (p.budgetUsd ? ' / $' + p.budgetUsd : ''))) + '</div>'
      + (live ? '<form class="co-form" data-do="project_edit" data-id="' + p.id + '">' + field('due', '<input name="due" type="date" value="' + c.esc(p.due) + '">') + field('budget', '<input name="budgetUsd" inputmode="decimal" value="' + (p.budgetUsd || '') + '">') + '<button class="bb sm">' + c.esc(t('save')) + '</button></form>' : '')
      + tasks.map(taskCard).join('')
      + (live ? '<details class="co-new"' + (tasks.length ? '' : ' open') + '><summary>' + c.esc(t('addTask')) + '</summary><form class="co-form" data-do="task" data-id="' + p.id + '">' + field('title', '<input name="title" maxlength="140" required>') + field('criteria', '<input name="criteria" maxlength="800" required>') + field('agent', '<select name="assignee">' + agentOptions() + '</select>') + field('due', '<input name="due" type="date">') + field('dependsOn', '<input name="dependsOn" dir="ltr">') + field('priority', '<select name="priority">' + ['normal', 'urgent', 'high', 'low'].map(x => '<option value="' + x + '">' + c.esc(c.t(x)) + '</option>').join('') + '</select>') + '<button class="bb sm">' + c.esc(t('add')) + '</button></form></details>' : '')
      + head('decisions') + p.decisions.slice().reverse().map(d => '<p>' + when(d.ts) + ' · ' + who(d.by) + ': ' + auto(d.text) + '</p>').join('') + (live ? '<form class="co-row" data-do="decision" data-id="' + p.id + '"><input name="text" maxlength="500" required aria-label="' + c.esc(t('addDecision')) + '" placeholder="' + c.esc(t('addDecision')) + '"><button class="bb sm">' + c.esc(t('add')) + '</button></form>' : '')
      + (w.meetings.some(m => m.projectId === p.id) ? head('meetings') + w.meetings.filter(m => m.projectId === p.id).map(m => '<p>' + when(m.ts) + ' · ' + m.participants.map(who).join(c.lang() === 'ar' ? '، ' : ', ') + '<br>' + auto(m.summary) + '</p>').join('') : '');
  }

  /* ---- approvals ---- */
  async function approvalsPane() {
    const w = await work(), wait = w.approvals.filter(a => a.status === 'waiting'), old = w.approvals.filter(a => a.status !== 'waiting');
    const body = a => '<div class="co-row"><b>' + c.ltr(a.id) + ' · ' + c.esc(t(a.kind)) + '</b><span class="co-state">' + when(a.ts) + '</span></div><div><b>' + auto(a.title) + '</b></div><div class="co-out" dir="auto">' + c.esc(a.detail) + '</div><div class="co-note">' + c.esc(t('askedBy')) + ' ' + who(a.by) + (a.milli ? ' · ' + c.ltr(c.coin(a.milli) + ' ' + a.currency) : '') + (a.tool ? ' · ' + c.esc(t('tool')) + ' ' + c.ltr(a.tool) : '') + (a.taskId ? ' · ' + c.ltr(a.taskId) : '') + '</div>' + (a.taintedBy ? '<div class="co-wait">' + c.esc(t('fromOutside')) + '</div>' : '');
    return note('apprNote') + note('neverNote') + head('waiting_') + (wait.length ? wait.map(a => '<article class="co-task review">' + body(a) + '<form class="co-row" data-do="answer" data-id="' + a.id + '"><input name="note" maxlength="300" aria-label="' + c.esc(t('answerWhy')) + '" placeholder="' + c.esc(t('answerWhy')) + '"><button class="bb sm" value="approve">' + c.esc(t('approve')) + '</button><button class="bb sm" value="reject">' + c.esc(t('refuse')) + '</button></form></article>').join('') : note('allClear'))
      + (old.length ? head('answered') + old.slice(0, 100).map(a => '<article class="co-task">' + body(a) + '<div>' + c.esc(t({ approved: 'approved', used: 'used', rejected: 'refused' }[a.status])) + (a.note ? ': ' + auto(a.note) : '') + '</div></article>').join('') : '');
  }

  /* ---- shared memory ---- */
  async function memoryPane() {
    const w = await work(), scope = n => n.scope === 'company' ? c.esc(t('everyone')) : dName(n.scope) ? c.esc(dName(n.scope)) : c.ltr(n.scope) + ' ' + auto((w.projects.find(p => p.id === n.scope) || {}).name || '');
    const list = w.notes.slice().sort((a, b) => (a.status === 'waiting' ? 0 : 1) - (b.status === 'waiting' ? 0 : 1));
    return note('memNote') + '<form class="co-form" data-do="note">' + field('scope', '<select name="scope"><option value="company">' + c.esc(t('everyone')) + '</option>' + c.data().departments.map(d => '<option value="' + c.esc(d.id) + '">' + c.esc(c.deptName(d)) + '</option>').join('') + w.projects.filter(p => p.status === 'active').map(p => '<option value="' + p.id + '">' + p.id + ' ' + c.esc(p.name) + '</option>').join('') + '</select>') + field('note', '<input name="text" maxlength="500" required>') + '<button class="bb sm">' + c.esc(t('share')) + '</button></form>'
      + c.table([t('scope'), t('note'), t('askedBy'), t('state'), ''], list.map(n => '<tr><td>' + scope(n) + '</td><td>' + auto(n.text) + (n.taintedBy ? '<br><small class="co-wait">' + c.esc(t('fromOutside')) + '</small>' : '') + '</td><td>' + who(n.by) + '</td><td class="' + (n.status === 'live' ? 'co-work' : 'co-wait') + '">' + c.esc(t(n.status)) + '</td><td>' + (n.status === 'waiting' ? btn('share', 'data-note="' + n.id + '" data-to="live"') + ' ' : '') + btn('retire', 'data-note="' + n.id + '" data-to="retired"') + '</td></tr>'));
  }

  /* ---- reports: one calendar day, week, month or year ---- */
  const active = a => a.runs || a.accepted || a.rejected || a.spendUsd || a.unpriced;
  function deptRows(r) {
    const line = id => ({ id, runs: 0, finished: 0, asked: 0, unfinished: 0, stopped: 0, spendUsd: 0, unpriced: 0, accepted: 0, rejected: 0, money: r.deptMoney[id] || {} }), rows = new Map(c.data().departments.map(d => [d.id, line(d.id)])), rest = line('');
    for (const a of r.agents.concat(r.others)) { const l = rows.get(a.departmentId) || rest; for (const k of ['runs', 'finished', 'asked', 'unfinished', 'stopped', 'spendUsd', 'unpriced', 'accepted', 'rejected']) l[k] += a[k]; }
    return [...rows.values(), rest];
  }
  const cells = l => '<td>' + l.runs + '</td><td>' + l.finished + '</td><td>' + l.asked + '</td><td>' + l.unfinished + '</td><td>' + l.stopped + '</td><td>' + l.accepted + '</td><td>' + l.rejected + '</td><td>' + c.ltr(c.usd(l.spendUsd)) + (l.unpriced ? '<br><small>' + l.unpriced + ' ' + c.esc(t('unpricedRuns')) + '</small>' : '') + '</td>';
  const heads = () => [t('runs'), t('ended'), t('askedYou'), t('unfinishedRuns'), t('haltedRuns'), t('accepted'), t('rejected'), t('modelSpend')];
  async function reportsPane() {
    const r = last = await owner(), list = r.agents.filter(a => showIdle || active(a)).sort((a, b) => b.runs - a.runs || a.name.localeCompare(b.name)), idle = r.agents.filter(a => !active(a)).length;
    return '<div class="co-row">' + ['day', 'week', 'month', 'year'].map(p => '<button type="button" class="bb sm' + (p === period ? ' on' : '') + '" aria-pressed="' + (p === period) + '" data-period="' + p + '">' + c.esc(t(p === 'month' ? 'monthP' : p)) + '</button>').join('') + btn('prev', 'data-date="' + r.previous + '"') + '<b>' + c.ltr(r.fromDay + (r.toDay === r.fromDay ? '' : ' … ' + r.toDay)) + '</b>' + (r.to <= Date.now() ? btn('next', 'data-date="' + r.next + '"') : '') + btn('export', 'data-export="1"') + '</div>'
      + (r.partial ? '<p class="bad">' + c.esc(t('partial')) + '</p>' : '') + '<p class="co-note">' + c.esc(t('reportNote')) + '</p>'
      + head('workDone') + '<div class="co-stats">' + stat('opened', r.work.opened) + stat('handedIn', r.work.handedIn) + stat('accepted', r.work.accepted) + stat('rejected', r.work.rejected) + stat('collected', money(r.money, x => x.revenue) || '—') + stat('modelSpend', c.ltr(c.usd(r.spend.usd)) + (r.spend.unpriced ? '<br><small>+ ' + r.spend.unpriced + ' ' + c.esc(t('unpricedRuns')) + '</small>' : '')) + stat('outside', r.attention.readOutside) + '</div>'
      + (r.work.done.length ? head('doneList') + c.table([t('title'), t('agent'), t('reviewer')], r.work.done.map(x => '<tr><td>' + c.ltr(x.id) + ' ' + auto(x.title) + '</td><td>' + who(x.by) + '</td><td>' + who(x.reviewer) + '</td></tr>')) : '')
      + (r.work.reasons.length ? head('reasons') + c.table([t('title'), t('reason'), t('from')], r.work.reasons.map(x => '<tr><td>' + c.ltr(x.id) + ' ' + auto(x.title) + '</td><td>' + auto(x.reason) + '</td><td>' + who(x.by) + '</td></tr>')) : '')
      + (r.work.decisions.length ? head('decisions') + r.work.decisions.map(d => '<p>' + when(d.ts) + ' · ' + auto(d.project) + ' · ' + who(d.by) + ': ' + auto(d.text) + '</p>').join('') : '')
      + c.table([t('department'), ...heads(), t('revenue'), t('expense')], deptRows(r).map(l => '<tr><th scope="row">' + c.esc(dName(l.id) || t('other')) + '</th>' + cells(l) + '<td>' + (money(l.money, x => x.revenue) || '—') + '</td><td>' + (money(l.money, x => x.expense) || '—') + '</td></tr>'))
      + head('perf') + '<div class="co-row"><span class="co-note">' + idle + ' ' + c.esc(t('idleHidden')) + '</span>' + btn(showIdle ? 'hideIdle' : 'showAll', 'data-idle="1"') + '</div>'
      + c.table([t('agent'), t('department'), ...heads()], list.map(a => '<tr><th scope="row">' + c.ltr(a.name) + '</th><td>' + c.esc(dName(a.departmentId) || '—') + '</td>' + cells(a) + '</tr>'));
  }
  // a cell that starts like a formula is written as text, so a spreadsheet never runs it
  const csvCell = v => { let s = String(v == null ? '' : v); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  function csv(r) {
    const rows = [['StarNet', r.period, r.fromDay, r.toDay], [], ['department', 'currency', 'collected', 'expense']];
    for (const [id, m] of Object.entries(r.deptMoney)) for (const [cur, x] of Object.entries(m)) rows.push([id || 'company', cur, x.revenue / 1000, x.expense / 1000]);
    rows.push([], ['agent', 'name', 'department', 'runs', 'ended', 'asked', 'unfinished', 'stopped', 'accepted', 'rejected', 'model_spend_usd', 'charges_of_unknown_cost']);
    for (const a of r.agents) rows.push([a.id, a.name, a.departmentId, a.runs, a.finished, a.asked, a.unfinished, a.stopped, a.accepted, a.rejected, Number(a.spendUsd.toFixed(6)), a.unpriced]);
    rows.push([], ['task', 'title', 'accepted_by']); for (const x of r.work.done) rows.push([x.id, x.title, x.reviewer]);
    return '\ufeff' + rows.map(x => x.map(csvCell).join(',')).join('\r\n');
  }

  /* ---- what the Commander presses. true = handled ---- */
  const post = async body => { await c.api('/api/company/work', body); await c.draw(); c.say(t('saved')); };
  async function click(b) {
    const d = b.dataset;
    if (d.go) await c.go(d.go);
    else if (d.open != null) { open = d.open; await c.go('projects'); }
    else if (d.project) await post({ do: 'project_edit', id: open, status: d.project });
    else if (d.task) await post({ do: 'task_edit', id: d.task, status: d.to });
    else if (d.note) await post({ do: 'note_judge', id: d.note, status: d.to });
    else if (d.expect) { await post({ do: 'expect_close', id: d.expect, status: d.to }); if (d.to === 'collected') { await c.go('money'); c.say(t('collectedHint')); } }
    else if (d.period) { period = d.period; await c.draw(); }
    else if (d.date) { date = d.date; await c.draw(); }
    else if (d.idle) { showIdle = !showIdle; await c.draw(); }
    else if (d.export) { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([csv(last)], { type: 'text/csv;charset=utf-8' })); a.href = url; a.download = 'starnet-' + last.period + '-' + last.fromDay + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); }
    else if (d.tell) { const p = last.projects.find(x => x.id === open); c.tell('Run project ' + p.id + ' "' + p.name + '". Goal: ' + p.goal + '\nUse company_work: list it, add any missing tasks with checkable criteria, then dispatch each open task to the right department with its taskId, review what comes back, and tell me what was accepted, what was rejected and why.'); }
    else return false;
    return true;
  }
  async function submit(f, by) {
    const kind = f.dataset.do; if (!kind) return false; const body = Object.assign(Object.fromEntries(new FormData(f)), { do: kind }), id = f.dataset.id;
    if (kind === 'task' || kind === 'decision') body.projectId = id; else if (id) body.id = id;
    if (kind === 'review' || kind === 'answer') body.verdict = by && by.value;
    if (kind === 'project') { const r = await c.api('/api/company/work', body); open = r.project.id; await c.draw(); c.say(t('saved')); return true; }
    await post(body); return true;
  }
  return { T, use(ctx) { c = ctx; }, panes: { owner: ownerPane, projects: projectsPane, approvals: approvalsPane, memory: memoryPane, reports: reportsPane }, click, submit, csv };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CompanyWork;
