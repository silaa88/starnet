'use strict';
/* THE PAGE RIGHT TO LEFT (frontend/app/rtl.js): what one style rule becomes when the interface is Arabic. Pure, over a stand-in for a
   declaration block; the browser half (every rule put back in English) is driven by hand and written up with the change. */
const fs = require('fs'), path = require('path'), A = require('./_assert.js');
const R = require('../frontend/app/rtl.js');
const front = path.join(__dirname, '..', 'frontend'), read = f => fs.readFileSync(path.join(front, f), 'utf8');
const decl = (o, imp) => ({ getPropertyValue: k => o[k] || '', getPropertyPriority: k => (imp || []).includes(k) ? 'important' : '' });
const get = (o, imp) => Object.fromEntries(R.mirror(decl(o, imp)).map(([k, v, p]) => [k, v + (p ? ' !' + p : '')]));

A.eq(get({ 'margin-left': '4px', 'margin-right': '9px' }), { 'margin-left': '9px', 'margin-right': '4px' }, 'unequal sides change places');
A.eq(get({ 'padding-left': '8px', 'padding-right': '8px' }), {}, 'equal sides are left alone');
A.eq(get({ left: '12px' }), { left: '', right: '12px' }, 'a thing pinned to the left is pinned to the right');
A.eq(get({ left: '12px' }, ['left']), { left: '', right: '12px !important' }, 'a rule keeps its weight');
A.eq(get({ left: '50%', transform: 'translateX(-50%)' }), {}, 'a centred thing stays centred');
A.eq(get({ 'text-align': 'left', float: 'right' }), { 'text-align': 'right', float: 'left' }, 'alignment and float');
A.eq(get({ 'text-align': 'center' }), {}, 'centred text stays');
A.eq(get({ 'border-left': '2px solid var(--a)' }), { 'border-left': '', 'border-right': '2px solid var(--a)' }, 'a coloured edge that holds a variable');
A.eq(R.mirrorBox('padding', '1px var(--r) 3px calc(2px + var(--l))'), '1px calc(2px + var(--l)) 3px var(--r)', 'a four-sided shorthand');
A.eq(R.mirrorBox('padding', '1px 2px'), '1px 2px', 'a two-sided shorthand has nothing to swap');
A.eq(R.mirrorBox('border-radius', '1px 2px 3px 4px'), '2px 1px 4px 3px', 'corners');
A.eq([R.mirrorMove('translateX(-100%)'), R.mirrorMove('translate(12px, 4px)'), R.mirrorMove('translate(-50%, -50%)')], ['translateX(100%)', 'translate(-12px, 4px)', 'translate(-50%, -50%)'], 'slides');
A.eq(R.mirrorArrow('calc(100% - 18px) 50%, calc(100% - 13px) 50%'), '13px 50%, 18px 50%', 'the arrow of a list, written from the far edge');
A.eq(R.mirrorArrow('right 13px top 55%, right 8px top 55%'), 'left 8px top 55%, left 13px top 55%', 'and written from the right');
A.eq(R.mirrorArrow('center center'), 'center center', 'any other background stays');

const src = read('app/rtl.js'), html = read('index.html');
A.ok(!/\(\?<[=!]/.test(src) && !/\.with\(/.test(src), 'nothing the oldest supported Safari cannot read');
A.ok(html.indexOf('src="app/rtl.js') > 0 && html.indexOf('src="app/rtl.js') < html.indexOf('src="app/i18n.js'), 'it loads before the code that turns it on');
A.ok(/Rtl\.set\(/.test(read('app/i18n.js')), 'the language button turns it on and off');
A.report('rtl');
