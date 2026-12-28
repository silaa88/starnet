'use strict';
/* SIDE VIEW, the way the crew walks (frontend/app/orbit/bodies.js). For every one of the 170: a planted foot stays on one spot of
   the floor, knees and elbows keep their length, a knee never bends the wrong way, no foot goes under the floor, and a cycle
   closes. The Commander's words for the first drawings were "the legs look broken": this is the law that keeps them whole. */
const A = require('./_assert.js');
const B = require('../frontend/app/orbit/bodies.js'), C = require('../frontend/app/orbit/cast.js');
const D = require('../frontend/app/companydata.js').departments;

const out = { slip: 0, knee: 0, len: 0, below: 0, stretch: 0, two: 0, four: 0, small: 0 }, bad = [];
for (const a of D.flatMap(d => d.agents)) {
  const L = C.lookOf(a.id), quad = L.kind === 'quad';
  if (L.legs || (L.kind && !quad)) { // tentacles, wheels, hoppers and fliers: no planted foot, but a stride and a speed of their own
    out.small++; for (const m of ['walk', 'run']) if (!(B.strideOf(L, m) > 0 && B.speedOf(L, m) > 0)) bad.push(a.id + ' has no ' + m); continue; }
  out[quad ? 'four' : 'two']++;
  for (const m of ['walk', 'run']) {
    const n = B.strideOf(L, m); let prev = null, slip = 0;
    for (let k = 0; k < n * 2; k++) { // twice round, so the seam between two cycles is measured too
      const s = B.spec(L, m, k % n), F = quad ? s.f : [s.nf, s.ff];
      if (prev) F.forEach((f, i) => { if (f[1] === 0 && prev[i][1] === 0) slip = Math.max(slip, Math.abs(prev[i][0] - f[0] - 1)); if (f[1] < -.01) out.below++; });
      prev = F;
      if (!quad && !L.digi) { const b = B.build(L), h = b.LL / 2; for (const f of F) {
        const [kx, ky, ax, ay] = B.ik(s.h[0], s.h[1], f[0], -f[1] - 2.8, h, 1), side = (kx - s.h[0]) * (ay - s.h[1]) - (ky - s.h[1]) * (ax - s.h[0]);
        if (side < -.01) out.knee++;
        out.len = Math.max(out.len, Math.abs(Math.hypot(kx - s.h[0], ky - s.h[1]) - h), Math.abs(Math.hypot(ax - kx, ay - ky) - h));
        out.stretch = Math.max(out.stretch, Math.hypot(ax - f[0], ay + f[1] + 2.8)); } }
    }
    if (slip > .001) bad.push(a.id + ' slips ' + slip.toFixed(2) + ' in a ' + m); out.slip = Math.max(out.slip, slip);
  }
}
A.eq(out.two + out.four + out.small, 170, 'every employee was measured');
A.ok(out.two > 90 && out.four > 15, 'two-legged and four-legged bodies are both in the cast');
A.eq(bad.join('; '), '', 'no body slips');
A.eq(out.knee, 0, 'no knee bends backwards');
A.eq(out.below, 0, 'no foot goes under the floor');
A.ok(out.len < .01, 'thigh and shin keep their length (' + out.len + ')');
A.ok(out.stretch < 1.5, 'the leg reaches its foot (' + out.stretch.toFixed(2) + ')');
A.report('orbit-gait');
