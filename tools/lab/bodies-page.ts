// @ts-nocheck
// The half of the body viewer that runs inside the page, see bodies.cjs. The game's own yard, light and motion, any camera.
import { Matrix4, Vector3 } from 'three';
import { BODIES } from '../../src/sim/body.ts';
import { idleInput } from '../../src/sim/types.ts';
import { BONE } from '../../src/render/characters/bones.ts';
import { Character } from '../../src/render/characters/character.ts';
import { SHOWS } from '../../src/render/characters/motion/shows.ts';
import { STYLES } from '../../src/render/characters/motion/style.ts';
import { OUTFITS } from '../../src/render/characters/shape/outfits.ts';
import { bodyOf } from '../../src/render/characters/shape/body.ts';
import { DRAFTS } from './drafts.ts';
import { PRIZES } from '../../src/config.ts';
import { Game } from '../../src/sim/game.ts';
import { ViewBuffer } from '../../src/render/view.ts';
import { liveGame, shootWith } from '../../tests/support/court.ts';

const DT = 1 / 60;
const today = { ...OUTFITS };
const moves = { ...STYLES };
/** `lesia/new` is Lesia in one of the drafts that are not in the game. Gives back the plain name. */
function dressed(name) {
  const [person, version] = name.split('/');
  if (!version && OUTFITS[person] === today[person]) return person;
  // A draft may move differently too, or have longer legs: `style` in it.
  STYLES[person] = { ...moves[person], ...(version && DRAFTS[person][version].style) };
  OUTFITS[person] = version ? { ...today[person], ...DRAFTS[person][version] } : today[person];
  stage.neighbors.delete(person);
  return person;
}
const app = window.elevenFloors;
const stage = app.stage;
const draw = stage.draw.bind(stage);
window.requestAnimationFrame = () => 0;

let at = null;

/** Seconds somebody goes on the wrong way after a crossover. */
const READS = 0.28;
const crossed = (way, after = 'crossover') => ({
  offense: 'other', gap: 1.7, seconds: 0.3, after,
  actor: () => ({ moveX: at.crossed !== null && at.game.time - at.crossed > (after === 'stumble' ? 0.6 : READS) ? -way : way, moveZ: 0.1 }),
  other: (game, time, id) => ({ moveX: at.crossed === null ? way * 0.8 : -way, crossover: at.crossed === null && time > 0.35 && game.beatOf(id) === 1 }),
});

/** What a body can be shown doing: where both stand, what they press, and how long until the picture. */
const MOMENTS = {
  stand: { offense: 'other', seconds: 1.5, dead: true },
  dribble: { offense: 'actor', gap: 3.2, seconds: 1.35 },
  tight: { offense: 'actor', gap: 1.4, seconds: 1.3 },
  run: { offense: 'actor', gap: 9, seconds: 0.85, actor: () => ({ moveZ: 1 }), from: 1 },
  sprint: { offense: 'other', gap: 9, seconds: 0.8, actor: () => ({ moveZ: 1, sprint: true }), from: 0 },
  // Around the back to the other hand, on the run past somebody close.
  around: { offense: 'actor', gap: 2, seconds: 0.6, actor: (g, t) => ({ moveX: 1, sprint: true, crossover: t > 0.45 && t < 0.6 }) },
  gather: { offense: 'actor', gap: 3.4, seconds: 0.5, shoots: true, then: (p) => p.shotProgress > 0.45 },
  release: { offense: 'actor', gap: 3.4, seconds: 0.5, shoots: true, then: (p) => p.released },
  // A short press and a long one, from the moment the thumb comes down: play on with on().
  fake: { offense: 'actor', gap: 1.6, seconds: 0.4, actor: (g, t) => ({ shoot: t >= 0.4 && t < 0.48 }) },
  jumper: { offense: 'actor', gap: 1.6, seconds: 0.4, actor: (g, t) => ({ shoot: t >= 0.4 && t < 0.95 }) },
  guard: { offense: 'other', gap: 1.7, seconds: 1, actor: () => ({ shoot: true }) },
  wide: { offense: 'other', gap: 1.9, seconds: 0.8, actor: () => ({ shoot: true, moveX: 0.6 }), other: () => ({ moveX: 0.6 }) },
  // Running along with somebody who then crosses over on the beat. The seconds count from there; once to each side.
  fooled: crossed(1),
  fooledLeft: crossed(-1),
  // The same, but they read it too late and trip. The seconds count from the trip.
  trips: crossed(1, 'stumble'),
  tripsLeft: crossed(-1, 'stumble'),
  slide: { offense: 'other', gap: 2, seconds: 0.7, actor: () => ({ moveX: 1 }), other: () => ({ moveX: 1 }) },
  dunk: { offense: 'actor', gap: 9, seconds: 0.3, from: 6.5, actor: (g, t, id) => ({ moveZ: -1, sprint: true, shoot: t > 0.35 }), then: (p) => p.shotKind !== null && p.shotProgress > 0.8 && p.y > 0.2 },
  // What they do with the ball after a win, this long after they have it.
  prize: { offense: 'actor', seconds: 2.5, prize: true },
  // Any celebration by its name in shows.ts, `show:slap`, this long after it began.
  show: { offense: 'other', seconds: 1, dead: true },
  // Right in front of the people at the fence, so that the two ways of drawing can be compared.
  crowd: { offense: 'other', gap: 9, seconds: 1.5, dead: true, from: -1.2 },
};

