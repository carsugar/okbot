import { bannerImage } from '../legStartCard.js';
import { TEST_PREFIX, italic, card, gallery, text, cardOutput } from './common.js';
import { task } from './task.js';

// Like Route Info: General, with the Face Off banner.
export const faceOff = {
  ...task,
  id: 'faceoff',
  label: 'Face Off',
  draftKey: (d) => (d.tagName ? `faceoff:${d.tagName}` : null),
  outputs: (d, origin) => [
    cardOutput({
      key: `faceoff:${d.tagName}`,
      tag: `${TEST_PREFIX}${d.tagName}`,
      label: 'Face Off tag',
      embed: card([gallery(bannerImage(origin, 'face-off')), text(italic(d.body)), d.image ? gallery(d.image) : null]),
      title: 'Face Off',
      description: d.body.slice(0, 100),
    }),
  ],
};
