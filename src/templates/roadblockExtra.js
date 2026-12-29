import { bannerImage } from '../legStartCard.js';
import { TEST_PREFIX, italic, card, gallery, text, cardOutput } from './common.js';
import { task } from './task.js';

// Like Route Info: General, with the Roadblock banner: just the instructions, no title.
export const roadblockExtra = {
  ...task,
  id: 'roadblockextra',
  label: 'Roadblock: Additional',
  draftKey: (d) => (d.tagName ? `roadblockextra:${d.tagName}` : null),
  outputs: (d, origin) => [
    cardOutput({
      key: `roadblockextra:${d.tagName}`,
      tag: `${TEST_PREFIX}${d.tagName}`,
      label: 'Roadblock additional tag',
      embed: card([gallery(bannerImage(origin, 'roadblock')), text(italic(d.body)), d.image ? gallery(d.image) : null]),
      title: 'Roadblock',
      description: d.body.slice(0, 100),
    }),
  ],
};
