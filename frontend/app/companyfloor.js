/* STARNET — companyfloor.js : puts the company on the station. Two jobs, both safe to repeat:
     crew(data, have)      which of the company's agents are aboard (by id, else by name) and which are to be recruited
     rooms(station, plan)  one named room per department, one desk per agent that has none. One undo slot, all or nothing.
   Nothing here moves, renames or removes what the Commander built: an agent that already has a desk keeps it.
   Pure over the WorldModel station it is handed (test/company-floor.test.js runs it on the real one). */
'use strict';
const CompanyFloor = (() => {
  const W = 17, H = 9, PER_ROW = 5, COLS = 5, GAP_X = 3, GAP_Y = 5;   // a room seats 10 in two rows, with a walkway round every desk; the gaps leave each room its own walls and name sign
  const DESKS = []; for (const y of [2, 5]) for (let i = 0; i < PER_ROW; i++) DESKS.push({ x: 1 + i * 3, y });

  /* data = CompanyData.departments; have = [{ id, name }] the live crew. -> [{ id, en, ar, manager, agents:[{ id, name, role, ar, aboard }] }]
     with the ids the station really uses, so an agent recruited by hand under the same name is that agent. */
  function crew(data, have) {
    const norm = s => String(s || '').trim().toUpperCase(), byId = new Set(have.map(a => a.id)), byName = new Map(have.filter(a => a.id !== 'agent').map(a => [norm(a.name), a.id]));   // the lead becomes ATLAS, whatever it is called now
    return data.map(d => {
      const agents = d.agents.map(a => {
        const id = a.id === 'agent' ? 'agent' : byName.get(norm(a.name)) || a.id;
        return { id, wanted: a.id, name: a.name, role: a.role, ar: a.ar, aboard: byId.has(id) };
      });
      return { id: d.id, en: d.en, ar: d.ar, manager: agents.find(a => a.wanted === d.manager).id, agents };
    });
  }

  // does a room at this rect share an edge with something already built?
  function touches(station, r) {
    for (let y = r.y1; y <= r.y2; y++) if (station.roomAt(r.x1 - 1, y) || station.roomAt(r.x2 + 1, y)) return true;
    for (let x = r.x1; x <= r.x2; x++) if (station.roomAt(x, r.y1 - 1) || station.roomAt(x, r.y2 + 1)) return true;
    return false;
  }
  const roomNamed = (station, name) => station.rooms().find(r => r.name === name);
  function rooms(station, plan) {
    const fail = msg => ({ ok: false, msg });
    const need = plan.filter(d => !roomNamed(station, d.en) && d.agents.some(a => !station.homeWorkstation(a.id)));
    const out = { ok: true, rooms: 0, desks: 0 };
    if (!plan.some(d => (need.includes(d) || roomNamed(station, d.en)) && d.agents.some(a => !station.homeWorkstation(a.id)))) return out;   // nothing to build: no empty undo step
    const r = station.transact(() => {
      if (need.length) {
        // a grid of rooms joined by short hallways, at the first free place where one of its rooms touches the station
        const cols = Math.min(COLS, need.length), rows = Math.ceil(need.length / cols);
        const rectAt = (s, i) => { const x = s.x1 + (i % cols) * (W + GAP_X), y = s.y1 + Math.floor(i / cols) * (H + GAP_Y); return { x1: x, y1: y, x2: x + W - 1, y2: y + H - 1 }; };
        const spot = station.roomSpots(cols * (W + GAP_X) - GAP_X, rows * (H + GAP_Y) - GAP_Y, 'hab', 0).find(s => need.some((_, i) => touches(station, rectAt(s, i))));
        if (!spot) return fail('There is no free space beside the station for ' + need.length + ' rooms.');
        for (let i = 0; i < need.length; i++) {
          const at = rectAt(spot, i), res = station.addRoom({ kind: 'hab', name: need[i].en, rect: at });
          if (!res.ok) return res;
          out.rooms++;
          const halls = [];
          if (i % cols) halls.push({ x1: at.x1 - GAP_X, y1: at.y1 + 3, x2: at.x1 - 1, y2: at.y1 + 5 });
          if (i >= cols) halls.push({ x1: at.x1 + 7, y1: at.y1 - GAP_Y, x2: at.x1 + 9, y2: at.y1 - 1 });
          for (const rect of halls) { const h = station.placeHallway({ rect }); if (!h.ok) return h; }
        }
      }
      for (const d of plan) {
        const room = roomNamed(station, d.en); if (!room) continue;
        const at = room.rects[0], free = DESKS.slice();
        for (const a of d.agents) {
          if (station.homeWorkstation(a.id)) continue;
          let placed = null;
          while (free.length && !(placed && placed.ok)) { const s = free.shift(); placed = station.addProp({ t: 'desk', x: at.x1 + s.x, y: at.y1 + s.y, w: 2, h: 1, block: true }); }
          if (!placed || !placed.ok) return fail('No free place for the desk of ' + a.name + ' in ' + d.en + '.');
          const bound = station.assignPropAgent(placed.id, a.id);
          if (!bound.ok) return bound;
          out.desks++;
        }
      }
      return { ok: true };
    }, 'COMPANY ROOMS');
    return r.ok ? out : fail(r.msg || r.error || 'The rooms could not be built.');
  }
  const deskless = (station, plan) => plan.flatMap(d => d.agents).filter(a => a.aboard && !station.homeWorkstation(a.id));
  return { crew, rooms, deskless };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CompanyFloor;
