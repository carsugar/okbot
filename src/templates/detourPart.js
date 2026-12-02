import { bannerImage } from '../legStartCard.js';
import { legStartValue, TEST_PREFIX, italic, card, gallery, text, separator, cardOutput } from './common.js';

const slug = (name = '') => name.toLowerCase().replace(/[^a-z0-9]/g, '');
// The tag is made from the side's name, like rock-start. One saved with a tag name typed keeps it.
const tagFor = (d) => d.tagName?.trim() || (slug(d.side) ? `${slug(d.side)}-start` : '');

// A later part of a detour (what teams get after starting an option): the detour banner, an
// optional heading, then the text and an optional image. Carlbot cannot send cards from its
// slash commands, so this makes them as link-preview tags like the others.
export const detourPart = {
  id: 'detourpart',
  label: 'Detour: Option Instructions',
  needs: [],
  hint: 'Make one for each side of the detour. It is only the basic embed layout, and the tag defaults to the side name plus -start, like rock-start. Fill in the side and the text to see the card.',
  initial: ({ leg }) => ({ tagName: '', leg: legStartValue(leg), side: '', title: '', body: '', image: '' }),
  describe: (d) => [d.side?.trim(), d.title?.trim() || (d.body.length > 40 ? `${d.body.slice(0, 40)}…` : d.body)].filter(Boolean).join(': '),
  draftKey: (d) => (tagFor(d) ? `detourpart:${tagFor(d)}` : null),
  savedTag: tagFor,
  ready: (d) => Boolean(tagFor(d) && d.body),
  menus: () => [],
  sections: () => [
    {
      id: 'part',
      title: 'Detour part',
      inputs: [
        ['side', 'Which side of the detour', 50, true, undefined, 'e.g. Rock', 'The option name. Labels the /edit_clue list, and names the tag if you leave the tag name blank.'],
        ['tagName', 'Tag name (optional)', 50, false, undefined, 'e.g. rock-task-2', 'Blank gives sidename-start, like rock-start. Use a different name for each extra tag.'],
        ['title', 'Heading (optional)', 100, false, undefined, 'e.g. Climb the wall', 'Shown big under the banner, and used to label the /edit_clue list.'],
        ['body', 'Text', 2000, true, 'paragraph', 'What teams read at this part of the detour...'],
        ['image', 'Image URL (optional)', 500, false, undefined, 'https://www.imageURL.com', 'Shown under the text. Leave blank for none.'],
        ['leg', 'Leg number (optional)', 3, false, undefined, 'e.g. 10', 'Only used to sort the /edit_clue list.'],
      ],
    },
  ],
  outputs: (d, origin) => [
    cardOutput({
      key: `detourpart:${tagFor(d)}`,
      tag: `${TEST_PREFIX}${tagFor(d)}`,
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
