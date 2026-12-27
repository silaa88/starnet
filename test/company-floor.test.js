/* node test/company-floor.test.js — the company's rooms and desks, on the real station model. */
'use strict';
const A = require('./_assert.js');
const WM = require('../frontend/app/worldmodel.js');
const F = require('../frontend/app/companyfloor.js');
const { departments } = require('../frontend/app/companydata.js');
const { cleanOrg } = require('../sidecar/company.js');

const st = WM.create(WM.starterDoc());
A.ok(st.ensureWorkstation('agent').ok, 'the lead has the starter desk');
A.ok(st.ensureWorkstation('my-nova').ok, 'and an agent recruited by hand has its own');
const have = [{ id: 'agent', name: 'PIXEL' }, { id: 'my-nova', name: 'Nova' }, { id: 'pet', name: 'PET' }];
const plan = F.crew(departments, have), all = plan.flatMap(d => d.agents);
A.eq(all.length + ' ' + new Set(all.map(a => a.id)).size, '170 170', 'every agent once');
A.eq(all.filter(a => a.aboard).map(a => a.id).join(), 'agent,my-nova', 'the lead, whatever its name, and an agent already aboard under the same name are not recruited again');
A.eq(plan.find(d => d.id === 'research').manager, 'my-nova', 'a department follows its manager\'s real id');
A.ok(cleanOrg({ departments: plan.map(d => ({ id: d.id, en: d.en, ar: d.ar, manager: d.manager, members: d.agents.map(a => a.id) })) }).ok, 'the chart it makes is one the station takes');

const home = st.homeWorkstation('my-nova').id, before = st.rooms().length, t0 = Date.now();
const r = F.rooms(st, plan);
A.ok(r.ok, 'the rooms are built: ' + (r.msg || ''));
A.eq(r.rooms + ' ' + r.desks, '20 168', '20 rooms, a desk for everyone who had none (' + (Date.now() - t0) + ' ms)');
A.eq(st.homeWorkstation('my-nova').id, home, 'an agent keeps the desk it had');
for (const d of plan) for (const a of d.agents) {
  const p = st.homeWorkstation(a.id), room = p && st.roomById(st.roomAt(p.x, p.y));
  if (!p || (a.id !== 'agent' && a.id !== 'my-nova' && room.name !== d.en)) A.ok(false, a.name + ' sits in ' + (room && room.name));
}
// every room can be walked to: follow the doors from the first room
const g = st.projectGeometry(), at = (x, y) => st.roomAt(x + g.origin.tx, y + g.origin.ty);
const doors = g.doorDefs.map(([x1, y1, x2, y2]) => [at(x1, y1), at(x2, y2)]);
const seen = new Set([st.rooms()[0].id]);
for (let grew = true; grew;) { grew = false; for (const [a, b] of doors) if (seen.has(a) !== seen.has(b)) { seen.add(a); seen.add(b); grew = true; } }
A.eq(seen.size, st.rooms().length, 'every department can be walked to');
const again = F.rooms(st, plan);
A.eq(again.ok + ' ' + again.rooms + ' ' + again.desks, 'true 0 0', 'a second run changes nothing');
st.undo();
A.eq(st.rooms().length, before, 'UNDO takes the rooms away together');
A.report('company-floor');
