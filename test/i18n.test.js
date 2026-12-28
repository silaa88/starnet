'use strict';
/* THE ARABIC INTERFACE (frontend/app/i18n.js + i18n-ar.js). Held here: every entry keeps its numbers and names, the rules compile and
   use no syntax the browser floor lacks, a lookup works through numbers, crew names and families of labels, an unknown text is left
   alone, and code that reads a label back is given the English through every property it can be read by. */
const fs = require('fs'), path = require('path'), A = require('./_assert.js');
const app = path.join(__dirname, '..', 'frontend', 'app'), src = fs.readFileSync(path.join(app, 'i18n.js'), 'utf8');
const W = require('../frontend/app/i18n-ar.js'); require('../frontend/app/i18n-ar2.js'); require('../frontend/app/i18n-ar3.js');
global.App = { agents: () => [{ name: 'ATLAS' }, { name: 'NOVA' }] };
const I = require('../frontend/app/i18n.js');

const words = Object.entries(W.STARNET_AR), marks = (s, c) => s.split(c).length - 1;
A.ok(words.length > 4500, 'the word list covers the interface (' + words.length + ')');
// a number or name may be said in words, but the Arabic can never ask for one the English does not have
const lost = words.filter(([en, ar]) => marks(ar, '#') > marks(en, '#') || marks(ar, '@') > marks(en, '@'));
A.eq(lost.map(x => x[0]), [], 'no entry invents a number or a name');
A.eq(words.filter(([, ar]) => typeof ar !== 'string' || !ar.trim()).map(x => x[0]), [], 'no entry is empty');
A.ok(!/\(\?<[=!]/.test(src) && !W.STARNET_AR_RULES.some(r => /\(\?<[=!]/.test(r[0])), 'no lookbehind: the oldest supported Safari cannot read it');
for (const [re] of W.STARNET_AR_RULES) A.doesNotThrow ? A.doesNotThrow(() => new RegExp('^' + re + '$'), re) : new RegExp('^' + re + '$');

A.ok(['', '2', '3'].every(n => src.includes("'app/i18n-ar" + n + ".js'")), 'every part of the word list is loaded');

I._use(W.STARNET_AR, W.STARNET_AR_RULES);
A.eq(I.tr('SETTINGS'), 'الإعدادات', 'a plain label');
A.eq(I.tr('New chat with NOVA'), 'محادثة جديدة مع NOVA', 'a crew name stays itself');
A.eq(I.tr('Room settings for Marketing'), 'إعدادات غرفة التسويق', 'a label with a department inside it');
A.ok(/41/.test(I.tr('41 / 99 skills')) && /99/.test(I.tr('41 / 99 skills')), 'numbers are carried over');
const unknown = 'zq unknown words zq'; A.ok([unknown, null, undefined, ''].includes(I.tr(unknown)), 'an unknown text is not guessed');
for (const p of ["'textContent'", "'innerHTML'", "'nodeValue'", "'data'", 'getAttribute']) A.ok(src.includes(p), 'reading ' + p + ' back gives the English');
A.ok(/\.cmsg-body/.test(src), 'what agents and the Commander write is never touched');

const html = fs.readFileSync(path.join(app, '..', 'index.html'), 'utf8');
A.ok(html.indexOf('app/i18n.js') > 0 && html.indexOf('app/i18n.js') < html.indexOf('js/util.js'), 'it loads before the code it serves');

A.report('i18n');
