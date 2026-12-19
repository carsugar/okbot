import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseLegs, toSeconds, fmt } from '../scripts/recap/parse.js';
import { checkpoints, finishers, moments } from '../scripts/recap/timeline.js';
import { parseCsv, recapText } from '../scripts/recap/recap.js';

const grid = (name) => JSON.parse(readFileSync(new URL(`./fixtures/recap/${name}.json`, import.meta.url), 'utf8')).values;
const [s3] = parseLegs(grid('s3-leg1'));
const [s4] = parseLegs(grid('s4-leg1'));
const [s3b] = parseLegs(grid('s3-leg2'));
const [s3c] = parseLegs(grid('s3-leg6'));

test('durations are read to seconds, with negatives for pauses', () => {
  assert.equal(toSeconds('1:02:03'), 3723);
  assert.equal(toSeconds('-25:54:20'), -93260);
  assert.equal(toSeconds(''), null);
  assert.equal(toSeconds('Complete'), null);
  assert.equal(fmt(3723), '1:02:03');
});

test('every finished team adds up to the final time the sheet shows, in both seasons', () => {
  for (const leg of [s3, s3b, s3c, s4]) for (const t of leg.teams.filter((t) => t.finished)) assert.ok(t.ok, `${t.name}: ${fmt(t.sum)} vs ${t.final && fmt(t.final)}`);
});

test('a leg that starts with a bare command starts its clock there, and a different layout still adds up', () => {
  assert.deepEqual(s3b.teams.map((t) => fmt(t.sum)), ['5:36:34', '7:45:12']);
  assert.deepEqual(checkpoints(s3b).map((c) => c.label), ['Detour: Savor', 'Route Info: Golf Club', 'Roadblock: Fact Checking']);
});

test('a mega-leg adds up: running subtotals are not added and a placements table beside it is ignored', () => {
  assert.equal(s3c.teams.length, 8);
  assert.deepEqual(finishers(s3c).map((t) => t.name), ['Eigenteam', 'Mommas Boy', 'Champagne Besties', 'Granny Gizpole', 'Airhead Clan', "Durin's Folk", 'Gaylord Grenedeers', 'West Coast Best Coast']);
  assert.equal(fmt(finishers(s3c)[0].sum), '11:04:29');
});

test('a penalty every team takes is not a moment, but one that cost a place is', () => {
  const lines = moments(s3c).map((m) => m.text);
  assert.equal(lines.some((l) => /Wheel of Fortune\)\.$/.test(l) && /penalty/.test(l)), false);
  assert.ok(lines.includes('Airhead Clan took a 0:42:00 penalty at the Roadblock (Wheel of Fortune), which cost them 2 places (2nd to 4th).'));
});

test('the recap says who used a U-Turn on whom, and not the teams that chose not to', () => {
  const lines = moments(s3c).map((m) => m.text).filter((l) => /U-Turned/.test(l));
  assert.deepEqual(lines, ['Eigenteam U-Turned Airhead Clan.', "Champagne Besties U-Turned WCBC & Durin.", "Durin's Folk U-Turned Granny Gizpole."]);
});

test('the time to the airport is left out and the Bottom 6 delay counts', () => {
  const byName = Object.fromEntries(s3.teams.map((t) => [t.name, t]));
  assert.equal(byName['Eigenteam'].sum, toSeconds('10:29:33'));
  assert.equal(byName['Airhead Clan'].delay, 3600);
  assert.equal(byName['Eigenteam'].delay, 0);
});

test('a pause cancels the time away without showing up as anything else', () => {
  const tv = s3.teams.find((t) => t.name === 'Team TV');
  assert.equal(tv.sum, toSeconds('14:40:15'));
  assert.equal(JSON.stringify(moments(s3)).includes('ause'), false);
});

test('a team with nothing after the flight is not finished and is left out of the results', () => {
  assert.equal(s4.teams.find((t) => t.name === 'Girl In').finished, false);
  assert.deepEqual(finishers(s4).map((t) => t.name), ['Flush Factory', 'FIWB']);
});

test('only the Detour option a team did lists that team', () => {
  const cps = checkpoints(s3);
  const names = (label) => cps.find((c) => c.label === label).entries.map((e) => e.team).sort();
  assert.deepEqual(names('Detour: Mismatch'), ['Festie Besties', 'Granny Gizpole', 'Team TV']);
  assert.deepEqual(names('Detour: Missing'), ['Airhead Clan', 'Eigenteam']);
});

test('arrival is after the travel to a Detour, the finish is after its penalty', () => {
  const ff = checkpoints(s4).find((c) => c.label === 'Detour: Tesellation').entries.find((e) => e.team === 'Flush Factory');
  assert.equal(ff.arrive, toSeconds('18:20:04'));
  assert.equal(ff.end, toSeconds('18:53:47'));
  assert.equal(ff.penalty, 600);
});

test('the recap says who had already finished when another team arrived, and who arrived later but left sooner', () => {
  const lines = moments(s4).map((m) => m.text);
  assert.ok(lines.includes('FIWB reached Detour: Tesellation at 19:44:46, after Flush Factory had already finished it.'));
  assert.ok(lines.includes('Flush Factory arrived at Roadblock: KPOP Videos after FIWB but finished 1:32:12 sooner.'));
  assert.ok(lines.includes('Flush Factory took the lead at the Roadblock (KPOP Videos) from FIWB.'));
});

test('the recap text lists the finishing order and flags a sheet that does not add up', () => {
  const text = recapText(s3);
  assert.match(text, /\| 1 \| Eigenteam \| 10:29:33 \|/);
  assert.doesNotMatch(text, /Check the sheet/);
  const broken = structuredClone(s3);
  broken.teams[0].ok = false;
  assert.match(recapText(broken), /Check the sheet/);
});

test('a CSV with quoted cells is read into rows', () => {
  assert.deepEqual(parseCsv('a,"b,c",d\n"x ""y""",,z\r\n'), [['a', 'b,c', 'd'], ['x "y"', '', 'z']]);
});