function character() {
  return at.id === 0 ? stage.you : stage.foe;
}

function step(time) {
  const { game, moment, id, views } = at;
  const other = 1 - id;
  const events = [];
  for (let k = 0; k < 2; k++) {
    const inputs = [idleInput(), idleInput()];
    if (moment.shoots && time > 0.4) Object.assign(inputs[id], shootWith(id)(game));
    else if (moment.actor) Object.assign(inputs[id], moment.actor(game, time, id));
    if (moment.other) Object.assign(inputs[other], moment.other(game, time, other));
    game.step(inputs);
    views.capture(game);
    events.push(...game.events);
    if (at.crossed === null && game.events.some((e) => e.type === 'crossover')) at.crossed = game.time;
    if (at.seen === null && game.events.some((e) => e.type === moment.after)) at.seen = game.time;
  }
  at.view = views.sample(1);
  stage.update(at.view, events, DT, DT);
}

/** They have just won, and it is one of the games in which they fetch the ball. */
function prized(who, id) {
  for (let seed = 1; ; seed++) {
    const game = new Game({ seed, bodies: [BODIES.you, BODIES[id === 0 ? 'tymko' : who]], prizes: [PRIZES.you, PRIZES[id === 0 ? 'tymko' : who]] });
    Object.assign(game.players[id].pos, { x: 1, y: 0, z: 3 });
    Object.assign(game.players[1 - id].pos, { x: -1, y: 0, z: 5 });
    game.ball.owner = id;
    game.score[id] = 11;
    Object.assign(game, { winner: id, phase: 'dead', phaseTime: 0, deadLength: 0 });
    for (let k = 0; k < 200 && game.phase !== 'over'; k++) game.step([idleInput(), idleInput()]);
    if (game.prize) return game;
  }
}

/** Puts somebody into a moment. `seconds` plays on longer or shorter than usual. */
export function pose(person, name, seconds) {
  person = dressed(person);
  const [kind, show] = name.split(':');
  const moment = MOMENTS[kind];
  const id = person === 'you' ? 0 : 1;
  stage.setOpponent(id === 0 ? 'tymko' : person);
  stage.setShot('play');
  const z = moment.from ?? 5;
  const spots = [[0, z], [0, z]];
  // The hoop is toward -z, and whoever guards stands between it and the ball.
  const gap = moment.gap ?? 4;
  const ball = moment.offense === 'actor' ? id : 1 - id;
  spots[1 - ball] = gap > 8 ? [-6.5, 1] : [0, z - gap];
  if (gap <= 8) { spots[ball][1] += gap / 2; spots[1 - ball][1] += gap / 2; }
  const game = moment.prize ? prized(id === 0 ? 'you' : person, id) : liveGame({ seed: 5, offense: ball, me: spots[0], foe: spots[1], who: ['you', id === 0 ? 'tymko' : person] });
  game.shotClock = 12;
  if (moment.dead) {
    game.ball.owner = null;
    Object.assign(game.ball.pos, { x: 6, y: 0.12, z: 0 });
    game.phase = 'dead';
    game.phaseTime = 0;
    Object.assign(game, { deadLength: 99, nextOffense: 1 });
  }
  at = { game, moment, id, views: new ViewBuffer(game), view: null, crossed: null, seen: null };
  at.views.capture(game);
  if (moment.prize) for (let i = 0; i < 1200 && at.game.prize?.stage !== 'show'; i++) step(0);
  if (show) {
    for (let i = 0; i < 70; i++) step(0);
    character().mover.mood.begin(SHOWS[show]);
  }
  let t = 0;
  const end = seconds ?? moment.seconds;
  if (moment.after) for (let i = 0; i < 180 && at.seen === null; i++) step(i * DT);
  for (; t < end - 1e-6; t += DT) step(t);
  if (moment.then) for (let i = 0; i < 240 && !moment.then(at.view.players[id]); i++, t += DT) step(t);
  at.t = t;
}

