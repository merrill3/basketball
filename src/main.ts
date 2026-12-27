import { Keyboard } from './input/keyboard.ts';
import { Greybox } from './render/greybox.ts';
import { ViewBuffer } from './render/view.ts';
import { Game, STEP } from './sim/game.ts';
import { idleInput } from './sim/types.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#court')!;
const scene = new Greybox(canvas);
const keyboard = new Keyboard(window);
const game = new Game({ seed: Date.now() });
const views = new ViewBuffer(game);
const mine = idleInput();
const theirs = idleInput();
keyboard.setEnabled(true);

const resize = (): void => scene.resize(window.innerWidth, window.innerHeight);
window.addEventListener('resize', resize);
resize();

let last = performance.now();
let owed = 0;
function frame(now: number): void {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  owed += dt;
  while (owed >= STEP) {
    keyboard.advanceTo(now - owed * 1000);
    game.step([keyboard.read(scene.rig.yaw, mine), theirs]);
    views.capture(game);
    owed -= STEP;
  }
  scene.render(views.sample(owed / STEP), dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
Object.assign(window, { __game: game });
