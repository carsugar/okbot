import { legStart } from './legStart.js';
import { task } from './task.js';
import { travel } from './travel.js';
import { roadblock } from './roadblock.js';
import { detour } from './detour.js';
import { detourPart } from './detourPart.js';
import { pitstop } from './pitstop.js';
import { speedBump } from './speedBump.js';
import { faceOff } from './faceOff.js';
import { roadblockExtra } from './roadblockExtra.js';

export const TEMPLATES = Object.fromEntries([legStart, task, travel, roadblock, detour, detourPart, pitstop, speedBump, faceOff, roadblockExtra].map((t) => [t.id, t]));
export const TEMPLATE_CHOICES = Object.values(TEMPLATES).map((t) => ({ name: t.label, value: t.id }));
