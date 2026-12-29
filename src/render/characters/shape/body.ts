import type { BufferGeometry } from 'three';
import { SIDES } from '../bones.ts';
import { FineSculpt } from './fine.ts';
import { hair } from './hair.ts';
import { hand } from './hands.ts';
import { head } from './head.ts';
import { arm, leg } from './limbs.ts';
import type { Outfit } from './outfits.ts';
import { Sculpt } from './sculpt.ts';
import { shoe } from './shoes.ts';
import { neck, shirt, shorts } from './torso.ts';

/** The whole figure as one skinned shape. The rough one only serves for a flat outline. */
export function bodyOf(outfit: Outfit, rough = false): BufferGeometry {
  const sculpt = outfit.fine && !rough ? new FineSculpt() : new Sculpt(rough);
  shirt(sculpt, outfit);
  shorts(sculpt, outfit);
  neck(sculpt, outfit);
  head(sculpt, outfit);
  hair(sculpt, outfit);
  for (const side of SIDES) {
    arm(sculpt, side, outfit);
    hand(sculpt, side, outfit);
    leg(sculpt, side, outfit);
    shoe(sculpt, side, outfit);
  }
  return sculpt.build();
}
