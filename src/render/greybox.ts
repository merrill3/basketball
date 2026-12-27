/** Plain shapes for building and testing the game before the real art. */
import {
  BoxGeometry,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';
import { BALL, COURT, HOOP } from '../config.ts';
import { CameraRig } from './camera.ts';
import type { Stage } from './stage.ts';
import type { GameView } from './view.ts';

export class Greybox implements Stage {
  readonly rig = new CameraRig();
  private readonly scene = new Scene();
  private readonly renderer: WebGLRenderer;
  private readonly bodies: Group[] = [];
  private readonly ball: Mesh;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    const { scene } = this;
    scene.background = new Color(0x8a7f74);
    scene.add(new HemisphereLight(0xffffff, 0x665544, 1.6));
    const sun = new DirectionalLight(0xffffff, 1.6);
    sun.position.set(-6, 9, 5);
    scene.add(sun);

    const mat = (c: number): MeshLambertMaterial => new MeshLambertMaterial({ color: c });
    const floor = new Mesh(new PlaneGeometry(30, 30), mat(0x6b6f63));
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = 5;
    scene.add(floor);

    const line = (pts: [number, number][]): void => {
      const g = new BufferGeometry().setFromPoints(pts.map(([x, z]) => new Vector3(x, 0.01, z)));
      scene.add(new Line(g, new LineBasicMaterial({ color: 0xffffff })));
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

    const ring = new Mesh(new TorusGeometry(HOOP.rimRadius + HOOP.rimTube, 0.014, 8, 32), mat(0xd2552a));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = HOOP.rimHeight;
    scene.add(ring);
    const board = new Mesh(
      new BoxGeometry(HOOP.boardHalfWidth * 2, HOOP.boardTop - HOOP.boardBottom, HOOP.boardThickness),
      mat(0xf0ece0),
    );
    board.position.set(0, (HOOP.boardTop + HOOP.boardBottom) / 2, HOOP.boardFaceZ - HOOP.boardThickness / 2);
    scene.add(board);
    const pole = new Mesh(new BoxGeometry(0.2, 3.4, 0.2), mat(0x444444));
    pole.position.set(0, 1.7, HOOP.poleZ);
    scene.add(pole);

    for (const color of [0xd9a02b, 0x9a3b26]) {
      const g = new Group();
      const body = new Mesh(new CapsuleGeometry(0.3, 1.25, 4, 10), mat(color));
      body.position.y = 0.95;
      const nose = new Mesh(new BoxGeometry(0.2, 0.12, 0.25), mat(0x222222));
      nose.position.set(0, 1.6, -0.3);
      g.add(body, nose);
      scene.add(g);
      this.bodies.push(g);
    }
    this.ball = new Mesh(new SphereGeometry(BALL.radius, 16, 12), mat(0xe07020));
    scene.add(this.ball);
  }

  get cameraYaw(): number {
    return this.rig.yaw;
  }

  setOpponent(): void {}
  setShot(): void {}

  resize(width: number, height: number): void {
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.setSize(width, height, false);
    this.rig.resize(width, height);
  }

  render(view: GameView, _events: unknown, dt: number): void {
    view.players.forEach((p, i) => {
      this.bodies[i].position.set(p.x, p.y, p.z);
      this.bodies[i].rotation.set(p.action === 'stumble' ? 0.5 : 0, p.yaw, 0, 'YXZ');
    });
    this.ball.position.set(view.ball.x, view.ball.y, view.ball.z);
    this.rig.update(view, dt);
    this.renderer.render(this.scene, this.rig.camera);
  }
}
