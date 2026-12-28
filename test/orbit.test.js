'use strict';
/* SIDE VIEW (frontend/app/orbit/*). Held here: everyone has a look and a seat of their own, the building has every department in both
   languages, the crew's life never jams the lifts, an agent is shown at work only while the station says so, and the view stays a
   layer that can be switched off: it loads locally, polls through Harness, and grants nothing. */
const fs = require('fs'), path = require('path'), A = require('./_assert.js');
const root = path.join(__dirname, '..', 'frontend'), rd = p => fs.readFileSync(path.join(root, p), 'utf8');
const C = require('../frontend/app/orbit/cast.js'), S = require('../frontend/app/orbit/station.js'), L = require('../frontend/app/orbit/life.js');
const D = require('../frontend/app/companydata.js').departments, people = D.flatMap(d => d.agents);

/* ---------- looks ---------- */
const bare = o => JSON.stringify(o, (k, v) => k === 'B' || k === 'id' ? undefined : v), looks = people.map(a => bare(C.lookOf(a.id)));
A.eq(people.length, 170, '170 employees');
A.eq(new Set(looks).size, 170, 'no two employees look the same');
A.ok(people.filter(a => C.lookOf(a.id).kind).length >= 25, 'animals and small creatures are among the employees');
for (const a of people) { const s = C.species(C.lookOf(a.id)); if (!(s && s[0] && /[\u0600-\u06ff]/.test(s[1]))) A.ok(false, a.id + ' has no species in both languages'); }
A.eq(bare(C.lookOf('someone-new')), bare(C.lookOf('someone-new')), 'an agent from outside the company keeps one look');

/* ---------- the building ---------- */
S.layout(D);
for (const d of D) { const o = S.ROOMS[d.id]; A.ok(o && o.en === d.en && o.ar === d.ar && o.manager === d.manager, d.id + ' has its room, names and manager'); }
for (const o of Object.values(S.ROOMS)) A.ok(o.en && /[\u0600-\u06ff]/.test(o.ar), o.id + ' is named in both languages');
A.eq(S.seats.filter(s => s.who).map(s => s.who).sort().join(), people.map(a => a.id).sort().join(), 'one seat per employee');
for (const d of D) A.ok(d.agents.every(a => S.seats.find(s => s.who === a.id).room === d.id), d.id + ': its crew sits in it');
{ let hit = ''; for (const o of Object.values(S.ROOMS)) { const x = o.seats.map(s => s.x).sort((p, q) => p - q); for (let i = 1; i < x.length; i++) if (x[i] - x[i - 1] < 30) hit += o.id + ' '; if (x.some(v => v < o.x1 || v > o.x2)) hit += o.id + ' outside '; } A.eq(hit, '', 'seats stand apart and inside their room'); }

/* ---------- their life, twelve minutes of it ---------- */
let seed = 7; L.setRandom(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
const list = people.map(a => ({ id: a.id, name: a.name })).concat([{ id: 'guest-1', name: 'GUEST' }, { id: 'guest-2', name: 'GUEST2' }, { id: 'g3', name: 'G3' }, { id: 'g4', name: 'G4' }, { id: 'g5', name: 'G5' }, { id: 'g6', name: 'G6' }]);
L.setSeen(() => true); L.sync(list); A.eq(L.crew.length, 176, 'agents hired outside the company are shown too, also when the spare seats are taken');
const o = { bad: 0, jump: 0, typed: 0, wait: 0, rode: 0, late: 0 }, was = new Map(), goal = new Map(), workers = ['software-forge', 'research-nova', 'market-stock', 'infrasec-sentinel', 'agent'].filter(id => L.byId.has(id)), told = new Map();
A.eq(workers.length, 5, 'the five test workers exist');
for (let i = 0; i < 12 * 60 * 20; i++) {
  const t = i / 20; if (i === 100) for (const id of workers) { L.tell(id, 'work'); told.set(id, t); } if (i === 5000) { for (const id of workers) L.tell(id, 'idle'); told.clear(); L.ended('software-forge', true); } if (i === 6000) L.tell('exec-axis', 'ask'); if (i === 8000) L.tell('exec-axis', 'idle');
  L.tick(.05);
  for (const a of L.crew) {
    if (!Number.isFinite(a.x + a.z + a.wk)) o.bad++; if (a.pose === 'type' && a.truth !== 'work') o.typed++;
    const q = was.get(a); if (q && ((a.f !== q[1] && a.lift !== 'exit') || Math.abs(q[0] - a.x) > 9)) o.jump++; if (q && a.f !== q[1]) o.rode++; was.set(a, [a.x, a.f]);
    const g = a.goal ? (goal.get(a) || 0) + .05 : 0; goal.set(a, g); o.wait = Math.max(o.wait, g);
    if (told.has(a.id) && t - told.get(a.id) > 100 && !L.busy(a)) o.late++;
  }
}
A.eq(o.bad, 0, 'positions stay numbers'); A.eq(o.jump, 0, 'nobody jumps'); A.ok(o.rode > 5, 'the lifts are used (' + o.rode + ')'); A.ok(o.wait < 150, 'no trip gets stuck (longest ' + o.wait.toFixed(0) + ' s)');
A.eq(o.typed, 0, 'nobody types without a live run'); A.eq(o.late, 0, 'an agent with a live run is at its desk within 100 s');
L.sync(list.slice(0, 100)); A.eq(L.crew.length, 100, 'who left the roster leaves the picture'); for (let i = 0; i < 400; i++) L.tick(.05); A.ok(L.crew.every(a => Number.isFinite(a.x)), 'and life goes on');

/* ---------- a layer over the station, not a second truth ---------- */
const src = ['pix', 'bodies', 'cast', 'station', 'life', 'view', 'orbit'], html = rd('index.html'), page = rd('app/orbit/orbit.js'), css = rd('css/orbit.css');
let at = -1; for (const f of src) { const i = html.indexOf('app/orbit/' + f + '.js'); A.ok(i > at, f + '.js loads in order'); at = i; } A.ok(html.includes('css/orbit.css'), 'its style is loaded');
A.ok(html.indexOf('app/companydata.js') < html.indexOf('app/orbit/pix.js') && html.indexOf('app/orbit/orbit.js') < html.indexOf('app/app.js'), 'after the company, before the app');
for (const f of src) { const t = rd('app/orbit/' + f + '.js'); A.ok(!/\bfetch\(|XMLHttpRequest|https?:\/\/|new Image\(/.test(t), f + '.js reaches nothing outside'); }
A.ok(/World\.agentRunsLive/.test(page) && /'\/api\/company'/.test(page) && /waitingApproval/.test(page), 'states come from the station');
A.ok(!/Harness\.api\.(post|put|del)/.test(page), 'it reads, it never writes');
A.ok(/refit-on/.test(page) && /hud-mode/.test(page) && /arriving/.test(page), 'build mode, the HUD and arrivals keep the classic floor');
A.ok(css.slice(css.indexOf('THE CALM SHELL')).split('\n').filter(l => /^(html |body)/.test(l)).every(l => l.includes('.orbit')), 'the shell changes only while the side view is chosen');
{ const T = page.slice(page.indexOf('const T = {'), page.indexOf('const stage =')), pairs = [...T.matchAll(/(\w+): \['([^']+)', '([^']+)'\]/g)]; A.ok(pairs.length >= 20 && pairs.every(m => m[1] === 'other' || /[\u0600-\u06ff]/.test(m[3])), 'its words are in both languages'); }
A.report('orbit');
