// Reads the "Leg Results/Times" tab into one clock per team. Pure: takes the tab as rows of cells.
//
// Every leg is a block: a "Leg N - Place" title in column C, a row of stretch names, a row of command
// names, then one row per team. Adding a team's cells left to right gives its time on the leg's
// clock, and the total matches the FINAL TIME column. The columns differ from leg to leg, so
// they are read from the header rows instead of being fixed.

const TIME = /^-?\d+:\d{2}:\d{2}$/;

export function toSeconds(text) {
  const t = String(text ?? '').trim();
  if (!TIME.test(t)) return null;
  const [h, m, s] = t.replace('-', '').split(':').map(Number);
  return (t.startsWith('-') ? -1 : 1) * (h * 3600 + m * 60 + s);
}

export function fmt(secs) {
  const s = Math.round(Math.abs(secs));
  const pad = (n) => String(n).padStart(2, '0');
  return `${secs < 0 ? '-' : ''}${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

// What a column holds, from its command-row header. Anything else is the gap between two commands.
const COLUMN_TYPES = [
  ['penalty', /^penalt/i],
  ['pause', /^pause/i],
  ['travel', /^(travel|flight) duration/i],
  ['total', /^(total|time to)/i],
  ['delay', /bottom \d+ team/i],
  ['decision', /^decision/i],
];
const typeOf = (header) => COLUMN_TYPES.find(([, re]) => re.test(header))?.[0] ?? 'gap';

const KINDS = [
  ['routeinfo', /^route info/i],
  ['detour', /^detour/i],
  ['roadblock', /^roadblock/i],
];
const kindOf = (label) => KINDS.find(([, re]) => re.test(label))?.[0] ?? 'travel';

// The columns of one leg from column `first`, grouped into the stretches named in the label row.
// "Total" columns are running subtotals, so they are never added.
function layoutOf(cell, labelRow, cmdRow, finalCol, first) {
  const labelAt = (c) => {
    while (c > 0 && !cell(labelRow, c)) c--;
    return cell(labelRow, c);
  };
  const stretches = [];
  let open = true;
  for (let c = first; c < finalCol; c++) {
    if (cell(labelRow, c)) open = true;
    const type = typeOf(cell(cmdRow, c));
    if (type === 'total') continue;
    if (open) stretches.push({ label: labelAt(c), kind: kindOf(labelAt(c)), cols: [] });
    open = false;
    stretches.at(-1).cols.push({ c, type });
  }
  return stretches;
}

// Where the leg's clock starts is not the same in every leg: the time to the airport is left out of
// the final time, so is the wait before a leg's first command, but a mid-leg subtotal is not a start.
// The sheet's own FINAL TIME says which: use the start where the most teams add up to it.
function startsOf(cell, cmdRow, finalCol) {
  const starts = [2, 3];
  for (let c = 2; c < finalCol; c++) if (typeOf(cell(cmdRow, c)) === 'total') starts.push(c + 1);
  return starts.filter((c) => c < finalCol);
}

function teamOf(cell, r, layout, finalCol) {
  let clock = 0;
  const segments = layout.map(({ label, kind, cols }) => {
    const seg = { label, kind, start: clock, penalty: 0, delay: 0 };
    let arrive = null;
    for (const { c, type } of cols) {
      const v = toSeconds(cell(r, c)) ?? 0;
      clock += v;
      if (type === 'penalty') seg.penalty += v;
      else if (type === 'delay') seg.delay += v;
      else if (type === 'travel') arrive = clock;
      else if (type === 'decision' && cell(r, c)) seg.decision = cell(r, c);
      // Pauses only cancel the time a team was away from the race; they change the clock and nothing else.
    }
    seg.end = clock;
    seg.arrive = arrive ?? seg.start;
    seg.duration = seg.end - seg.start;
    return seg;
  });
  const final = toSeconds(cell(r, finalCol));
  return {
    name: cell(r, 1),
    segments,
    sum: clock,
    final,
    delay: segments.reduce((n, s) => n + s.delay, 0),
    // The time adds up to the sheet's own total.
    ok: final !== null && Math.abs(final - clock) <= 1,
    // Not finished until the last stretch has time in it.
    finished: final !== null && (segments.at(-1)?.duration ?? 0) > 0,
  };
}

export function parseLegs(grid) {
  const cell = (r, c) => String(grid[r]?.[c] ?? '').trim();
  const isTitle = (r) => /^Leg \d+/i.test(cell(r, 2));
  const legs = [];
  for (let r0 = 0; r0 < grid.length; r0++) {
    if (!isTitle(r0)) continue;
    let labelRow = r0 + 1;
    while (labelRow < r0 + 8 && cell(labelRow, 1) !== 'Team') labelRow++;
    if (cell(labelRow, 1) !== 'Team') continue;
    const cmdRow = labelRow + 1;
    const width = Math.max(grid[labelRow]?.length ?? 0, grid[cmdRow]?.length ?? 0);
    // The first FINAL TIME is the leg's; a placements table to its right can have another.
    let finalCol = -1;
    for (let c = 2; c < width && finalCol < 0; c++) if (/final/i.test(cell(labelRow, c))) finalCol = c;
    if (finalCol < 0) continue;
    const rows = [];
    for (let r = cmdRow + 1; r < grid.length && cell(r, 1) && !isTitle(r); r++) rows.push(r);
    const tries = startsOf(cell, cmdRow, finalCol).map((first) => rows.map((r) => teamOf(cell, r, layoutOf(cell, labelRow, cmdRow, finalCol, first), finalCol)));
    const matches = (teams) => teams.filter((t) => t.ok).length;
    const teams = tries.reduce((best, t) => (matches(t) > matches(best) ? t : best));
    const [, number, place] = /^Leg (\d+)\s*-?\s*(.*)$/i.exec(cell(r0, 2));
    legs.push({ number: Number(number), place, teams });
  }
  return legs;
}
