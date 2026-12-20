// Pieces shared by every template: card building blocks and how tags are written out.
import { legTagText, accentFor } from '../legStartCard.js';

export const CARLBOT_MENTION = '<@235148962103951360>';
// Tags used to start with test- while staging. Now they are the real names.
export const TEST_PREFIX = '';

export const text = (content) => ({ type: 10, content });
// Leg-based templates ask for the leg number in the pop-up, as its first field.
export const hasLeg = (d) => /^\d+$/.test(d.leg ?? '');
export const legField = ['leg', 'Leg number', 3, true, undefined, 'e.g. 10'];
export const legStartValue = (leg) => (leg === undefined ? '' : String(leg));
// Body text is italic. Each line on its own, since italics do not carry across line breaks.
// Bullets, numbered lines and quotes keep their marker outside the italics so Discord still
// shows them as a list or quote. Blank lines between two bullets or two numbers are dropped so
// the list stays tight, and a run of blank lines is cut to one.
const BLOCK = /^(?:[-*•]\s+|\d+[.)]\s+|>\s?)/;
const LIST = /^(?:[-*•]|\d+[.)])\s+/;
export const italic = (body) => {
  const lines = body.split('\n').map((line) => line.trim());
  return lines
    .filter((line, i) => {
      if (line) return true;
      if (!lines[i - 1]) return false;
      return !(LIST.test(lines[i - 1]) && LIST.test(lines.slice(i).find(Boolean) ?? ''));
    })
    .map((line) => {
      if (!line) return line;
      const marker = line.match(BLOCK)?.[0];
      if (!marker) return `*${line}*`;
      const rest = line.slice(marker.length);
      return `${/^[-*•]/.test(marker) ? '- ' : marker.startsWith('>') ? '> ' : marker}${rest ? `*${rest}*` : ''}`;
    })
    .join('\n');
};
export const separator = () => ({ type: 14, divider: true, spacing: 2 });
export const gallery = (url) => ({ type: 12, items: [{ media: { url } }] });
// A small gap with no line, put above a picture that follows text so it does not sit right on it.
const gap = () => ({ type: 14, divider: false, spacing: 1 });
const withGaps = (parts) =>
  parts.flatMap((part, i) => (part.type === 12 && i > 0 && [10, 9].includes(parts[i - 1].type) ? [gap(), part] : [part]));
export const card = (parts) => {
  const shown = parts.filter(Boolean);
  return { component: { type: 17, accent_color: accentFor(parts), components: withGaps(shown) } };
};

// Outputs a template makes:
//   { kind: 'card', key, tag, label, embed, title, description }  a link card plus its tag
//   { kind: 'tag', tag, label, text }                              a plain Carlbot tag
//   { kind: 'extra', label, text }                                 something else to paste
// A tag name is one word to Carlbot, so spaces become hyphens.
export const tagSlug = (name) => name.trim().replace(/\s+/g, '-').replace(/-{2,}/g, '-');
const slugged = (o) => (o.tag ? { ...o, tag: tagSlug(o.tag) } : o);
export const cardOutput = (o) => ({ kind: 'card', ...slugged(o) });
export const tagOutput = (o) => ({ kind: 'tag', ...slugged(o) });
export const extraOutput = (o) => ({ kind: 'extra', ...o });

export const plainTag = (tag, content) => `${CARLBOT_MENTION} tag + ${tag} ${content}`;

// The text shown to the person for one output, once any cards are saved (urls by key).
export function outputBlock(output, url) {
  const code = (body) => `\`\`\`\n${body}\n\`\`\``;
  if (output.kind === 'card') {
    const body = legTagText({ carlbotMention: CARLBOT_MENTION, tagName: output.tag, url });
    return `**${output.label} (\`!${output.tag}\`)**\n${code(body)}`;
  }
  if (output.kind === 'tag') return `**${output.label} (\`!${output.tag}\`)**\n${code(plainTag(output.tag, output.text))}`;
  return `**${output.label}**\n${code(output.text)}`;
}

export const initialsOf = (name) => name.split(/\s+/).filter(Boolean).map((w) => w[0]).join('');
