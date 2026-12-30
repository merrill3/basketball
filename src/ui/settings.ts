import { byId } from './dom.ts';
import type { Part } from './drills.ts';
import { ballByHook, drawPart } from './drills.ts';
import type { TitlePlan } from './hopscotch.ts';
import { divide } from './hopscotch.ts';
import { GUARDS, hoop, RUN, TOP } from './lessons.ts';
import { drawArrow, drawRow, pieceOf } from './page.ts';

/** What can be on or off, and whether it is. */
export interface Switches {
  sound: boolean;
  guarding: boolean;
  rebounding: boolean;
}

const SWITCHES: Record<keyof Switches, Part> = {
  sound: {
    name: 'Sound',
    white: (p) => {
      p.stroke([[40, 214], [180, 214]], 3.4);
      p.stroke([[110, 62], [110, 138]], 3, { dash: 7 });
    },
    // The ball hits the ground, and you hear it.
    you: (p) => {
      p.ball(110, 184, 27);
      for (const side of [-1, 1]) {
        for (const [out, high] of [[46, 15], [64, 26], [82, 38]]) {
          p.stroke([[110 + side * (out - 8), 184 - high], [110 + side * out, 184 - high * 0.4], [110 + side * out, 184 + high * 0.1], [110 + side * (out - 5), 184 + high * 0.55]], 4.4);
        }
      }
    },
  },
  guarding: {
    name: 'Guarding help',
    white: (p) => {
      p.figure(64, 196, 126, TOP);
      p.ball(80, 38, 13);
      p.arrow([[34, 216], [88, 232], [134, 218]], 3.4, { dash: 7 });
    },
    you: (p) => p.figure(152, 212, 126, GUARDS),
  },
  rebounding: {
    name: 'Rebound help',
    // It came off the ring, and you are on your way.
    white: (p) => {
      hoop(p, 144, 98, 74, 226);
      p.stroke([[136, 78], [122, 50], [102, 48], [90, 68]], 3.2, { dash: 7 });
    },
    you: (p) => {
      p.ball(84, 90, 13);
      p.figure(38, 226, 118, RUN);
      p.arrow([[74, 164], [86, 146], [88, 120]], 4.2);
    },
  },
};
const NAMES = Object.keys(SWITCHES) as (keyof Switches)[];

/** A box for everything that can be on or off. What is on is yellow and has a tick. */
export class SettingsPage {
  private readonly back = pieceOf('settings-back');
  private readonly install = pieceOf('install');
  private readonly switches = NAMES.map((name) => pieceOf(name));

  constructor(toggle: (which: keyof Switches) => void) {
    for (const name of NAMES) byId(name).addEventListener('click', () => toggle(name));
  }

  draw(plan: TitlePlan, on: Switches): void {
    drawArrow(this.back, plan, plan.back, 60, false, true);
    // Only where the browser can do it: src/ui/install.ts.
    const offered = !this.install.el.hidden;
    const boxes = divide(plan, NAMES.length, offered);
    const parts = NAMES.map((name) => SWITCHES[name]);
    this.switches.forEach((piece, i) => {
      const is = on[NAMES[i]];
      piece.el.setAttribute('aria-pressed', String(is));
      piece.draw(plan, boxes[i], 90 + i, String(is), (s) => drawPart(s, boxes[i], parts[i], parts, { on: is }));
    });
    if (offered) drawRow([this.install], ['Install the game'], plan, plan.row, 110);
  }

  ball = ballByHook;
}
