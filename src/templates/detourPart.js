import { bannerImage } from '../legStartCard.js';
import { legStartValue, TEST_PREFIX, italic, card, gallery, text, separator, cardOutput } from './common.js';

// A later part of a detour (what teams get after starting an option): the detour banner, an
// optional heading, then the text and an optional image. Carlbot cannot send cards from its
// slash commands, so this makes them as link-preview tags like the others.
export const detourPart = {
  id: 'detourpart',
  label: 'Detour: Option Instructions',
  needs: [],
  hint: 'Make one for each side of the detour. It is only the basic embed layout. Fill in the tag name and the text to see the card.',
  initial: ({ tag, leg }) => ({ tagName: tag ?? '', leg: legStartValue(leg), side: '', title: '', body: '', image: '' }),
  describe: (d) => [d.side?.trim(), d.title?.trim() || (d.body.length > 40 ? `${d.body.slice(0, 40)}…` : d.body)].filter(Boolean).join(': '),
  draftKey: (d) => (d.tagName ? `detourpart:${d.tagName}` : null),
  ready: (d) => Boolean(d.tagName && d.body),
  menus: () => [],
  sections: () => [
    {
      id: 'part',
      title: 'Detour part',
      inputs: [
        ['tagName', 'Tag name', 50, true, undefined, 'e.g. rock-start, rock-task-2', 'One per side of the detour. Just the embed layout (banner, heading, text, image).'],
        ['side', 'Which side of the detour', 50, true, undefined, 'e.g. Rock', 'The option name. Only used to label and sort the /edit_clue list.'],
        ['title', 'Heading (optional)', 100, false, undefined, 'e.g. Climb the wall', 'Shown big under the banner, and used to label the /edit_clue list.'],
        ['body', 'Text', 2000, true, 'paragraph', 'What teams read at this part of the detour...'],
        ['image', 'Image URL (optional)', 500, false, undefined, 'https://www.imageURL.com', 'Shown under the text. Leave blank for none.'],
        ['leg', 'Leg number (optional)', 3, false, undefined, 'e.g. 10', 'Only used to sort the /edit_clue list.'],
      ],
    },
  ],
  outputs: (d, origin) => [
    cardOutput({
      key: `detourpart:${d.tagName}`,
      tag: `${TEST_PREFIX}${d.tagName}`,
      label: 'Detour option instructions tag',
      embed: card([
        gallery(bannerImage(origin, 'detour')),
        d.title?.trim() ? text(`# ${d.title.trim().toUpperCase()}`) : null,
        d.title?.trim() ? separator() : null,
        text(italic(d.body)),
        d.image ? gallery(d.image) : null,
      ]),
      title: 'Detour',
      description: d.body.slice(0, 100),
    }),
  ],
};
