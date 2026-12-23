import {
  accessoriesOf,
  coveredSlots,
} from '../../../../../supabase/functions/_shared/pure/gifts.ts';

import { stillSvg } from '../../theme/capsuleFx';
import { lookStand } from '../../theme/capsuleLook';

// The capsule on the phone's home screen (deneme özelliği `home_widget`, docs/SPEC_V4.md
// §4.AJ): it sleeps by day and gets ready in the evening. Four pictures of the own capsule,
// drawn once by the app; the widget only picks one by the phone's own clock
// (modules/skall-widget → KankiStore; it is given these hours). Pure.
//   sleep     bare, asleep: only the body and its skin
//   wake      awake, the eyes sleepy, nothing put on yet
//   dressing  half of what it wears
//   ready     the whole look
export const WIDGET_POSES = ['sleep', 'wake', 'dressing', 'ready'] as const;
export type WidgetPose = (typeof WIDGET_POSES)[number];

// The card's ground: day, evening or night (modules/skall-widget → res/drawable).
export type WidgetGround = 'day' | 'evening' | 'night';

// From which hour on (the phone's own clock) each pose stands, in the day's order.
export const WIDGET_HOURS: readonly { from: number; pose: WidgetPose; ground: WidgetGround }[] = [
  { from: 0, pose: 'ready', ground: 'night' },
  { from: 2, pose: 'sleep', ground: 'day' },
  { from: 17, pose: 'wake', ground: 'evening' },
  { from: 18, pose: 'dressing', ground: 'evening' },
  { from: 20, pose: 'ready', ground: 'night' },
];

// The hours as the widget reads them (KankiStore.hours).
export function hoursText(): string {
  return WIDGET_HOURS.map((h) => `${h.from}:${h.pose}:${h.ground}`).join(',');
}

const BODY = 'c';
const EYES = 'e';

// The look's tokens it has on in a pose. What it puts on goes in the order it stands in the code;
// a pack accessory covering the body's colour is its skin and never comes off.
export function poseLook(look: string, pose: WidgetPose): string {
  const tokens = look.trim().split(/\s+/).filter(Boolean);
  const isBody = (t: string) => {
    if (t.startsWith(`${BODY}:`)) return true;
    const [accessory] = accessoriesOf(t);
    return accessory !== undefined && coveredSlots([accessory]).c !== undefined;
  };
  const isEyes = (t: string) => t.startsWith(`${EYES}:`);
  if (pose === 'ready') return tokens.join(' ');
  const body = tokens.filter(isBody);
  if (pose === 'sleep') return body.join(' ');
  if (pose === 'wake') return [...body, `${EYES}:uykulu`].join(' ');
  const worn = tokens.filter((t) => !isBody(t) && !isEyes(t));
  const on = worn.slice(0, Math.ceil(worn.length / 2));
  return [...body, ...tokens.filter(isEyes), ...on].join(' ');
}

// The widget's square of the standing drawing (theme/capsuleLook.ts → lookStand's units): the
// capsule in the middle, its feet under the card's lower edge.
const BOX = '-8 -12 64 64';

export function poseSvg(look: string, pose: WidgetPose): string {
  return stillSvg(lookStand(poseLook(look, pose), pose === 'sleep' ? 'uykulu' : '')).replace(
    /viewBox="[^"]*"/,
    `viewBox="${BOX}"`,
  );
}

// What the kept pictures were made from: raised by hand when the poses or the drawing change.
const DRAWING = 1;
export function posesKey(look: string): string {
  return `${DRAWING}|${hoursText()}|${look.trim()}`;
}
