/* sidecar/tools/builtin/company-work.js — company_work: how an agent of the company reads its projects and tasks, hands in a result,
   reviews its team's, asks the Commander, and shares a note. Every rule lives in sidecar/company-work.js; this is the thin wire form.

   makeCompanyWorkTool({ work, run, taint, guest }) -> { tool, register(reg) }
     run   : { agentId, runId }  the host's facts about this run, never the model's
     taint : () -> '' | why      what outside content this run has read; it is stamped on whatever the run writes
     guest : true when the run was not started by the Commander at the station: it may read and ask, nothing else */
'use strict';
const ACTIONS = ['list', 'get', 'project', 'task', 'edit_task', 'close_project', 'decision', 'start', 'submit', 'review', 'ask', 'note', 'meeting'];
const GUEST = new Set(['list', 'get', 'ask']);

function makeCompanyWorkTool(deps) {
  const { work, run } = deps, me = (run || {}).agentId, taint = deps.taint || (() => '');
  const lineOf = t => t.id + ' [' + t.status + (t.late ? ', LATE' : '') + '] ' + t.title + ' — ' + (t.assignee || 'nobody yet') + (t.due ? ', due ' + t.due : '') + (t.waitsFor && t.waitsFor.length ? ', waits for ' + t.waitsFor.join(' ') : '');
  // what this run reads may have been written by a run that had read outside content: the reader inherits that
  const read = (content, rows, summary) => { const m = rows.find(x => x && x.taintedBy); return Object.assign({ content, summary }, m ? { taintedBy: 'company work saved by a run that read ' + m.taintedBy } : {}); };
  const parts = x => [x].concat(x.outputs || [], x.decisions || []);

  function list(a) {
    const v = work.view(), all = a.id ? v.projects.filter(p => p.id === String(a.id).toUpperCase()) : v.projects.filter(p => p.status === 'active' || p.status === 'paused');
    if (!all.length) return { content: 'No open project' + (a.id ? ' ' + a.id : '') + '. Open one with action:project (name, goal), then add tasks with action:task (projectId, title, criteria, assignee).', summary: 'no projects' };
    const shown = [], out = [];
    for (const p of all.slice(0, 20)) {
      const mine = v.tasks.filter(t => t.projectId === p.id && t.status !== 'cancelled');
      out.push(p.id + ' ' + p.name + ' [' + p.status + '] ' + p.done + '/' + p.tasks + ' accepted' + (p.due ? ', due ' + p.due : '') + (p.budgetUsd ? ', model budget $' + p.spentUsd.toFixed(2) + ' of $' + p.budgetUsd : ''), 'Goal: ' + p.goal, ...mine.slice(0, 60).map(t => '  ' + lineOf(t)));
      if (mine.length > 60) out.push('  … ' + (mine.length - 60) + ' more');
      shown.push(p, ...mine);
    }
    const asks = v.approvals.filter(x => x.by === me).slice(0, 8);
    if (asks.length) out.push('Your requests to the Commander:', ...asks.map(x => '  ' + x.id + ' [' + x.status + '] ' + x.title + (x.note ? ' — ' + x.note : '')));
    return read(out.join('\n').slice(0, 12000), shown, all.length + ' project(s)');
  }
  function get(a) {
    const t0 = work.taskOf(a.id); if (!t0) return { content: 'No such task.', isError: true, summary: 'not found' };
    const t = work.viewTask(t0), o = t.outputs[t.outputs.length - 1];
    return read([lineOf(t), 'Accepted when: ' + t.criteria, t.detail && 'Detail: ' + t.detail,
      o && 'Output version ' + o.version + ' by ' + o.by + ': ' + (o.kind === 'file' ? 'file ' + o.path + ' in ' + (o.root || o.by + '\'s workspace') + ' (' + o.bytes + ' bytes, sha256 ' + o.sha256.slice(0, 12) + '…)' + (o.summary ? ' — ' + o.summary : '') : o.text),
      ...t.reviews.slice(-5).map(r => 'Review of version ' + r.version + ' by ' + r.by + ': ' + r.verdict + ' — ' + r.reason)].filter(Boolean).join('\n'), parts(t), t.id);
  }
  const said = (r, what) => r.ok ? { content: what(r), summary: 'saved' } : { content: 'Not done: ' + r.error + '.', isError: true, summary: 'refused' };

  const tool = {
    name: 'company.work', capability: 'companywork', scope: 'write', requiresConsent: false, impact: 'none', timeoutMs: 15000,
    description: 'The company\'s projects, tasks, reviews, approvals and shared memory. list: open projects and tasks. get {id}: one task with its output and reviews. '
      + 'project {name, goal, due}. task {projectId, title, criteria, assignee, due, dependsOn, priority}. edit_task {id, …, status:"todo"|"cancelled"}. close_project {id}. '
      + 'decision {projectId, text}. start {id}: work on it yourself in this run. submit {id, path or text}: hand in the result. review {id, verdict:"accept"|"reject", reason}: '
      + 'open the output first, then judge it against the criteria; never your own. ask {kind, title, detail, amount, currency, tool, taskId}: ask the Commander before spending, publishing, '
      + 'sending business messages, contracts, ads, refunds, permissions, deleting data or binding decisions; the answer comes later, so finish what you can. '
      + 'note {scope: department id, project id or "company", text}: share a lasting fact. meeting {projectId, participants, summary}. Dates are YYYY-MM-DD.',
    schema: { type: 'object', required: ['action'], properties: {
      action: { type: 'string', enum: ACTIONS }, id: { type: 'string' }, projectId: { type: 'string' }, taskId: { type: 'string' }, name: { type: 'string' }, goal: { type: 'string' }, title: { type: 'string' }, criteria: { type: 'string' },
      detail: { type: 'string' }, assignee: { type: 'string' }, due: { type: 'string' }, dependsOn: { type: 'array', items: { type: 'string' } }, priority: { type: 'string', enum: ['urgent', 'high', 'normal', 'low'] },
      status: { type: 'string', enum: ['todo', 'cancelled'] }, path: { type: 'string' }, text: { type: 'string' }, verdict: { type: 'string', enum: ['accept', 'reject'] }, reason: { type: 'string' },
      kind: { type: 'string' }, amount: { type: 'string' }, currency: { type: 'string' }, tool: { type: 'string' }, scope: { type: 'string' }, participants: { type: 'array', items: { type: 'string' } }, summary: { type: 'string' }
    } },
    run: async args => {
      const a = Object.assign({}, args); delete a.taintedBy; delete a.budgetUsd;
      if (!ACTIONS.includes(a.action)) return { content: 'action is one of: ' + ACTIONS.join(', '), isError: true, summary: 'refused' };
      if (deps.guest && !GUEST.has(a.action)) return { content: 'This run was not started at the station, so it may only read the company\'s work and ask the Commander.', isError: true, summary: 'refused' };
      const why = String(taint() || ''); if (why) a.taintedBy = why;
      switch (a.action) {
        case 'list': return list(a);
        case 'get': return get(a);
        case 'project': return said(work.createProject(me, a), r => 'Opened ' + r.project.id + ' ' + r.project.name + '. Add its tasks next.');
        case 'close_project': return said(work.updateProject(me, { id: a.id, status: 'done' }), r => r.project.id + ' is done: every task was accepted.');
        case 'decision': return said(work.addDecision(me, a), r => 'Recorded in ' + r.project.id + '.');
        case 'task': return said(work.createTask(me, a), r => 'Added ' + r.task.id + '. To have it done: team_dispatch with taskId:"' + r.task.id + '" on that worker.');
        case 'edit_task': return said(work.updateTask(me, a), r => r.task.id + ' is now ' + r.task.status + ', ' + (r.task.assignee || 'nobody') + '.');
        case 'start': { const no = work.whyNot(a.id, me); return said(no ? { ok: false, error: no } : work.begin(a.id, run), () => 'You are on ' + String(a.id).toUpperCase() + '. Hand in the result with action:submit.'); }
        case 'submit': return said(work.submit(me, a, run), r => r.task.id + ' version ' + r.task.outputs[r.task.outputs.length - 1].version + ' is handed in and waits for review. It is not accepted yet.');
        case 'review': return said(work.review(me, a), r => r.task.id + (a.verdict === 'accept' ? ' is accepted and done.' : ' went back with your reason. Dispatch it again with taskId.'));
        case 'ask': return said(work.ask(me, a, run), r => r.approval.id + (r.already ? ' already waits' : ' now waits') + ' for the Commander. It is NOT approved: do not act on it in this run.');
        case 'note': return said(work.addNote(me, a, run), r => r.note.id + (r.note.status === 'live' ? ' is shared.' : ' waits for the Commander before others see it.'));
        default: return said(work.meet(me, a), r => 'Recorded meeting ' + r.meeting.id + '.');
      }
    }
  };
  return { companyWorkTool: tool, register(reg) { reg.register(tool); return reg; } };
}
module.exports = { makeCompanyWorkTool };
