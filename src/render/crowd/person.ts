import type { Clothes } from './closet.ts';
import type { BuildName } from './frame.ts';
import type { Hair, Hat } from './hair.ts';
import type { Temper } from './neighbor.ts';
import type { Prop } from './props.ts';

/** Everything that makes one neighbor: where they are, how they look, how they behave. */
export interface Person extends Partial<Omit<Temper, 'stance'>>, Pick<Temper, 'stance'> {
  x: number;
  z: number;
  /** Meters above the ground, for someone who stands on something. */
  up?: number;
  /** Degrees from facing the camera. Positive turns toward +x. Without it they face the court. */
  face?: number;
  build: BuildName;
  /** Taller or shorter than others of that build. */
  tall?: number;
  skin: number;
  wear: Clothes;
  hair: readonly [Hair | 'none', number];
  hat?: readonly [Hat, number];
  beard?: boolean;
  moustache?: boolean;
  glasses?: number;
  holds?: readonly [Prop, number];
  /** Sits on the shoulders of the person listed before them. */
  carried?: boolean;
}

/** How people of each build usually show what they feel. A person's own entry can differ. */
export const HABITUAL: Record<BuildName, Omit<Temper, 'stance'>> = {
  man: { cheer: 'up', slump: 'drop', gasp: 'headInHands', hop: 0.15 },
  tallMan: { cheer: 'up', slump: 'dropToHips', gasp: 'headInHands', hop: 0.13 },
  broadMan: { cheer: 'fists', slump: 'openPalms', gasp: 'headInHands', hop: 0.08 },
  oldMan: { cheer: 'rightFist', slump: 'waveOff', gasp: 'headInHands', hop: 0 },
  woman: { cheer: 'up', slump: 'drop', gasp: 'coverMouth', hop: 0.14 },
  broadWoman: { cheer: 'clapHigh', slump: 'openPalms', gasp: 'coverMouth', hop: 0.05 },
  oldWoman: { cheer: 'clap', slump: 'drop', gasp: 'coverMouth', hop: 0 },
  teen: { cheer: 'up', slump: 'dropToHips', gasp: 'headInHands', hop: 0.24 },
  kid: { cheer: 'up', slump: 'drop', gasp: 'headInHands', hop: 0.26 },
  toddler: { cheer: 'up', slump: 'drop', gasp: 'coverMouth', hop: 0 },
};

/** On a seat the arms come to rest on the knees. */
export const SEATED: Partial<Temper> = { slump: 'sink' };
