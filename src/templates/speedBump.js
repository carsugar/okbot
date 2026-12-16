import { bannerImage } from '../legStartCard.js';
import { TEST_PREFIX, italic, card, gallery, text, cardOutput } from './common.js';
import { task } from './task.js';

// Like Route Info: General, with the Speed Bump banner.
export const speedBump = {
  ...task,
  id: 'speedbump',
  label: 'Speed Bump',
  draftKey: (d) => (d.tagName ? `speedbump:${d.tagName}` : null),
  outputs: (d, origin) => [
    cardOutput({
      key: `speedbump:${d.tagName}`,
      tag: `${TEST_PREFIX}${d.tagName}`,
      label: 'Speed Bump tag',
      embed: card([gallery(bannerImage(origin, 'speed-bump')), text(italic(d.body)), d.image ? gallery(d.image) : null]),
      title: 'Speed Bump',
      description: d.body.slice(0, 100),
    }),
  ],
};
