#!/usr/bin/env node
/* Builds company/import-50.json, a file for SYSTEM > SETTINGS > IMPORT STATION, from company/departments.json.
     node company/build.mjs                       check the 50 definitions and write the import file
     node company/build.mjs my-station.json       also check them against an EXPORT STATION file: every existing agent
                                                  is kept, no name or id collides, and the total is reported against 170
   The import file carries a roster section only: no keys, permissions, budgets or connectors. */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const AgentId = createRequire(import.meta.url)('../frontend/app/agentid.js');
const EXISTING = 120, ADDED = 50, TOTAL = 170;
const here = f => new URL(f, import.meta.url);
const fail = m => { console.error('FAIL ' + m); process.exitCode = 1; };

const { departments } = JSON.parse(readFileSync(here('./departments.json'), 'utf8'));
const roster = [];
for (const d of departments) {
  if (d.agents.length !== 10) fail(d.id + ' has ' + d.agents.length + ' agents, expected 10');
  if (!d.agents.some(a => a.name === d.manager)) fail(d.id + ' manager ' + d.manager + ' is not in the department');
  for (const a of d.agents) {
    const role = d.en + (a.name === d.manager ? ' (manager)' : '') + ': ' + a.en;
    // the station keeps the first 120 characters of a role, so a longer one would be cut without a word
    if (role.length > 120) fail(a.name + ' role is ' + role.length + ' characters, the limit is 120');
    if (!a.ar) fail(a.name + ' has no Arabic description');
    if (AgentId.nameIssue(a.name)) fail(a.name + ' is not a valid agent name');
    roster.push({ agentId: AgentId.slug(d.id + '-' + a.name), name: a.name, role });
  }
}
if (roster.length !== ADDED) fail('expected ' + ADDED + ' agents, found ' + roster.length);
if (new Set(roster.map(a => a.name)).size !== roster.length) fail('duplicate names');

if (process.argv[2]) {
  const env = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const crew = env.sections && env.sections.roster;
  if (!Array.isArray(crew)) fail('that file is not an EXPORT STATION file with a roster');
  else {
    const names = new Map(crew.map(a => [AgentId.normalizeName(a.name || a.agentId), a])), ids = new Set(crew.map(a => a.agentId));
    const clash = roster.filter(a => names.has(a.name) || ids.has(a.agentId)).map(a => a.name);
    if (clash.length) fail('already on the station: ' + clash.join(', '));
    if (crew.length !== EXISTING) fail('the station has ' + crew.length + ' agents, expected ' + EXISTING);
    console.log('after import: ' + (crew.length + roster.length - clash.length) + ' agents (target ' + TOTAL + ')');
  }
}
if (!process.exitCode) {
  writeFileSync(here('./import-50.json'), JSON.stringify({ starnetExport: 1, sections: { roster } }, null, 2) + '\n');
  console.log('OK ' + roster.length + ' agents in ' + departments.length + ' departments -> company/import-50.json');
}
