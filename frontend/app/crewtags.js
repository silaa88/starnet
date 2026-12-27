/* STARNET — crewtags.js : a company's names stay on the floor, one small tag over each agent, with a green mark on the ones a
   live run proves are working. Drawn only while a company is set up and the names are switched on (COMPANY › NAMES), and only
   when the camera is close enough to read them; an agent at work is named at any distance. world.js calls draw() once a frame.
   Text is measured once per name. The hovered agent has the full nameplate, so it is skipped here. */
'use strict';
const CrewTags = (() => {
  const KEY = 'starnet.company.names', FONT = '13px "VT323","Courier New",monospace', NEAR = 1.6;
  const widths = new Map();
  let company = false, on = true;
  try { on = localStorage.getItem(KEY) !== '0'; } catch (_) { /* no storage: the names show */ }
  const enabled = () => company && on;
  // bodies: the floor's own; at(body) -> { x, y } the drawn head-top in css px; k: css px per floor px
  function draw(ctx, dpr, bodies, at, k, isWorking, skip) {
    if (!enabled()) return;
    const w = ctx.canvas.width / dpr, h = ctx.canvas.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.shadowBlur = 0;
    for (const b of bodies) {
      if (!b || b.unplaced || b === skip) continue;
      const busy = isWorking(b.id);
      if (!busy && k < NEAR) continue;
      const p = at(b); if (p.x < -60 || p.y < -10 || p.x > w + 60 || p.y > h + 20) continue;
      const name = String(b.name || b.id || '');
      let tw = widths.get(name); if (tw === undefined) widths.set(name, tw = Math.ceil(ctx.measureText(name).width));
      const bw = tw + (busy ? 15 : 6), x = Math.round(p.x - bw / 2), y = Math.round(p.y - 16);
      ctx.fillStyle = 'rgba(6,5,4,0.8)'; ctx.fillRect(x, y, bw, 13);
      if (busy) { ctx.fillStyle = '#7bc88a'; ctx.fillRect(x + 4, y + 4, 5, 5); }
      ctx.fillStyle = busy ? '#d5f5dc' : (b.color || '#ffaa33'); ctx.fillText(name, x + (busy ? 12 : 3), y + 7);
    }
  }
  return { draw, enabled, isOn: () => on, setCompany(v) { company = !!v; },
    setOn(v) { on = !!v; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (_) { /* this visit only */ } } };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CrewTags;
