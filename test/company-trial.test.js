'use strict';
/* THE FIRST PAID TRIAL (scripts/company-trial.mjs): it will not start until the station itself would stop at the approved amount, and it
   calls the trial passed only on a task that was accepted during it. */
const A = require('./_assert.js');
(async () => {
  const T = await import('../scripts/company-trial.mjs');
  const st = (caps, usd, books) => ({ caps, global: { usd: usd || 0 }, accounting: books || { complete: true, durable: true } });
  A.eq(T.blockers(st({ global: 5, perRun: 1 }), 5), [], 'limits at the approved amount');
  A.eq(T.blockers(st({ global: 12, perRun: 1 }, 7), 5), [], 'what an older run already spent is not counted again');
  A.eq(T.blockers(st({ global: 5, perRun: 1 }), 0).length, 1, 'no approved amount');
  A.eq(T.blockers(st({ global: 0, perRun: 0 }), 5).length, 2, 'a station with no limits');
  A.eq(T.blockers(st({ global: 25, perRun: 1 }), 5).length, 1, 'a total above what was approved');
  A.eq(T.blockers(st({ global: 5, perRun: 9 }), 5).length, 1, 'a run limit above what was approved');
  A.eq(T.blockers(st({ global: 5, perRun: 1 }, 5), 5).length, 1, 'a total already used up');
  A.eq(T.blockers(st({ global: 5, perRun: 1 }, 0, { complete: false, durable: true }), 5).length, 1, 'a spending record that cannot be read');
  const t = (id, status) => ({ id, status, title: 'x' });
  A.eq(T.verdict({ tasks: [t('T1', 'done')] }, { tasks: [t('T1', 'done'), t('T2', 'review')] }).passed, false, 'an older accepted task does not count, nor one still waiting');
  A.eq(T.verdict({ tasks: [] }, { tasks: [t('T2', 'done')] }).passed, true, 'a task accepted during the trial');
  A.report('company-trial');
})();
