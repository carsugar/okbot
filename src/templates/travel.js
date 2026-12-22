import { bannerImage } from '../legStartCard.js';
import { humanJoin, getInitials, travelCmdSuffix, travelVerb, buildIndividualCommand, TRAVEL_EMOJIS, TRAVEL_DURATION_LABELS } from '../tagTemplates.js';
import SHORTCODES from '../emojiShortcodes.js';
import { modalPages } from '../editorPanel.js';
import { legStartValue, TEST_PREFIX, card, gallery, text, separator, cardOutput, extraOutput } from './common.js';

export const TRANSPORTS = [
  { value: 'taxi', label: '🚕 Taxi' },
  { value: 'bus', label: '🚌 Bus' },
  { value: 'walking', label: '🚶 Walking' },
  { value: 'custom', label: '✏️ Custom' },
];
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// The custom transport has a name, and an emoji of its own on the times and costs pop-up
// (blank gives the map). An emoji typed in front of the name still counts, like "🛺 tuk tuk".
const EMOJI_START = /^(\p{Extended_Pictographic}[\p{Extended_Pictographic}\uFE0F\u200D]*)\s*/u;
export function customParts(raw = '') {
  const value = raw.trim();
  const emoji = value.match(EMOJI_START)?.[1] ?? '';
  return { emoji, name: value.slice(emoji.length).trim() };
}
export const CUSTOM_BOX = ['custom', 'Custom transport name (if ticked)', 50, false, undefined, 'e.g. tuk tuk, railcar'];
// The boxes on the times and costs pop-up: a time and cost for each way, then the emoji box
// for the custom one.
export const costInputs = (d) => [
  ...transportsOf(d).map((t) => [`t_${t}`, `${cap(t)}: time, cost`, 150, false, undefined, 'e.g. 40 to 50 minutes, $20']),
  ...(customParts(d.custom).name && (d.transports ?? []).includes('custom')
    ? [['customEmoji', `Emoji for ${customParts(d.custom).name}`.slice(0, 45), 16, false, undefined, 'e.g. 🛺', 'Paste an emoji, or its name like :auto_rickshaw:. Blank gives 🗺️.']]
    : []),
];
// The emoji for the custom transport: its own box, else one typed before the name.
// What the emoji box holds as an emoji: the emoji itself, a name like :taxi:, or a server emoji
// like <:name:123>. Empty if it is none of those.
export function emojiFrom(raw = '') {
  const value = raw.trim();
  const named = value.match(/^:([\w+-]+):$/);
  if (named) return SHORTCODES[named[1].toLowerCase()] ?? '';
  if (/^<a?:\w+:\d+>$/.test(value)) return value;
  return customParts(value).emoji;
}
export const customEmojiOf = (d) => emojiFrom(d.customEmoji) || customParts(d.custom).emoji;
// Said when the emoji box has something that is not an emoji.
export const emojiWarning = (d) =>
  d.customEmoji?.trim() && !emojiFrom(d.customEmoji)
    ? `⚠️ **I don't know the emoji \`${d.customEmoji.trim().slice(0, 30)}\`.** Paste the emoji itself, or its name like \`:taxi:\`. Until then the card uses 🗺️.`
    : '';

// The chosen transports, then the custom one if there is one. Costs are asked for at most five.
export const transportsOf = (d) => {
  const picked = d.transports ?? [];
  return [...picked.filter((t) => t !== 'custom'), ...(picked.includes('custom') && customParts(d.custom).name ? [customParts(d.custom).name] : [])].slice(0, 5);
};

// What the box for one transport holds: the time, then the cost after a comma, like
// "40 to 50 minutes, $20". The last part counts as the cost only if it looks like one ($20,
// 20, free), so a time such as "1 hour, 20 min" stays whole. Boxes saved earlier used "|".
const COST = /^(free|[$€£¥]?\s?\d+([.,]\d+)?\s?(usd|eur|gbp)?)$/i;
export function parseTimeCost(raw = '') {
  if (raw.includes('|')) {
    const [time, cost = ''] = raw.split('|').map((s) => s.trim());
    return { time, cost };
  }
  const at = raw.lastIndexOf(',');
  const last = at < 0 ? '' : raw.slice(at + 1).trim();
  if (at >= 0 && COST.test(last)) return { time: raw.slice(0, at).trim(), cost: last };
  return { time: raw.trim(), cost: '' };
}