/** Plays on from where it is. */
export function on(seconds) {
  for (let i = 0; i < Math.round(seconds * 60); i++, at.t += DT) step(at.t);
}

const v = new Vector3();
const m = new Matrix4();

/**
 * A picture as a data URL. `turn` is where the camera stands, in degrees around the body: 0 in front of it, 90 on its left.
 * `at` is a height on the body in shares of its size, or 'head' to look at the face wherever it is.
 */
export function shoot({ turn = 0, far = 4, up = 1.2, look = 0.95, fov = 30, width = 400, height = 400, alone = true, crowd = true, off = [0, 0], play = false }) {
  const who = character();
  const { renderer } = stage;
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  const other = at.id === 0 ? stage.foe : stage.you;
  const seen = other.group.visible;
  other.group.visible = !alone;
  stage.crowd.group.visible = crowd;
  let cam;
  if (play) {
    stage.rig.resize(width, height);
    for (let i = 0; i < 300; i++) stage.rig.update(at.view, 1 / 30);
    cam = stage.rig.camera;
  } else {
    cam = stage.rig.camera.clone();
    who.group.updateMatrixWorld(true);
    const size = who.group.scale.x;
    let yaw = who.group.rotation.y;
    v.copy(who.group.position);
    if (look === 'head') {
      m.multiplyMatrices(who.group.matrixWorld, who.group.children[0].skeleton.bones[BONE.head].matrixWorld);
      v.set(0, 0.1, 0).applyMatrix4(m);
      const ahead = new Vector3(0, 0, -1).transformDirection(m);
      yaw = Math.atan2(-ahead.x, -ahead.z);
    } else v.y += look * size;
    const a = yaw + Math.PI + (turn * Math.PI) / 180;
    v.x += off[0]; v.y += off[1];
    cam.position.set(v.x + Math.sin(a) * far, look === 'head' ? v.y + up : who.group.position.y + up, v.z + Math.cos(a) * far);
    cam.fov = fov;
    cam.aspect = width / height;
    cam.updateProjectionMatrix();
    cam.lookAt(v);
    cam.updateMatrixWorld();
  }
  draw(cam);
  other.group.visible = seen;
  stage.crowd.group.visible = true;
  return renderer.domElement.toDataURL('image/png');
}

/** The neighbor's page as the player sees it, some seconds in: they celebrate there. */
export function page(person, seconds) {
  person = dressed(person);
  if (app.state.screen !== 'pick') app.setScreen('pick');
  app.resize();
  app.ui.pick(person);
  let now = app.last;
  stage.draw = () => {};
  for (let i = 0; i < seconds * 60; i++) app.frame((now += 1000 / 60));
  delete stage.draw;
  app.frame(now + 1000 / 60);
}

/** How tall a body and its head are on the screen right now, in CSS pixels of the phone. */
export function size(width = 780, height = 360) {
  const who = character();
  const cam = stage.rig.camera;
  const y = (up) => (1 - v.set(0, up, 0).applyMatrix4(who.group.matrixWorld).project(cam).y) * height / 2;
  who.group.updateMatrixWorld(true);
  return { body: Math.round(y(0) - y(1.92)), head: Math.round(y(1.66) - y(1.92)) };
}

/** What a body costs: triangles and corners, and milliseconds to build it here, the middle of several tries. */
export function cost(person) {
  person = dressed(person);
  const outfit = OUTFITS[person];
  const times = [];
  for (let i = 0; i < 9; i++) {
    const t = performance.now();
    bodyOf(outfit); bodyOf(outfit, true);
    times.push(performance.now() - t);
  }
  times.sort((a, b) => a - b);
  const [fine, rough] = [bodyOf(outfit), bodyOf(outfit, true)];
  const n = (g) => g.getAttribute('position').count;
  return { person, triangles: (fine.index ? fine.index.count : n(fine)) / 3, corners: n(fine), outline: n(rough) / 3, ms: +times[4].toFixed(1) };
}

/** Draw calls and triangles of one whole picture as the player sees it. */
export function picture() {
  stage.renderer.info.autoReset = false;
  stage.renderer.info.reset();
  draw(stage.rig.camera);
  const { calls, triangles } = stage.renderer.info.render;
  stage.renderer.info.autoReset = true;
  return { calls, triangles };
}

export { app, stage };
Object.assign(window, { bodies: { page, size, pose, on, shoot, cost, picture, stage, app } });
