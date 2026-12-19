#!/usr/bin/env node
// Prints the story of a leg from the grading sheet's "Leg Results/Times" tab.
//
//   node scripts/recap/recap.js <tab.csv | tab.json> [--leg N]
//
// Export the tab with File > Download > CSV, or save the rows the Sheets API returns as JSON.
// Without --leg it uses the latest leg that has a finisher.
import { readFileSync } from 'node:fs';
import { parseLegs, fmt } from './parse.js';
import { checkpoints, finishers, moments } from './timeline.js';

// A CSV file as rows of cells, quotes and all.
export function parseCsv(text) {
  const rows = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') cell += text[i++];
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      rows.at(-1).push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      rows.at(-1).push(cell);
      cell = '';
      rows.push([]);
    } else cell += ch;
  }
  // A file that ends with a newline has no row after it.
  if (cell !== '' || rows.at(-1).length) rows.at(-1).push(cell);
  else rows.pop();
  return rows;
}

export function readGrid(path) {
  const text = readFileSync(path, 'utf8');
  if (!path.endsWith('.json')) return parseCsv(text);
  const json = JSON.parse(text);
  return json.values ?? json;
}

export function recapText(leg) {
  const done = finishers(leg);
  const lines = [`# Leg ${leg.number}: ${leg.place}`, ''];
  const waiting = leg.teams.length - done.length;
  lines.push(`${done.length} teams finished${waiting ? `, ${waiting} not yet` : ''}.`, '');

  const bad = leg.teams.filter((t) => t.finished && !t.ok);
  if (bad.length) lines.push(`**Check the sheet:** ${bad.map((t) => `${t.name} adds up to ${fmt(t.sum)} but the sheet says ${t.final === null ? 'nothing' : fmt(t.final)}`).join('; ')}.`, '');

  lines.push('## Finishing order', '', '| # | Team | Time | Gap |', '|---|------|------|-----|');
  done.forEach((t, i) => lines.push(`| ${i + 1} | ${t.name} | ${fmt(t.sum)} | ${i ? `+${fmt(t.sum - done[0].sum)}` : ''} |`));

  lines.push('', '## Moments', '');
  for (const m of moments(leg)) lines.push(`- ${m.text}`);

  lines.push('', '## By checkpoint', '', 'Times are on the leg clock. Penalties are included.');
  for (const cp of checkpoints(leg)) {
    lines.push('', `### ${cp.label}`, '', '| Team | Arrived | Finished | Penalty |', '|------|---------|----------|---------|');
    for (const e of [...cp.entries].sort((a, b) => a.end - b.end)) lines.push(`| ${e.team} | ${fmt(e.arrive)} | ${fmt(e.end)} | ${e.penalty ? fmt(e.penalty) : ''} |`);
  }
  return lines.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [file, ...rest] = process.argv.slice(2);
  if (!file) {
    console.error('Usage: node scripts/recap/recap.js <tab.csv | tab.json> [--leg N]');
    process.exit(1);
  }
  const legs = parseLegs(readGrid(file)).filter((l) => finishers(l).length);
  const at = rest.indexOf('--leg');
  const leg = at >= 0 ? legs.find((l) => l.number === Number(rest[at + 1])) : legs.at(-1);
  if (!leg) {
    console.error(at >= 0 ? `No finished Leg ${rest[at + 1]} in ${file}.` : `No finished legs in ${file}.`);
    process.exit(1);
  }
  console.log(recapText(leg));
}