// Each transport's time and cost, most expensive first. A cost saved in its own box
// (an earlier version of the editor) wins over one in the same box as the time.
function entriesOf(d) {
  return transportsOf(d)
    .map((option) => {
      const { time: duration, cost: inline } = parseTimeCost(d[`t_${option}`]);
      const cost = (d[`c_${option}`] ?? '').trim() || inline;
      if (!duration) return null;
      return { option, duration, cost, costVal: parseFloat(cost.replace(/[^0-9.]/g, '') || '0') };
    })
    .filter(Boolean)
    .sort((a, b) => b.costVal - a.costVal);
}

export const travel = {
  id: 'travel',
  label: 'Route Info: Travel',
  needs: [],
  // The ways to get there are tick boxes on the first pop-up, after tag name, destination and extra.
  modalChoice: { key: 'transports', label: 'Ways to get there', options: TRANSPORTS, at: 3 },
  hint: 'Fill in the tag name to see the card.',
  extraPageLabel: 'Times and costs',
  steps: (d) => {
    const costs = Boolean(d.dest && transportsOf(d).length);
    const pages = modalPages(travel, d).length;
    return [
      { label: 'Details', done: Boolean(d.tagName) },
      ...(costs ? [{ label: 'Times and costs', done: !travel.pending(d) }] : []),
      // Extra content and the leg number spill onto a pop-up of their own when the costs page is full.
      ...(pages > (costs ? 2 : 1) ? [{ label: 'Extra content and leg number', optional: true, done: Boolean(d.extra || d.fromPlace || d.leg) }] : []),
    ];
  },
  // With a destination and ways to get there, the Travel tag needs each one's time and cost.
  pending: (d) => {
    const missing = d.dest ? transportsOf(d).filter((t) => !parseTimeCost(d[`t_${t}`]).time) : [];
    return missing.length
      ? { page: 1, message: `press **Times and costs** and enter the time (and cost) for ${humanJoin(missing)}. The Travel tag and its commands need them.` }
      : null;
  },
  initial: ({ tag, leg }) => ({ tagName: tag ?? '', leg: legStartValue(leg), dest: '', extra: '', custom: '', customEmoji: '', fromPlace: '', transports: [] }),
  // A short description of a saved clue, for the /edit_clue list.
  describe: (d) => (d.dest && d.fromPlace?.trim() ? `${d.fromPlace.trim()} → ${d.dest}` : d.dest || d.tagName),
  draftKey: (d) => (d.tagName ? `travel:${d.tagName}` : null),
  ready: (d) => Boolean(d.tagName),
  menus: () => [],
  warning: emojiWarning,
  sections: (d) => [
    {
      id: 'route',
      title: 'Tag and destination',
      inputs: [
        ['tagName', 'Tag name', 50, true, undefined, 'e.g. cdm-arrived, dopamine-land'],
        ['fromPlace', 'Starting location (optional)', 100, false, undefined, 'e.g. Dopamine Hotel', 'Makes the tags like dh-to-ig-travel, for two routes to one place.'],
        ['dest', 'Destination (blank skips welcome text)', 200, false, undefined, 'e.g. Cajón Del Maipo'],
        ['image', 'Image URL (optional)', 500, false, undefined, 'https://www.imageURL.com', 'A picture shown under the text. Leave blank for none.'],
      ],
    },
    // A custom transport asks for its name first. Its time box appears once the name is saved.
    ...((d.transports ?? []).length
      ? [
          {
            id: 'costs',
            title: 'Times and costs',
            inputs: [...((d.transports ?? []).includes('custom') ? [CUSTOM_BOX] : []), ...costInputs(d)],
          },
        ]
      : []),
    { id: 'extra', title: 'Extra content', inputs: [
      ['extra', 'Extra content (optional)', 1000, false, 'paragraph', 'Additional travel information, warnings, etc...'],
      ['leg', 'Leg number (optional)', 3, false, undefined, 'e.g. 10', 'Only used to sort the /edit_clue list.'],
    ] },
  ],
  outputs(d, origin) {
    const kind = d.type === 'touchdown' ? 'touchdown' : 'travel';
    const banner = gallery(bannerImage(origin));
    const transports = transportsOf(d);
    // With a starting location the commands read DH-to-IG, so two routes to one place get different tags.
    const from = (d.fromPlace ?? '').trim();
    const inits = d.dest ? (from ? `${getInitials(from)}-to-${getInitials(d.dest)}` : getInitials(d.dest)) : '';
    // Arriving is the same whichever route was taken, so its command never has the starting place in it.
    const arrived = d.dest ? getInitials(d.dest) : '';
    const entries = d.dest ? entriesOf(d) : [];
    const airport = d.airport ? `**${d.airport}**` : '';
    const routeParts = [banner, airport ? text(`*You have officially touched down at ${airport}!*`) : null, airport && d.airportImage ? gallery(d.airportImage) : null, d.extra ? text(`*${d.extra}*`) : null];
    if (d.image && !d.dest) routeParts.push(gallery(d.image));
    if (d.dest) {
      routeParts.push(
        text(`*${transports.length ? `Make your way by ${humanJoin(transports)} to **${d.dest}** to receive your next clue.` : `Make your way to **${d.dest}** to receive your next clue.`}*`),
        d.image ? gallery(d.image) : null,
        text(
          `*${
            entries.length === 1
              ? `If you would like to ${travelVerb(entries[0].option)}, use the command \`!${inits}-${travelCmdSuffix(entries[0].option)}\`.\nIf you would like to pause, use the command \`!Pause\`.`
              : transports.length
              ? `For more information on how to reach this destination, use the command \`!${inits}-Travel\`.\nIf you would like to pause, use the command \`!Pause\`.`
              : `Once you arrive, use the command \`!${arrived}-Arrived\`.`
          }*`,
        ),
      );
    }
    const outputs = [
      cardOutput({
        key: `${kind}:${d.tagName}`,
        tag: `${TEST_PREFIX}${d.tagName}`,
        label: 'Route Info tag',
        embed: card(routeParts),
        title: 'Route Info',
        description: d.dest || d.tagName,
      }),
    ];

    if (entries.length > 1) {
      outputs.push(
        cardOutput({
          key: `${kind}:${d.tagName}:info`,
          tag: `${TEST_PREFIX}${inits.toLowerCase()}-travel`,
          label: 'Travel tag',
          embed: card([
            text('# TRAVEL INFO'),
            ...entries.flatMap(({ option, duration, cost }) => {
              const emoji = (option === customParts(d.custom).name && customEmojiOf(d)) || TRAVEL_EMOJIS[option.toLowerCase()] || '🗺️';
              const label = TRAVEL_DURATION_LABELS[option.toLowerCase()] || 'Duration';
              return [text(`## ${emoji}  **__${option.toUpperCase()}__**  ${emoji}\n*${label}: ${duration}*\n*Cost: ${cost || '$0'}*`)];
            }),
            separator(),
            text(entries.map(({ option }) => `*If you would like to ${travelVerb(option)}, use the command \`!${inits}-${travelCmdSuffix(option)}\`.*`).join('\n')),
          ]),
          title: 'Travel Info',
          description: d.dest,
        }),
      );
    }
    for (const { option, duration, cost } of entries) {
      const [label, command] = buildIndividualCommand(option, duration, cost, inits, arrived);
      outputs.push(extraOutput({ label, text: command }));
    }
    return outputs;
  },
};

// The touchdown clue that goes with a Leg Start: teams have just landed at the airport and
// make their way to the leg's site. It is the Travel card with a touched-down line first.
// The tag is the destination city plus -Touchdown, like New-Delhi-Touchdown. Nothing is made until the site and at least one way to get there are filled in.
export function touchdownOutputs(d, origin) {
  if (!d.site || !transportsOf(d).length) return [];
  const { tagName, ...rest } = {
    ...d,
    type: 'touchdown',
    tagName: `${(d.destCity ?? '').split(',')[0].trim().replace(/\s+/g, '-') || getInitials(d.site)}-Touchdown`,
    dest: d.site,
  };
  return travel.outputs({ ...rest, tagName }, origin);
}
