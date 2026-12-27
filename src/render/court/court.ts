import { BufferGeometry, Group, Line, LineBasicMaterial, Mesh, TorusGeometry, Vector3 } from 'three';
import { BALL, COURT, HOOP } from '../../config.ts';
import type { GameEvent } from '../../sim/types.ts';
import { box, lump, merge, paint, solid } from '../lowpoly.ts';
import { PALETTE } from '../palette.ts';
import type { GameView } from '../view.ts';

/** The court inside the fence: ground, lines, hoop, net, ball, lamp pole, dust and marks. */
export class Court {
  readonly group = new Group();
  private readonly ball = new Mesh(lump(BALL.radius, 3, PALETTE.ball), solid);

  constructor() {
    const ground = new Mesh(
      merge([
        box(COURT.halfWidth * 2, 0.1, COURT.topZ - COURT.baselineZ, PALETTE.court, {
          y: -0.05,
          z: (COURT.topZ + COURT.baselineZ) / 2,
        }),
        box(HOOP.boardHalfWidth * 2, HOOP.boardTop - HOOP.boardBottom, HOOP.boardThickness, PALETTE.board, {
          y: (HOOP.boardTop + HOOP.boardBottom) / 2,
          z: HOOP.boardFaceZ - HOOP.boardThickness / 2,
        }),
        box(0.2, 3.4, 0.2, PALETTE.metal, { y: 1.7, z: HOOP.poleZ }),
      ]),
      solid,
    );
    ground.receiveShadow = true;
    ground.castShadow = true;
    const ring = new Mesh(
      paint(new TorusGeometry(HOOP.rimRadius + HOOP.rimTube, 0.014, 6, 28), PALETTE.rim),
      solid,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = HOOP.rimHeight;
    this.ball.castShadow = true;
    this.group.add(ground, ring, this.ball);

    const line = (pts: [number, number][]): void => {
      const g = new BufferGeometry().setFromPoints(pts.map(([x, z]) => new Vector3(x, 0.012, z)));
      this.group.add(new Line(g, new LineBasicMaterial({ color: PALETTE.lines })));
    };
    const { halfWidth: w, baselineZ: b, topZ: t, cornerX: c, arcRadius: r, keyHalfWidth: k, freeThrowZ: f } = COURT;
    line([[-w, b], [w, b], [w, t], [-w, t], [-w, b]]);
    line([[-k, b], [-k, f], [k, f], [k, b]]);
    const from = Math.acos(c / r);
    const arc: [number, number][] = [[c, b]];
    for (let i = 0; i <= 40; i++) {
      const a = from + ((Math.PI - 2 * from) * i) / 40;
      arc.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    arc.push([-c, b]);
    line(arc);
  }

  /** `dt` is real time. `gameDt` is game time: 0 while paused, slower in slow motion. */
  update(view: GameView, _events: readonly GameEvent[], _dt: number, _gameDt: number): void {
    this.ball.position.set(view.ball.x, view.ball.y, view.ball.z);
  }
}
