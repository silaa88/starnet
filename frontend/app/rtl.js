/* STARNET — rtl.js : the whole page right to left, for Arabic (i18n.js turns it on and off).

   Text direction alone mirrors flex rows, grids and start-aligned text. The rest of the look is written as left and right in the
   style sheets, so this file mirrors those rules where they are, in the page's own copy: every selector keeps its weight, a sheet
   loaded later is mirrored too, and switching back puts each rule's own text back. Nothing on disk is generated or duplicated.

   Not mirrored: the station floor and its overlays (their coordinates come from the drawing), code, and whatever a script places by
   an inline `left` (css/i18n.css lets go of its right side). */
'use strict';
const Rtl = (() => {
  const PAIRS = [['margin-left', 'margin-right'], ['padding-left', 'padding-right'], ['left', 'right'], ['scroll-margin-left', 'scroll-margin-right'], ['scroll-padding-left', 'scroll-padding-right'],
    ['border-left-width', 'border-right-width'], ['border-left-style', 'border-right-style'], ['border-left-color', 'border-right-color'], ['border-top-left-radius', 'border-top-right-radius'], ['border-bottom-left-radius', 'border-bottom-right-radius']];
  // shorthands whose parts cannot be read one by one when they hold a var(): name -> what the sides are called
  const WHOLE = ['margin', 'padding', 'inset', 'border-radius', 'border-width', 'border-style', 'border-color'], SIDES = ['border-left', 'border-right'];
  // surfaces that keep their own left and right
  const KEEP = /\[dir=|#stage|#world|#build|\.bw-|\.fin-?card|\.orbit|\.co\b|\.co-|\.term-resize|\.term-grip|\.cratecard|\.crate-card|#logo\b|tut-spot|coach-ring|\.xterm|\.cm-|crt|scanline|starfield/;
  const parts = v => { const out = []; let depth = 0, cur = ''; for (const c of String(v).trim()) { if (c === '(') depth++; if (c === ')') depth--; if (c === ' ' && !depth) { if (cur) out.push(cur); cur = ''; } else cur += c; } if (cur) out.push(cur); return out; };
  const four = p => [p[0], p[1] ?? p[0], p[2] ?? p[0], p[3] ?? p[1] ?? p[0]];
  // `1px 2px 3px 4px` -> `1px 4px 3px 2px`; a radius goes corner by corner, each half of a `/` on its own
  function mirrorBox(name, v) {
    if (name === 'border-radius') return v.split('/').map(h => { const p = parts(h); if (p.length < 2) return h.trim(); const [a, b, c, d] = p.length === 2 ? [p[0], p[1], p[0], p[1]] : p.length === 3 ? [p[0], p[1], p[2], p[1]] : p; return [b, a, d, c].join(' '); }).join(' / ');
    const p = parts(v); if (p.length < 4) return v; const [t, r, b, l] = four(p); return [t, l, b, r].join(' ');
  }
  // a sideways slide goes the other way; the -50% that centres a thing stays
  const mirrorMove = v => v.replace(/translate(X|3d)?\(\s*([^,()]+(?:\([^()]*\))?[^,()]*)/g, (all, kind, x) => { x = x.trim(); if (/^-?50%$/.test(x) || /^0(?![.\d])/.test(x)) return all; return 'translate' + (kind || '') + '(' + (/^-[\d.]+[a-z%]+$/.test(x) ? x.slice(1) : /^[\d.]+[a-z%]+$/.test(x) ? '-' + x : 'calc(-1 * (' + x + '))'); });
  // the arrow of a select is two halves drawn at a distance from the right edge
  const mirrorArrow = v => { const xs = v.split(/,(?![^(]*\))/).map(s => s.trim().replace(/^calc\(100% - ([\d.]+px)\)/, '$1').replace(/^right ([\d.]+px)/, 'left $1')); return xs.every(x => /^(?:left )?[\d.]+px/.test(x)) ? xs.reverse().join(', ') : v; };
  const WORD = { left: 'right', right: 'left' };

  /* the changes one declaration block needs: [[property, value or '' to drop, priority]] ; pure, over anything with getPropertyValue */
  function mirror(st) {
    const out = [], get = k => st.getPropertyValue(k), pri = k => st.getPropertyPriority(k), put = (k, v, p) => out.push([k, v, p]);
    const centred = /^(?:50%|calc\(50%)/.test(get('left')) || /^(?:50%|calc\(50%)/.test(get('right'));
    for (const [l, r] of PAIRS) {
      if (l === 'left' && centred) continue;
      const a = get(l), b = get(r); if (a === b && pri(l) === pri(r)) continue;
      put(l, b, pri(r)); put(r, a, pri(l));
    }
    for (const k of WHOLE) { const v = get(k); if (v && v.includes('var(')) { const m = mirrorBox(k, v); if (m !== v) put(k, m, pri(k)); } }
    { const [l, r] = SIDES, a = get(l), b = get(r); if ((a.includes('var(') || b.includes('var(')) && a !== b) { put(l, b, pri(r)); put(r, a, pri(l)); } }
    for (const k of ['text-align', 'float', 'clear']) { const v = get(k); if (WORD[v]) put(k, WORD[v], pri(k)); }
    const move = get('transform'); if (move && move.includes('translate') && !centred) { const m = mirrorMove(move); if (m !== move) put('transform', m, pri('transform')); }
    return out;
  }

  /* ---- the page ---- */
  // property by property: a rule's whole text loses a border that a variable colours when it is read back and written again
  const write = (st, list) => { for (const [k] of list) st.removeProperty(k); for (const [k, v, p] of list) if (v) st.setProperty(k, v, p); };
  const before = new Map(); let on = false, heads = null;
  function flip(rules) {
    for (const r of rules) {
      if (r.type === 7) continue;                                  // keyframes: motion, not layout
      if (r.selectorText != null && r.style && !KEEP.test(r.selectorText)) {
        const todo = mirror(r.style), at = /\bselect\b/.test(r.selectorText) ? r.style.getPropertyValue('background-position') : '', arrow = at && mirrorArrow(at);
        if (at && arrow !== at) todo.push(['background-position', arrow, r.style.getPropertyPriority('background-position')]);
        if (todo.length) { before.set(r, todo.map(([k]) => [k, r.style.getPropertyValue(k), r.style.getPropertyPriority(k)])); write(r.style, todo); }
      }
      if (r.cssRules) flip(r.cssRules);
    }
  }
  const done = new WeakSet();
  function sheets() {
    for (const s of document.styleSheets) { if (done.has(s)) continue; let rules; try { rules = s.cssRules; } catch (_) { continue; } done.add(s); flip(rules); }
  }
  function set(next) {
    if (next === on) return; on = next;
    if (on) {
      sheets(); heads = heads || new MutationObserver(list => { for (const m of list) for (const n of m.addedNodes) if (n.nodeName === 'LINK') n.addEventListener('load', () => on && sheets(), { once: true }); sheets(); });
      heads.observe(document.head, { childList: true });
    } else { heads.disconnect(); for (const [r, was] of before) write(r.style, was); before.clear(); for (const s of document.styleSheets) done.delete(s); }
    document.documentElement.dir = on ? 'rtl' : 'ltr';
    window.dispatchEvent(new Event('resize'));                     // the seams, the logo and the open window measure again
  }

  // in a row of tabs, choices or seams the left arrow means "next" when the row reads from the right. The floor and text fields keep theirs
  if (typeof KeyboardEvent !== 'undefined') {
    const d = Object.getOwnPropertyDescriptor(KeyboardEvent.prototype, 'key'), ROWS = '[role="tab"],[role="radio"],[role="separator"],[role="tablist"],[role="toolbar"],#bottombar,#left';
    Object.defineProperty(KeyboardEvent.prototype, 'key', { ...d, get() {
      const k = d.get.call(this); if (!on || (k !== 'ArrowLeft' && k !== 'ArrowRight')) return k;
      const t = this.target; if (!t || !t.closest || t.closest('input,textarea,[contenteditable],.term-resize') || !t.closest(ROWS)) return k;
      return k === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft'; } });
  }
  return { set, on: () => on, mirror, mirrorBox, mirrorMove, mirrorArrow };
})();
if (typeof module !== 'undefined') module.exports = Rtl;
