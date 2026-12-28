/* STARNET — orbit/orbit.js : the SIDE VIEW of the station, laid over the classic floor in the same stage. A company's crew of 170
   is seen here in a building cut open: a room per department, two lifts, people, robots, aliens and animals.
     - The classic floor keeps running underneath, unseen and drawn twice a second, because it owns the station's real state
       (runs, approvals, bodies) and BUILD MODE. The switch in the corner goes back to it at any time.
     - What an agent is doing comes from the station only: the engine's list (/api/company), World.agentRunsLive for
       a run younger than that list, and World.bodies().waitingApproval.
       A read that failed changes nothing on screen; nothing is guessed, and no progress is drawn because none is known.
     - A click does what it does on the classic floor: an agent opens its chat, a desk opens its screen.
   Only for a station with a company aboard; the Commander's choice between the two views is kept. */
'use strict';
const Orbit = (() => {
  const PREF = 'starnet.station.view', LANG = 'starnet.company.lang';
  const T = {
    side: ['SIDE VIEW', 'المنظر الجانبي'], classic: ['CLASSIC VIEW', 'المنظر القديم'], all: ['Whole station', 'المحطة كاملة'], go: ['Go to a room', 'الذهاب إلى غرفة'],
    work: ['Working', 'يعمل الآن'], ask: ['Waits for you', 'ينتظر ردك'], team: ['Waiting for its team', 'بانتظار فريقه'], queue: ['Waiting for a free place', 'ينتظر دوره'], idle: ['Ready', 'جاهز'],
    chat: ['CHAT', 'محادثة'], dossier: ['DOSSIER', 'الملف'], screen: ['SCREEN', 'الشاشة'], answer: ['ANSWER', 'الرد'], close: ['Close', 'إغلاق'], manager: ['Manager', 'مدير القسم'], ceo: ['CEO', 'الرئيس التنفيذي'],
    zoomIn: ['Zoom in', 'تكبير'], zoomOut: ['Zoom out', 'تصغير'], other: ['العربية', 'English'], map: ['Map of the station', 'خريطة المحطة'], at: ['at work', 'يعملون'], waits: ['waiting for you', 'ينتظرون ردك'],
    canvas: ['Side view of the station. Choose a room from the list, or an agent from the crew list.', 'منظر جانبي للمحطة. اختر غرفة من القائمة أو موظفا من قائمة الطاقم.']
  };
  const stage = document.getElementById('stage-wrap');
  if (!stage || typeof OrbitView === 'undefined' || typeof CompanyData === 'undefined') return { isOn: () => false };
  const V = OrbitView, L = OrbitLife, S = OrbitStation, info = new Map();
  let lang = 'en', pref = null, on = false, ready = false, raf = 0, last = 0, cost = 12, focus = null, company = { working: [], waiting: [], at: 0 }, companyAt = 0, root = null, cv = null, zoomed = 1;
  try { lang = localStorage.getItem(LANG) || (/^ar\b/i.test(navigator.language || '') ? 'ar' : 'en'); pref = localStorage.getItem(PREF); } catch (_) { /* defaults */ }
  const t = k => T[k][lang === 'ar' ? 1 : 0], keep = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* this visit only */ } };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (cls, text, f) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', f); return b; };
  const roster = () => (typeof App !== 'undefined' && App.agents) ? App.agents() : [];

  /* ---------- the switch ---------- */
  let past = null; try { past = localStorage.getItem(PREF + '.last'); } catch (_) { /* none */ }
  if (past === 'side') document.body.classList.add('orbit');   // the shell of the last visit, before the crew is loaded
  const flip = button('orbit-switch', '', () => { pref = on ? 'classic' : 'side'; keep(PREF, pref); apply(); });
  flip.id = 'orbit-switch'; flip.hidden = true; stage.appendChild(flip);
  // the building is the company's: a station without one keeps the classic floor and never sees the switch
  const staffed = () => roster().filter(a => info.has(a.id) && a.id !== 'agent').length >= 40, wanted = () => pref !== 'classic' && staffed();
  // build mode, the small HUD and a newcomer's arrival belong to the classic floor, so they show it
  const covered = () => { const b = document.body.classList; return b.contains('refit-on') || b.contains('arriving') || document.documentElement.classList.contains('hud-mode') || !!document.querySelector('.wake-meeting'); };
  function apply() {
    const was = on, now = (on = wanted()) ? 'side' : 'classic'; if (now !== past) keep(PREF + '.last', past = now); document.body.classList.toggle('orbit', on); flip.textContent = t(on ? 'classic' : 'side'); flip.lang = lang; flip.hidden = !staffed();
    if (on !== was && typeof AgentPortraits !== 'undefined') { if (AgentPortraits.repaint) AgentPortraits.repaint(); }
    if (on && !ready) setup();
    if (ready) { const show = on && !covered(); stage.classList.toggle('orbit-shown', show); root.hidden = !show; if (typeof World !== 'undefined' && World.setFrameCap && !document.documentElement.classList.contains('hud-mode') && (show || apply.capped)) World.setFrameCap(show ? 3000 : 0); apply.capped = show; if (show) wake(); }
  }

  /* ---------- truth ---------- */
  const asks = new Map();   // agentId -> true while its open question or approval stands
  const since = new Map();  // agentId -> when this page first saw its run
  let asking = false;
  function ask(age) {
    const at = Date.now(); if (asking || at - companyAt < age || typeof Harness === 'undefined') return; companyAt = at; asking = true;
    Harness.api.get('/api/company').then(c => { if (c && Array.isArray(c.working)) { company = { working: c.working, waiting: c.waiting || [], at }; readTruth(); } }).catch(() => { /* an old list expires by itself */ }).then(() => { asking = false; });
  }
  function readTruth() {
    const list = roster(); L.sync(list); V.rows.clear(); for (const a of L.crew) { const d = info.get(a.id); if (d) { if (!V.rows.has(d.dept.id)) V.rows.set(d.dept.id, []); V.rows.get(d.dept.id).push(a); } }
    /* who runs: the engine's own list, plus a run this page started after that list was made. Without a recent list, the page's word */
    const now = Date.now(), live = new Set(), known = now - company.at < 15000; if (known) for (const w of company.working) live.add(w.agentId);
    for (const a of list) if (typeof World !== 'undefined' && World.agentRunsLive && World.agentRunsLive(a.id)) { if (!since.has(a.id)) since.set(a.id, now); if (!known || since.get(a.id) >= company.at) live.add(a.id); } else since.delete(a.id);
    asks.clear(); if (live.size && World.bodies) for (const b of World.bodies()) if (b.waitingApproval) asks.set(b.id, true);
    const queued = new Set(known ? company.waiting.map(w => w.agentId) : []), leading = new Set(company.working.map(w => w.delegatedBy).filter(Boolean));
    V.ui.tasks.clear(); for (const w of company.working) if (live.has(w.agentId) && w.task) V.ui.tasks.set(w.agentId, w.task);
    for (const a of list) L.tell(a.id, asks.has(a.id) ? 'ask' : queued.has(a.id) ? 'queue' : live.has(a.id) ? (leading.has(a.id) ? 'team' : 'work') : 'idle');
    ask(live.size ? 3000 : 6000);
    const cur = App.currentAgent && App.currentAgent(); if (cur && cur.id !== focus) { const first = focus === null; focus = cur.id; if (!first && !(V.ui.sel && V.ui.sel.id === focus)) look(focus); }   // chosen in the crew list: the camera goes there
    paintMap(); paintCard();
  }

  /* ---------- the page around the picture ---------- */
  let pick = null, map = null, card = null, langKey = null; const cells = new Map(), tools = [];
  function setup() {
    for (const d of CompanyData.departments) for (const a of d.agents) info.set(a.id, { dept: d, role: a.role.replace(/^[^:,]*[:,]\s*/, ''), ar: a.ar });
    S.layout(CompanyData.departments); ready = true;
    root = el('div', 'orbit-view'); cv = el('canvas', 'orbit-stage'); cv.setAttribute('role', 'img'); root.appendChild(cv);
    pick = el('select', 'orbit-pick'); pick.addEventListener('change', () => { V.ui.sel = null; V.toRoom(pick.value); wake(); });
    langKey = button('orbit-lang', '', () => I18n.set(lang === 'ar' ? 'en' : 'ar'));
    const bar = el('div', 'orbit-bar'); bar.append(pick, langKey);
    map = el('nav', 'orbit-map'); for (const row of S.PLAN) for (const id of row) { const b = button('orbit-cell', '', () => { V.ui.sel = null; V.toRoom(id); wake(); }); b.style.setProperty('--c', S.ROOMS[id].c); b.append(el('i'), el('b')); map.appendChild(b); cells.set(id, b); }
    const zoom = el('div', 'orbit-zoom'); for (const [k, s, f] of [['zoomIn', '+', () => V.zoomAt(1.4)], ['zoomOut', '−', () => V.zoomAt(1 / 1.4)], ['all', '⛶', () => V.toRoom('all')]]) { const b = button('', s, () => { f(); wake(); }); tools.push([b, k]); zoom.appendChild(b); }
    card = el('section', 'orbit-card'); card.hidden = true;
    root.append(bar, map, zoom, card); stage.appendChild(root);
    V.attach(cv); V.setCalm(matchMedia('(prefers-reduced-motion: reduce)').matches); L.setSeen(V.sees); V.ui.word = t;
    new ResizeObserver(fit).observe(stage); fit(); words(); hands(); readTruth(); V.toRoom('exec', true, S.ROOMS.exec.x1 + 330);
    if (typeof U !== 'undefined' && U.bus) U.bus.on('agent.run.start', () => ask(400)), U.bus.on('agent.run.end', p => { ask(400); if (!p || !p.agentId || p.internal || typeof RunOutcome === 'undefined') return; const o = RunOutcome.ofEnd(p, null); if (o.ok || /^(failed|refused|blocked)$/.test(o.outcome)) L.ended(p.agentId, o.ok); });
  }
  function fit() { if (!stage.clientWidth || !stage.clientHeight) return; const z = parseFloat(document.body.style.zoom); zoomed = z > 0 ? z : 1; const low = stage.clientHeight < 460; root.classList.toggle('low', low); V.setPad({ l: low ? 46 : stage.clientWidth > 480 ? 72 : 0 }); V.size(stage.clientWidth, stage.clientHeight, Math.min(window.devicePixelRatio || 1, 2) * zoomed); if (on && root && !root.hidden) V.draw(L.now()); }
  function words() {
    V.ui.lang = lang; root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr'; langKey.textContent = t('other'); langKey.lang = lang === 'ar' ? 'en' : 'ar'; cv.setAttribute('aria-label', t('canvas')); pick.setAttribute('aria-label', t('go')); map.setAttribute('aria-label', t('map'));
    pick.replaceChildren(new Option(t('all'), 'all'), ...S.PLAN.flat().map(id => new Option(S.ROOMS[id][lang === 'ar' ? 'ar' : 'en'], id))); for (const [b, k] of tools) { b.title = t(k); b.setAttribute('aria-label', t(k)); } flip.textContent = t(on ? 'classic' : 'side'); flip.lang = lang; shown.key = ''; paintMap(); paintCard();
  }
  /* the small map: one key per room, with how many work there and a mark when someone waits for the Commander */
  function paintMap() {
    const here = V.roomAt(); if (pick.value !== here) pick.value = here || '';
    for (const [id, b] of cells) { const n = V.rows.get(id) || [], w = n.filter(a => a.truth === 'work').length, q = n.filter(a => a.truth === 'ask').length, name = S.ROOMS[id][lang === 'ar' ? 'ar' : 'en'], key = [name, w, q, here === id].join('|'); if (b.dataset.key === key) continue; b.dataset.key = key;
      b.classList.toggle('here', here === id); b.classList.toggle('busy', w > 0); b.classList.toggle('asks', q > 0); b.lastChild.textContent = q ? '!' : w || ''; b.title = name + (w ? ' · ' + w + ' ' + t('at') : '') + (q ? ' · ' + q + ' ' + t('waits') : ''); b.setAttribute('aria-label', b.title); if (here === id) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
  }
  const shown = { key: '' };
  function paintCard() {
    const a = V.ui.sel; if (!a || !L.byId.has(a.id)) { V.ui.sel = null; card.hidden = true; shown.key = ''; return; }
    const d = info.get(a.id), r = roster().find(q => q.id === a.id), task = V.ui.tasks.get(a.id) || '', key = [a.id, a.name, a.truth, task, lang].join('|'); if (shown.key === key) return; shown.key = key;
    const face = el('canvas', 'orbit-face'); face.setAttribute('aria-hidden', 'true'); V.portrait(face, a.L, a.L.kind ? 2 : 1.5);
    const head = el('header'); const name = el('h4', '', a.name); name.dir = 'ltr'; head.append(name, button('orbit-x', '×', () => { V.ui.sel = null; V.cam.follow = null; paintCard(); })); head.lastChild.setAttribute('aria-label', t('close'));
    const kind = OrbitCast.species(a.L)[lang === 'ar' ? 1 : 0], dept = d ? d.dept[lang === 'ar' ? 'ar' : 'en'] : '', rank = a.id === 'agent' ? t('ceo') : d && d.dept.manager === a.id ? t('manager') : '';
    const state = el('p', 'orbit-state ' + a.truth, t(a.truth)); const text = el('div', 'orbit-text'); text.append(head, el('p', 'orbit-dept', [rank, dept, kind].filter(Boolean).join(' · ')));
    const job = d ? (lang === 'ar' ? d.ar : d.role) : (r && r.role) || ''; if (job) text.append(el('p', 'orbit-job', job)); text.append(state); if (task && a.truth !== 'idle') { const p = el('p', 'orbit-task', task); p.dir = 'auto'; text.append(p); }
    const row = el('div', 'orbit-row'); if (a.truth === 'ask') row.append(button('hot', t('answer'), () => talk(a.id))); else row.append(button('', t('chat'), () => talk(a.id)));
    row.append(button('', t('dossier'), () => dossier(a.id)), button('', t('screen'), () => screen(a.id))); text.append(row); card.replaceChildren(face, text); card.hidden = false;
  }

  if (typeof window !== 'undefined') window.addEventListener('starnet-lang', e => { lang = e.detail; if (root) words(); });   // app/i18n.js holds the choice for the whole interface

  /* ---------- the same doors the classic floor opens ---------- */
  function dossier(id) { const i = roster().findIndex(a => a.id === id); if (i >= 0 && typeof StationUI !== 'undefined' && StationUI.openAgent) StationUI.openAgent(i); }
  function talk(id) { if (typeof CrewRail !== 'undefined' && CrewRail.talk && CrewRail.talk(id)) return; dossier(id); }
  function screen(id) { if (typeof DeskScreen !== 'undefined' && DeskScreen.open) DeskScreen.open(id); }
  function look(id) { const a = L.byId.get(id); if (!a) return; V.ui.sel = a; V.toAgent(id); paintCard(); wake(); }
  function hands() {
    document.addEventListener('click', e => { const r = e.target.closest && e.target.closest('#crew .crew-row[data-agent-id]'); if (r && on && !root.hidden) look(r.dataset.agentId); }, true);   // a card in the crew list: the camera finds its agent
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.clientWidth / r.width, (e.clientY - r.top) * cv.clientHeight / r.height]; }, down = new Map(); let moved = 0, gap = 0;
    cv.addEventListener('pointerdown', e => { if (e.button) return; cv.setPointerCapture(e.pointerId); down.set(e.pointerId, at(e)); if (down.size === 1) moved = 0; gap = 0; });
    cv.addEventListener('pointermove', e => { const p = at(e), q = down.get(e.pointerId);
      if (!q) { const a = V.hit(...p); if (a !== V.ui.hov) { V.ui.hov = a; cv.style.cursor = a || V.deskAt(...p) ? 'pointer' : 'grab'; } else if (!a) cv.style.cursor = V.deskAt(...p) ? 'pointer' : 'grab'; return; }
      down.set(e.pointerId, p); moved += Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (down.size === 2) { const [m, n] = [...down.values()], d = Math.hypot(m[0] - n[0], m[1] - n[1]); moved = 99; if (gap) V.zoomAt(d / gap, (m[0] + n[0]) / 2, (m[1] + n[1]) / 2); gap = d; } else if (moved > 5) { V.pan(p[0] - q[0], p[1] - q[1]); cv.style.cursor = 'grabbing'; } });
    const up = e => { const p = down.get(e.pointerId); if (!p) return; down.delete(e.pointerId); if (moved > 5 || e.type === 'pointercancel') { cv.style.cursor = 'grab'; return; }
      const a = V.hit(...p), room = V.roomUnder(...p); if (V.isFar() && room) { V.ui.sel = null; V.toRoom(room.id, false, room.x); } else if (a) { V.ui.sel = a; V.toAgent(a.id); talk(a.id); } else { const d = V.deskAt(...p); if (d) screen(d.id); else V.ui.sel = null; } paintCard(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { V.ui.hov = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); V.zoomAt(Math.pow(1.0016, -e.deltaY * (e.deltaMode === 1 ? 30 : 1)), ...at(e)); }, { passive: false });
  }

  /* ---------- the clock: at most 30 pictures a second, fewer when one takes long, none while nobody can see it ---------- */
  function wake() { if (!raf && on && root && !root.hidden && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0; if (!on || root.hidden || document.hidden) return; raf = requestAnimationFrame(frame);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, gapMs = Math.max(calm ? 200 : 31, cost * 2); if (last && now - last < gapMs) return;
    const dt = last ? Math.min(.25, (now - last) / 1000) : .03; last = now; const t0 = performance.now();
    for (let left = dt; left > 0; left -= .05) L.tick(Math.min(.05, left), !calm); V.glide(dt); V.draw(L.now()); cost += (Math.min(80, performance.now() - t0) - cost) * .1;
  }
  /* pictures of the crew for the rest of the app (agentportraits.js): 'face' a head for a small round window, 'body' the whole figure */
  const pics = new Map();
  function picture(a, part) {
    if (!on || !a || !a.id || !(info.has(a.id) || roster().some(r => r.id === a.id))) return null;
    const key = part + a.id; if (pics.has(key)) return pics.get(key);
    const c = document.createElement('canvas'), look = OrbitCast.lookOf(a.id); V.portrait(c, look, 1); let out = c;
    if (part === 'face') { // the head is where the top rows are, also on a body with four legs
      const d = c.getContext('2d').getImageData(0, 0, c.width, Math.min(c.height, 30)).data; let sum = 0, n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 16) { sum += (i >> 2) % c.width; n++; }
      const f = document.createElement('canvas'); f.width = 40; f.height = 44; f.getContext('2d').drawImage(c, Math.round(20 - sum / Math.max(1, n)), 0); out = f.toDataURL(); }
    pics.set(key, out); return out;
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  for (const d of CompanyData.departments) for (const a of d.agents) info.set(a.id, { dept: d });
  setInterval(() => { const game = document.getElementById('screen-game'); if (document.hidden || !game || !game.classList.contains('active') || !roster().length) return; apply(); if (on && !root.hidden) readTruth(); }, 700);
  return { isOn: () => on, picture, stats: () => ({ cost, crew: L.crew.length }) };
})();
