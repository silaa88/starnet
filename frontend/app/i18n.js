/* STARNET — i18n.js : the interface in Arabic, over the English one.

   The station's screens are written in English by many files. This layer translates what they put on screen and changes nothing
   else: it watches the page, looks each piece of interface text up in the word list (i18n-ar.js, loaded only when Arabic is on)
   and shows the Arabic. Text the list does not know stays as it is, so names, chats, files and results are never touched.

   The rest of the app must not notice. Code that reads a label back (textContent, nodeValue, innerHTML, getAttribute) gets the English it wrote, so a
   comparison or a check on a label works the same in both languages.

   The page is laid out right to left by rtl.js, and each text keeps the direction of its own letters (css/i18n.css). The choice is kept in the
   browser under the key the COMPANY window and the side view already use, and `starnet-lang` tells them when it changes. */
'use strict';
const I18n = (() => {
  const KEY = 'starnet.company.lang', ATTRS = ['title', 'aria-label', 'placeholder', 'data-tip'], AR = /[\u0600-\u06ff]/;
  // what people and agents wrote, code, and the two surfaces that carry both languages themselves
  const SKIP = 'script,style,textarea,pre,code,svg,[contenteditable],.cmsg-body,.cmsg.user,.co,.orbit-view,.orbit-switch,[data-no-i18n]';
  const text = new WeakMap(), attrs = new WeakMap();   // node -> { en, ar } ; element -> { attribute: { en, ar } }
  let words = null, rules = [], on = false, watch = null, names = null, namesOf = '';

  /* ---- the lookup: exact first, then with numbers as #, then with a crew name as @ ---- */
  const NUM = /\d+(?:[.,:]\d+)*/g, flat = s => s.replace(/\s+/g, ' ').trim();
  const own = k => Object.prototype.hasOwnProperty.call(words, k) ? words[k] : null;
  function crewNames() {
    let list = []; try { list = App.agents().map(a => a && a.name).filter(n => typeof n === 'string' && n.length > 1); } catch (_) { /* before the crew loads */ }
    const now = list.join('\n'); if (now !== namesOf) { namesOf = now; names = list.length ? new RegExp('(^|[^A-Za-z])(' + [...new Set(list)].sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![A-Za-z])', 'g') : null; }
    return names;
  }
  const fill = (out, nums, who) => { let i = 0, j = 0; return out.replace(/[#@]/g, c => c === '#' ? (i < nums.length ? nums[i++] : c) : (j < who.length ? who[j++] : c)); };
  /* whole families of labels: [pattern, Arabic]; $1 is looked up on its own first, so a room or a skill inside it is translated too */
  function family(s) {
    for (const [re, out] of rules) { const m = re.exec(s); if (m) return out.replace(/\$(\d)/g, (_, i) => { const part = m[i] || ''; return find(part) || part; }); } return null;
  }
  const find = s => lookup(s) ?? family(s);
  function lookup(s) {
    let hit = own(s); if (hit != null && !/[#@]/.test(hit)) return hit;
    const nums = s.match(NUM) || [], bare = s.replace(NUM, '#'); hit = own(bare); if (hit != null) return fill(hit, nums, []);
    // a crew member's name may hold a digit: names come out before numbers do
    const re = crewNames(); if (!re) return null; const who = [], rest = s.replace(re, (all, before, name) => { who.push(name); return before + '@'; }); if (!who.length) return null;
    const n2 = rest.match(NUM) || []; hit = own(rest.replace(NUM, '#')); return hit == null || !hit.includes('@') ? null : fill(hit, n2, who);
  }
  function tr(s) {
    if (!words || typeof s !== 'string' || s.length > 1500 || AR.test(s) || !/[A-Za-z]{2}|\bPM\b/.test(s)) return null;
    const hit = find(flat(s)); return hit == null ? null : /^\s*/.exec(s)[0] + hit + /\s*$/.exec(s)[0];
  }

  /* ---- putting it on the page ---- */
  const data = Object.getOwnPropertyDescriptor(typeof CharacterData === 'undefined' ? {} : CharacterData.prototype, 'data');
  function paintText(n) {
    const v = data.get.call(n), had = text.get(n); if (had && v === had.ar) return;
    const p = n.parentElement; if (!p || p.closest(SKIP)) return;
    const ar = tr(v); if (ar == null) { if (had) { text.delete(n); if (!AR.test(textGet.call(p))) p.removeAttribute('data-ar'); } return; }
    text.set(n, { en: v, ar }); data.set.call(n, ar); p.setAttribute('data-ar', '');
  }
  function paintAttr(e, k) {
    const v = attrGet.call(e, k); if (v == null) return; let had = attrs.get(e); if (had && had[k] && had[k].ar === v) return;
    if (e.closest('.co,.orbit-view,.orbit-switch,[data-no-i18n]')) return;
    const ar = tr(v); if (ar == null) { if (had) delete had[k]; return; }
    if (!had) attrs.set(e, had = {}); had[k] = { en: v, ar }; e.setAttribute(k, ar);
  }
  function each(root, onText, onAttr) {
    if (root.nodeType === 3) { onText(root); return; } if (root.nodeType !== 1) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT); let n = root;
    do { if (n.nodeType === 3) onText(n); else for (const k of ATTRS) if (n.hasAttribute(k)) onAttr(n, k); } while ((n = w.nextNode()));
  }
  const paint = root => each(root, paintText, paintAttr);
  function restore() {
    each(document.body, n => { const h = text.get(n); if (h) { if (data.get.call(n) === h.ar) data.set.call(n, h.en); text.delete(n); } }, (e, k) => { const h = attrs.get(e); if (h && h[k]) { if (attrGet.call(e, k) === h[k].ar) e.setAttribute(k, h[k].en); delete h[k]; } });
    for (const e of document.querySelectorAll('[data-ar]')) e.removeAttribute('data-ar');
  }
  function seen(list) {
    for (const m of list) if (m.type === 'childList') { for (const n of m.addedNodes) if (n.isConnected) paint(n); } else if (m.type === 'characterData') { if (m.target.isConnected) paintText(m.target); } else paintAttr(m.target, m.attributeName);
  }

  /* ---- reading a label back gives the English that was written ---- */
  let textGet = null, htmlGet = null, attrGet = typeof Element === 'undefined' ? null : Element.prototype.getAttribute, patched = false;
  if (typeof Node !== 'undefined') { textGet = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent').get; htmlGet = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML').get; }
  function english(node) { const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT); let out = '', n; while ((n = w.nextNode())) { const h = text.get(n), v = data.get.call(n); out += h && h.ar === v ? h.en : v; } return out; }
  function patch() {
    if (patched) return; patched = true;
    const td = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent'), hd = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    Object.defineProperty(Node.prototype, 'textContent', { ...td, get() {
      const v = textGet.call(this); if (!on || !v || !AR.test(v)) return v;
      if (this.nodeType === 3) { const h = text.get(this); return h && h.ar === v ? h.en : v; } return this.nodeType === 1 || this.nodeType === 11 ? english(this) : v; } });
    const said = (n, v) => { const h = on && v && AR.test(v) ? text.get(n) : null; return h && h.ar === v ? h.en : v; }, nv = Object.getOwnPropertyDescriptor(Node.prototype, 'nodeValue');
    Object.defineProperty(CharacterData.prototype, 'data', { ...data, get() { return said(this, data.get.call(this)); } });
    Object.defineProperty(Node.prototype, 'nodeValue', { ...nv, get() { return said(this, nv.get.call(this)); } });
    Object.defineProperty(Element.prototype, 'innerHTML', { ...hd, get() {
      const v = htmlGet.call(this); if (!on || !AR.test(v)) return v;
      const copy = this.cloneNode(true), a = document.createTreeWalker(this, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT), b = document.createTreeWalker(copy, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      for (let x = a.nextNode(), y = b.nextNode(); x && y; x = a.nextNode(), y = b.nextNode()) {
        if (x.nodeType === 3) { const h = text.get(x); if (h && h.ar === data.get.call(x)) data.set.call(y, h.en); }
        else { y.removeAttribute('data-ar'); const h = attrs.get(x); if (h) for (const k of Object.keys(h)) if (attrGet.call(x, k) === h[k].ar) y.setAttribute(k, h[k].en); } }
      return htmlGet.call(copy); } });
    Element.prototype.getAttribute = function (k) { const v = attrGet.call(this, k); if (!on || v == null) return v; const h = attrs.get(this); return h && h[k] && h[k].ar === v ? h[k].en : v; };
  }

  /* ---- the choice ---- */
  let key = null;
  const saved = () => { try { const v = localStorage.getItem(KEY); if (v === 'ar' || v === 'en') return v; } catch (_) { /* no storage: the browser's language */ } return /^ar\b/i.test(navigator.language || '') ? 'ar' : 'en'; };
  const lang = () => (on ? 'ar' : 'en');
  function label() { if (!key) return; key.textContent = on ? 'EN' : 'ع'; key.lang = on ? 'en' : 'ar'; const t = on ? 'Switch to English' : 'التبديل إلى العربية'; key.setAttribute('aria-label', t); key.setAttribute('data-tip', t); }
  // the word list is in three files; each adds to the one before
  const file = src => new Promise((done, bad) => { const s = document.createElement('script'); s.src = src; s.onload = done; s.onerror = () => { s.remove(); bad(new Error(src)); }; document.head.append(s); });
  // a page that ships its own list (the phone app, relay/app/ar.js) sets it before this file runs
  if (typeof window !== 'undefined' && window.STARNET_WORDS) _use(window.STARNET_WORDS.list, window.STARNET_WORDS.rules);
  const load = () => words ? Promise.resolve(true) : file('app/i18n-ar.js').then(() => file('app/i18n-ar2.js')).then(() => file('app/i18n-ar3.js')).then(() => { _use(window.STARNET_AR, window.STARNET_AR_RULES); return !!words; }).catch(() => false);
  async function apply(next) {
    if (next === 'ar') {
      if (on || !(await load()) || wanted !== 'ar') return;
      patch(); on = true; paint(document.body); watch = watch || new MutationObserver(seen);
      watch.observe(document.body, { childList: true, characterData: true, attributes: true, attributeFilter: ATTRS, subtree: true });
    } else if (on) { watch.takeRecords(); watch.disconnect(); restore(); on = false; }
    if (typeof Rtl !== 'undefined') Rtl.set(on);
    document.documentElement.lang = lang(); document.body.classList.toggle('i18n-ar', on); label();
  }
  function _use(list, more) { words = list || null; rules = (more || []).map(([re, out]) => [new RegExp('^' + re + '$'), out]); }
  let wanted = 'en';
  function set(next) {
    next = next === 'ar' ? 'ar' : 'en'; wanted = next; try { localStorage.setItem(KEY, next); } catch (_) { /* this visit only */ }
    window.dispatchEvent(new CustomEvent('starnet-lang', { detail: next })); return apply(next);
  }
  function init() {
    const bar = document.getElementById('tb-actions');
    if (bar) { key = document.createElement('button'); key.type = 'button'; key.id = 'tb-lang'; key.setAttribute('data-no-i18n', ''); key.onclick = () => set(on ? 'en' : 'ar'); bar.prepend(key); label(); }
    wanted = saved(); if (wanted === 'ar') apply('ar');
  }
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true }); else init(); }
  return { set, lang, saved, tr, ready: () => on, _use };
})();
if (typeof module !== 'undefined') module.exports = I18n;
