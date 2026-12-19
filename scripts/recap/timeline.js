// Turns a parsed leg into the story of the leg: who was where when, and the moments worth a line in a recap.
// Pure. Every time is on the leg's clock, and pauses never show up here.
import { fmt } from './parse.js';

const ordinal = (n) => {
  const suffix = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (suffix[(v - 20) % 10] || suffix[v] || suffix[0]);
};
const MIN_PENALTY = 5 * 60;
const BIG_PENALTY = 15 * 60;
const BIG_MOVE = 3;

export const finishers = (leg) => leg.teams.filter((t) => t.finished).sort((a, b) => a.sum - b.sum);

// The places on the leg where teams stop to do something, in the order they come: Route Info, each Detour
// option, the Roadblock. Only teams that did a Detour option are listed under it.
export function checkpoints(leg) {
  const labels = new Map();
  for (const team of finishers(leg)) {
    team.segments.forEach((s, i) => {
      if (s.kind === 'travel') return;
      if (!labels.has(s.label)) labels.set(s.label, { label: s.label, kind: s.kind, at: i, entries: [] });
      if (s.duration > 0) labels.get(s.label).entries.push({ team: team.name, arrive: s.arrive, end: s.end, penalty: s.penalty, worked: s.end - s.arrive - s.penalty });
    });
  }
  return [...labels.values()].sort((a, b) => a.at - b.at).filter((cp) => cp.entries.length);
}

// Rank of each team after each stage (a Detour counts as one stage whichever option was picked).
function stages(leg) {
  const done = finishers(leg);
  const out = [];
  done[0]?.segments.forEach((s, i) => {
    if (s.kind === 'travel') return;
    const name = s.kind === 'detour' ? 'Detour' : s.label.replace(/^[^:]*:\s*/, '');
    if (s.kind === 'detour' && out.at(-1)?.kind === 'detour') {
      out.at(-1).last = i;
      return;
    }
    out.push({ kind: s.kind, label: s.kind === 'detour' ? 'the Detour' : s.kind === 'roadblock' ? `the Roadblock (${name})` : `Route Info (${name})`, first: i, last: i });
  });
  for (const st of out) {
    const ends = done.map((t) => ({ name: t.name, end: t.segments[st.last].end, penalty: t.segments.slice(st.first, st.last + 1).reduce((n, s) => n + s.penalty, 0) }));
    st.order = [...ends].sort((a, b) => a.end - b.end);
    st.before = [...ends].sort((a, b) => a.end - a.penalty - (b.end - b.penalty));
  }
  return out;
}

const rankIn = (order, name) => order.findIndex((e) => e.name === name) + 1;

export function moments(leg) {
  const done = finishers(leg);
  const out = [];
  if (done.length < 2) return out;

  for (const cp of checkpoints(leg)) {
    const e = cp.entries;
    // A team that reached the challenge after another had already finished it.
    const late = e
      .map((y) => ({ y, gone: e.filter((x) => x !== y && x.end < y.arrive).sort((a, b) => a.end - b.end) }))
      .sort((a, b) => b.gone.length - a.gone.length || b.y.arrive - a.y.arrive)[0];
    if (late.gone.length) {
      const names = late.gone.map((x) => x.team);
      out.push({ at: cp.label, text: `${late.y.team} reached ${cp.label} at ${fmt(late.y.arrive)}, after ${names.length === 1 ? names[0] : `${names.length} teams, starting with ${names[0]},`} had already finished it.` });
    }
    // Arrived later, left sooner.
    const passes = e.flatMap((x) => e.filter((y) => y.arrive < x.arrive && x.end < y.end).map((y) => ({ x, y }))).sort((a, b) => b.y.end - b.x.end - (a.y.end - a.x.end));
    if (passes[0]) out.push({ at: cp.label, text: `${passes[0].x.team} arrived at ${cp.label} after ${passes[0].y.team} but finished ${fmt(passes[0].y.end - passes[0].x.end)} sooner.` });
    if (e.length > 1) {
      const quick = [...e].sort((a, b) => a.worked - b.worked);
      out.push({ at: cp.label, text: `${cp.label}: fastest was ${quick[0].team} (${fmt(quick[0].worked)}), slowest ${quick.at(-1).team} (${fmt(quick.at(-1).worked)}).` });
    }
  }

  const detours = checkpoints(leg).filter((cp) => cp.kind === 'detour');
  if (detours.length > 1) {
    const split = detours.map((cp) => `${cp.entries.length} chose ${cp.label.replace(/^Detour:\s*/, '')}`).join(', ');
    out.push({ at: 'Detour', text: `The Detour split the teams: ${split}.` });
  }

  const all = stages(leg);
  for (let i = 0; i < all.length; i++) {
    const st = all[i];
    const prev = all[i - 1];
    if (prev && st.order[0].name !== prev.order[0].name) out.push({ at: st.label, text: `${st.order[0].name} took the lead at ${st.label} from ${prev.order[0].name}.` });
    for (const t of done) {
      if (!prev) continue;
      const from = rankIn(prev.order, t.name);
      const to = rankIn(st.order, t.name);
      if (from - to >= BIG_MOVE) out.push({ at: st.label, text: `${t.name} climbed from ${ordinal(from)} to ${ordinal(to)} at ${st.label}.` });
      if (to - from >= BIG_MOVE) out.push({ at: st.label, text: `${t.name} dropped from ${ordinal(from)} to ${ordinal(to)} at ${st.label}.` });
    }
    // Most teams take a similar penalty at a Roadblock, so only an outlier is a story.
    const typical = [...st.order].map((e) => e.penalty).sort((a, b) => a - b)[Math.floor(st.order.length / 2)];
    for (const e of st.order) {
      const pen = e.penalty;
      if (pen < MIN_PENALTY) continue;
      const without = rankIn(st.before, e.name);
      const withIt = rankIn(st.order, e.name);
      const cost = withIt - without;
      if (cost > 0 || (pen >= BIG_PENALTY && pen >= typical * 2)) out.push({ at: st.label, text: `${e.name} took a ${fmt(pen)} penalty at ${st.label}${cost > 0 ? `, which cost them ${cost === 1 ? 'a place' : `${cost} places`} (${ordinal(without)} to ${ordinal(withIt)})` : ''}.` });
    }
  }

  // Who used a U-Turn on whom. The sheet says "No U-Turn" for a team that did not.
  for (const t of done) {
    for (const s of t.segments) if (s.decision && !/^no\b/i.test(s.decision)) out.push({ at: 'U-Turn', text: `${t.name} U-Turned ${s.decision}.` });
  }

  const gap = (a, b) => b.sum - a.sum;
  out.push({ at: 'Finish', text: `${done[0].name} won the leg in ${fmt(done[0].sum)}, ${fmt(gap(done[0], done[1]))} ahead of ${done[1].name}.` });
  const close = done.slice(1).map((t, i) => ({ a: done[i], b: t })).filter(({ a, b }) => gap(a, b) <= 120 && a !== done[0]).sort((p, q) => gap(p.a, p.b) - gap(q.a, q.b))[0];
  if (close) out.push({ at: 'Finish', text: `${close.a.name} and ${close.b.name} finished ${fmt(gap(close.a, close.b))} apart.` });
  return out;
}
