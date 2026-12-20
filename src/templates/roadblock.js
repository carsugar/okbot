import { bannerImage } from '../legStartCard.js';
import { hasLeg, legField, legStartValue, TEST_PREFIX, italic, card, gallery, text, separator, cardOutput, initialsOf } from './common.js';

// The usual rules for the racers. Staff can replace it for a leg with special instructions.
const rulesText = (d) =>
  `Only the racer who intends to complete this roadblock may use the command \`!RB-L${d.leg}\`. The other racer may not use the command, participate in the challenge, or help their partner in any capacity. Breaking these rules will result in severe penalties.\n\nRemember the limit for the number of roadblocks each partner can do!`;

export const roadblock = {
  id: 'roadblock',
  label: 'Roadblock',
  needs: [],
  hint: 'Fill in the title, location and clue to see the card.',
  initial: ({ leg }) => ({ leg: legStartValue(leg), title: '', location: '', image: '', rules: '', clue: '' }),
  // A short description of a saved clue, for the /edit_clue list.
  describe: (d) => `${d.title} (${d.location})`,
  draftKey: (d) => (hasLeg(d) ? `roadblock:l${d.leg}` : null),
  ready: (d) => hasLeg(d) && Boolean(d.title && d.location && d.clue),
  prefill: (d) => (hasLeg(d) ? { rules: rulesText(d) } : {}),
  menus: () => [],
  sections: () => [
    { id: 'leg', title: 'Leg', inputs: [legField] },
    {
      id: 'details',
      title: 'Title and location',
      inputs: [
        ['title', 'Roadblock title', 100, true, undefined, 'e.g. WHO IS TRYNA CRASH OUT?'],
        ['location', 'Location name', 100, true, undefined, 'e.g. Cajon de Maipo'],
        ['image', 'Location image URL (optional)', 500, false, undefined, 'https://www.imageURL.com'],
      ],
    },
    {
      id: 'rules',
      title: 'Arrival instructions',
      inputs: [['rules', 'Arrival instructions', 1000, false, 'paragraph', 'Filled in with the usual rules once the leg is set.', 'Change the wording for this leg. Clear the box to go back to the usual text.']],
    },
    { id: 'clue', title: 'Clue', inputs: [['clue', 'Roadblock clue text', 2000, true, 'paragraph', 'Paste the full clue description here...']] },
  ],
  outputs(d, origin) {
    const title = d.title.toUpperCase();
    const arrivedTag = `${initialsOf(d.location).toLowerCase()}-arrived`;
    const clueCmd = `!RB-L${d.leg}`;
    return [
      cardOutput({
        key: `roadblock:l${d.leg}`,
        tag: `${TEST_PREFIX}${arrivedTag}`,
        label: 'Arrival announcement',
        embed: card([
          gallery(bannerImage(origin, 'roadblock')),
          text(`# ${title}`),
          text(italic(`Welcome to **${d.location}**, the site of this leg's roadblock!`)),
          d.image ? gallery(d.image) : null,
          separator(),
          text(italic(`If you are competing in this roadblock, use the command \`${clueCmd}\` for further details!`)),
          text(italic(d.rules?.trim() || rulesText(d))),
        ]),
        title: `Roadblock: ${d.title}`,
        description: d.location,
      }),
      cardOutput({
        key: `roadblock:l${d.leg}:clue`,
        tag: `${TEST_PREFIX}rb-l${d.leg}`,
        label: `Roadblock clue (\`${clueCmd}\`)`,
        embed: card([gallery(bannerImage(origin, 'roadblock')), text(`# ${title}`), text(italic(d.clue))]),
        title: `Roadblock: ${d.title}`,
        description: d.location,
      }),
    ];
  },
};
