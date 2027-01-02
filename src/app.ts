import type { Level, PersonId, Rival } from './config.ts';
import { FEEL, OPPONENT, PRACTICE, PRIZES, RULES } from './config.ts';
import { BackButton } from './input/back-button.ts';
import { Guarding } from './input/guarding.ts';
import { Rebounding } from './input/rebounding.ts';
import { Keyboard } from './input/keyboard.ts';
import { whenItHappened } from './input/event-time.ts';
import { Touch } from './input/touch.ts';
import { placeFor } from './render/court/row.ts';
import type { Shot, Stage } from './render/stage.ts';
import type { Footfall, GameView } from './render/view.ts';
import { ViewBuffer } from './render/view.ts';
import { BODIES } from './sim/body.ts';
import { Game, STEP } from './sim/game.ts';
import { Opponent } from './sim/opponent.ts';
import type { GameName } from './sim/rules.ts';
import { gameFrom, practiceRules, rulesOf } from './sim/rules.ts';
import type { GameEvent, PlayerId, PlayerInput, Try } from './sim/types.ts';
import { idleInput } from './sim/types.ts';
import { hasTiming, noteOf } from './render/shot-note.ts';
import { byId } from './ui/dom.ts';
import type { Drill } from './ui/drills.ts';
import { TimingHelp } from './ui/timing-help.ts';
import { tuningOf } from './levels.ts';
import { LEVEL_NAMES, levelFrom, NEIGHBORS, PEOPLE, personFrom } from './people.ts';
import type { Screen } from './ui/ui.ts';
import { ShotBook } from './ui/shots.ts';
import { Ui } from './ui/ui.ts';

/** The longest stretch of real time one frame may cover. A slow frame slows play instead of skipping it. */
const LONGEST_FRAME = 0.1;

/** The frame rate on the pause screen is the average of about this many seconds. */
const PACE_MEMORY = 6;

/** Sound, as the app sees it. */
export interface Sound {
  /** Browsers only allow sound after a click or key press. */
  unlock(): void;
  setOn(on: boolean): void;
  readonly on: boolean;
  /** Everything that happened since the last frame, the feet that came down in it, and the state of play. */
  update(view: GameView, events: readonly GameEvent[], steps: readonly Footfall[], dt: number, screen: Screen): void;
}

const stored = {
  read(key: string): string | null {
    try {
      return localStorage.getItem(`eleven-floors:${key}`);
    } catch {
      return null;
    }
  },
  write(key: string, value: string): void {
    try {
      localStorage.setItem(`eleven-floors:${key}`, value);
    } catch {
      // Private windows may refuse storage. The game works without it.
    }
  },
};


/** The title, and the pages that open from it. */
const isMenu = (screen: Screen): boolean => screen === 'title' || screen === 'pick' || screen === 'how' || screen === 'settings' || screen === 'drills';

/** What the camera shows behind each page. */
const SHOTS: Record<Screen, Shot> = {
  title: 'title', pick: 'pick', how: 'title', settings: 'title', playing: 'play', paused: 'pause', results: 'results', numbers: 'title', drills: 'title', drilled: 'row',
};

/** Seconds of rest on the title before the next neighbor is built, so that their page opens at once. */
const REST = 0.7;

/** Runs the screens, the clock and the game, and hands each frame to the graphics and sound. */
export class App {
  private readonly stage: Stage;
  private readonly sound: Sound;
  private readonly keyboard: Keyboard;
  private readonly touch: Touch;
  private readonly guarding = new Guarding(0);
  private readonly rebounding = new Rebounding(0);
  private readonly ui: Ui;
  private readonly timingHelp = new TimingHelp(stored.read('timing-help'));
  /** Everybody you have ever beaten, at any level. Names this version does not know are kept. */
  private readonly beaten = new Set((stored.read('beaten') ?? '').split(',').filter(Boolean));
  private readonly backButton = new BackButton(() => this.back());

  /** Called whenever the title comes up again: the one moment when nothing of a game can be lost. */
  onTitle: () => void = () => {};

  private screen: Screen = 'title';
  private person: PersonId;
  /** How hard they play. It stays the same when you pick somebody else. */
  private level: Level;
  /** Who is on the court now: the neighbor you picked, or the practice bot. */
  private rival: Rival;
  /** The part of practice that is on, or null in every other game. */
  private drill: Drill | null = null;
  /** What is played for: see GAMES. */
  private chosen: GameName;
  private game: Game;
  private views: ViewBuffer;
  private opponent: Opponent;
  private firstBall: PlayerId = 0;

  private readonly mine = idleInput();
  private readonly nobody = idleInput();
  private readonly events: GameEvent[] = [];
  private shots = new ShotBook();
  private last = 0;
  private owed = 0;
  private slowLeft = 0;
  private overFor = 0;
  /** Seconds that the title has been up without anything being built. */
  private restFor = 0;
  /** Seconds from one picture to the next, on average over the last seconds of play. */
  private pace = 1 / 60;
  /** The first play waits until the camera has nearly arrived. */
  private opens = false;
  /** The camera is still high above the town. */
  private aloft = false;
  /** A game waits: behind the pause, or behind a page that was opened from there. */
  private waits = false;
  /** Seconds until the camera is back after a pause. Until then nobody moves. */
  private backIn = 0;

  constructor(stage: Stage, sound: Sound) {
    this.stage = stage;
    this.sound = sound;
    this.keyboard = new Keyboard(window);
    this.person = personFrom(stored.read('person'), stored.read('level'));
    this.level = levelFrom(stored.read('difficulty'), this.person);
    this.rival = this.person;
    this.chosen = gameFrom(stored.read('length'));
    sound.setOn(stored.read('sound') !== 'off');
    this.guarding.on = stored.read('guarding') !== 'off';
    this.rebounding.on = stored.read('rebounding') !== 'off';

    this.game = this.newGame(true);
    this.views = new ViewBuffer(this.game);
    this.opponent = this.newOpponent();

    this.ui = new Ui(
      {
        start: (person) => this.start(person),
        practice: () => this.start('bot'),
        drills: () => {
          this.clear();
          this.setScreen('drills');
        },
        drill: (which) => this.start('bot', which),
        pause: () => this.pause(),
        resume: () => this.resume(),
        restart: () => this.start(this.rival, this.drill),
        quit: () => this.toTitle(),
        pick: () => this.setScreen('pick'),
        how: () => this.setScreen('how'),
        settings: () => this.setScreen('settings'),
        leave: () => this.leave(),
        numbers: (open) => this.setScreen(open ? 'numbers' : 'results'),
        score: () => (this.waits ? this.howItStands() : null),
        frame: (frame) => this.stage.frameTitle(frame),
        chooseGame: (name) => {
          this.chosen = name;
          stored.write('length', name);
          // The game that waits on the title was made for the kind before.
          this.game = this.newGame(true);
          this.views = new ViewBuffer(this.game);
        },
        rematch: () => {
          // Whoever lost starts with the ball.
          this.firstBall = this.game.winner === 0 ? 1 : 0;
          this.start(this.rival);
        },
        choose: (person) => this.choose(person),
        chooseLevel: (level) => {
          this.level = level;
          stored.write('difficulty', level);
        },
        slideGames: (to, held) => this.stage.slideGames(to, held),
        toggle: (which) => {
          if (which === 'sound') {
            this.sound.unlock();
            this.sound.setOn(!this.sound.on);
          } else {
            this[which].on = !this[which].on;
          }
          const { on } = this[which];
          stored.write(which, on ? 'on' : 'off');
          return on;
        },
      },
      { person: this.person, level: this.level, game: this.chosen },
    );
    this.ui.showSwitch('sound', sound.on);
    this.ui.showSwitch('guarding', this.guarding.on);
    this.ui.showSwitch('rebounding', this.rebounding.on);
    const pad = byId('pad');
    this.touch = new Touch(pad, (button) => this.ui.centerOf(button));
    this.watchControls(pad);

    window.addEventListener('resize', () => this.resize());
    window.addEventListener('keydown', (e) => {
      // These sit next to the game keys and would move the keyboard from the page to the browser.
      if (this.screen === 'playing' && (e.code === 'Tab' || e.code === 'AltLeft')) e.preventDefault();
      if (e.code !== 'Escape' || this.screen === 'title' || this.screen === 'results') return;
      // Together with Shift, the sprint key, it would open Chrome's task manager.
      e.preventDefault();
      if (e.repeat) return;
      if (this.screen === 'playing') this.pause();
      else if (this.screen === 'paused') this.resume();
      else this.back();
    });
    window.addEventListener('contextmenu', (e) => {
      // While that menu is open, the page does not hear when a key is let go.
      if (this.screen === 'playing') e.preventDefault();
    });
    window.addEventListener('blur', () => this.pause());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
    });

    this.showBeaten();
    this.resize();
    this.toTitle();
    this.last = performance.now();
    requestAnimationFrame((now) => this.frame(now));
  }

  /** For tests and tools: the running game and which screen is up. */
  get state(): { game: Game; screen: Screen; person: PersonId } {
    return { game: this.game, screen: this.screen, person: this.person };
  }

  /** Phones start with the touch controls. After that, whatever was used last decides. */
  private watchControls(pad: HTMLElement): void {
    // Not asked about hovering: some phones claim they can.
    const thumbs = window.matchMedia('(pointer: coarse)');
    this.ui.showControls(thumbs.matches ? 'touch' : 'keys');
    let touched = false;
    window.addEventListener('pointerdown', (e) => {
      touched = e.pointerType === 'touch';
      if (this.screen === 'playing') this.stage.hurry();
      if (touched && this.screen === 'playing') this.ui.showControls('touch');
    }, true);
    // In a menu only after the tap: the help changes its height, and the buttons would move away under the finger.
    window.addEventListener('click', () => {
      if (touched) this.ui.showControls('touch');
    }, true);
    window.addEventListener('keydown', (e) => {
      touched = false;
      if (this.screen === 'playing' && !e.repeat) this.stage.hurry();
      this.ui.showControls('keys');
    }, true);
    // Otherwise holding a button selects text, and a quick second tap zooms in.
    pad.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    for (const type of ['touchstart', 'touchend', 'touchcancel'] as const) {
      pad.addEventListener(type, (e) => {
        this.touch.onGlass([...e.touches].filter((t) => pad.contains(t.target as Node)), whenItHappened(e));
      });
    }
  }

  private newGame(waitForStart: boolean): Game {
    this.shots = new ShotBook();
    const { drill } = this;
    return new Game({
      seed: Math.floor(Math.random() * 2 ** 31),
      firstBall: this.firstBall,
      handles: ['calm', OPPONENT[this.rival].handle],
      prizes: [PRIZES.you, PRIZES[this.rival]],
      bodies: [BODIES.you, BODIES[this.rival]],
      rules: this.rival === 'bot' ? practiceRules(this.chosen) : rulesOf(this.chosen),
      waitForStart,
      ...(drill && { round: { part: drill, tries: PRACTICE.tries, placeFor: (done: readonly Try[]) => placeFor(done, drill) } }),
    });
  }

  private newOpponent(): Opponent {
    this.dress();
    const how = this.rival === 'bot' ? 'bot' : tuningOf(this.rival, this.level);
    return new Opponent(1, how, Math.floor(Math.random() * 2 ** 31));
  }

  /** Puts the chosen opponent's body and way with the ball on whoever stands on the other side. */
  private dress(): void {
    const p = this.game.players[1];
    p.handle = OPPONENT[this.rival].handle;
    p.prize = PRIZES[this.rival];
    p.body = BODIES[this.rival];
  }

  private resize(): void {
    this.stage.resize(window.innerWidth, window.innerHeight);
    this.ui.resize();
    if (!this.touch.stick) this.ui.restStick();
  }

  private choose(person: PersonId): void {
    this.person = person;
    this.rival = person;
    stored.write('person', person);
    stored.write('difficulty', this.level);
    this.dress();
    this.stage.setOpponent(person);
  }

  /** Returns how many seconds the camera needs to get there. To a new game it can come down from the sky, on the long way or on the short one. */
  private setScreen(screen: Screen, sky: 'long' | 'short' | null = null): number {
    this.screen = screen;
    this.ui.show(screen);
    if (screen === 'title') this.backButton.release();
    else if (screen === 'playing' || isMenu(screen)) this.backButton.hold();
    if (sky) this.stage.comeDown(sky === 'short');
    else this.stage.setShot(SHOTS[screen]);
    this.aloft = this.isAloft();
    this.hearControls();
    return this.stage.arrivesIn;
  }

  /** Nothing stands on the glass until the yard is near, and no press counts: a touch up there only cuts the way short. */
  private hearControls(): void {
    const on = this.screen === 'playing' && !this.aloft;
    this.keyboard.setEnabled(on);
    this.touch.setEnabled(on);
    document.body.toggleAttribute('data-aloft', this.aloft);
  }

  private isAloft(): boolean {
    return this.stage.flies && this.stage.arrivesIn > RULES.checkMinTime;
  }

  private start(rival: Rival, drill: Drill | null = null): void {
    this.sound.unlock();
    this.drill = drill;
    const fromTitle = isMenu(this.screen);
    this.waits = false;
    this.backIn = 0;
    if (rival === 'bot') {
      this.rival = rival;
      this.firstBall = 0;
      this.stage.setOpponent(rival);
    } else this.choose(rival);
    // From the title the players are already on their marks, so play grows out of that picture.
    if (!fromTitle || rival === 'bot' || this.game.phase !== 'check' || this.game.offense !== this.firstBall) {
      this.game = this.newGame(true);
      this.views = new ViewBuffer(this.game);
    }
    this.opponent = this.newOpponent();
    this.events.length = 0;
    this.slowLeft = 0;
    this.overFor = 0;
    this.owed = 0;
    this.pace = 1 / 60;
    // In a round every circle becomes a mark of the row, so there it never fades.
    const circle = drill ? 1 : rival === 'bot' ? this.timingHelp.strength : 0;
    this.ui.newGame(rival, circle > 0, drill);
    this.stage.showTimingHelp(circle);
    // Practice stays on the ground: nobody wants to wait for the next try.
    this.setScreen('playing', rival === 'bot' ? null : fromTitle ? 'long' : 'short');
    this.opens = this.stage.arrivesIn > RULES.checkMinTime;
    if (!this.opens) this.game.begin();
  }

  private pause(): void {
    if (this.screen !== 'playing' || this.game.phase === 'over') return;
    this.ui.showPace(1 / this.pace, this.stage.sharpness);
    this.waits = true;
    this.setScreen('paused');
  }

  private resume(): void {
    if (!this.waits) return;
    this.sound.unlock();
    this.last = performance.now();
    this.owed = 0;
    this.waits = false;
    this.backIn = this.setScreen('playing');
  }

  /** From How to play and the settings: back to the game that waits, or to the title. */
  private leave(): void {
    if (this.waits) this.setScreen('paused');
    else this.toTitle();
  }

  private howItStands(): string {
    const { round, score } = this.game;
    if (round) return `${round.part === 'dribbling' ? 'Try' : 'Shot'} ${round.tries.length} of ${round.total}`;
    if (this.rival === 'bot') return 'Practice';
    const [mine, theirs] = score;
    return `You ${mine}, ${PEOPLE[this.person].name} ${theirs}`;
  }

  private toTitle(): void {
    this.clear();
    this.setScreen('title');
    this.onTitle();
  }

  /** Nothing is left of the last game, and the next one waits for somebody to begin it. */
  private clear(): void {
    this.waits = false;
    this.drill = null;
    this.backIn = 0;
    this.firstBall = 0;
    if (this.rival !== this.person) {
      this.rival = this.person;
      this.stage.setOpponent(this.person);
    }
    this.game = this.newGame(true);
    this.views = new ViewBuffer(this.game);
    this.opponent = this.newOpponent();
    this.events.length = 0;
    this.slowLeft = 0;
    this.opens = false;
    this.owed = 0;
    this.stage.setOpponent(this.person);
  }

  /** Back pauses a running game. From a menu it goes to the title, and from there it leaves. */
  private back(): void {
    if (this.screen === 'playing') this.pause();
    else if (this.screen === 'numbers') this.setScreen('results');
    else if (this.screen === 'drilled') {
      this.clear();
      this.setScreen('drills');
    }
    else if (this.waits && this.screen !== 'paused') this.leave();
    else if (this.screen !== 'title') this.toTitle();
  }

  private finish(): void {
    const { game } = this;
    if (game.round) {
      this.ui.showRound(game.round);
      this.setScreen('drilled');
      return;
    }
    const card = PEOPLE[this.person];
    this.ui.showResults({
      won: game.winner === 0,
      score: [game.score[0], game.score[1]],
      stats: game.stats,
      shots: this.shots.all,
      opponent: card.name,
      level: LEVEL_NAMES[this.level],
    });
    this.setScreen('results');
  }

  private frame(now: number): void {
    requestAnimationFrame((next) => this.frame(next));
    const dt = Math.min(LONGEST_FRAME, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (this.screen === 'playing') this.pace += (dt - this.pace) * (1 - Math.exp(-dt / PACE_MEMORY));

    this.backIn = Math.max(0, this.backIn - dt);
    let speed = this.waits || this.backIn > 0 ? 0 : 1;
    if (speed > 0 && this.slowLeft > 0) {
      this.slowLeft -= dt;
      speed *= FEEL.winSlowMotion;
    }
    if (speed > 0) this.advance(now, dt, speed);

    const view = this.views.sample(this.owed / STEP);
    this.ui.update(view, this.events, speed > 0 ? dt : 0, this.touch, this.rebounding.active);
    this.learnTiming();
    const call = this.ui.takeCall();
    if (call) this.stage.say(call);
    this.stage.render(view, this.events, dt, dt * speed);
    if (this.aloft && !this.isAloft()) {
      this.aloft = false;
      this.hearControls();
    }
    this.sound.update(view, this.events, this.stage.steps, dt, this.waits ? 'paused' : isMenu(this.screen) ? 'title' : this.screen);
    this.prepare(dt);
    this.events.length = 0;

    if (this.screen === 'playing' && this.game.phase === 'over') {
      if (this.overFor === 0) this.keepWin();
      this.overFor += dt;
      if (this.overFor >= FEEL.resultsDelay) this.finish();
    }
  }

  /** While nothing moves on the title, it gets everybody ready, one at a time. */
  private prepare(dt: number): void {
    this.restFor = this.screen === 'title' ? this.restFor + dt : 0;
    if (this.restFor < REST) return;
    this.restFor = NEIGHBORS.some((each) => this.stage.prepare(each)) ? 0 : -Infinity;
  }

  /** Once you have beaten somebody, their painting stays beside the court. */
  private keepWin(): void {
    if (this.rival === 'bot' || this.game.winner !== 0) return;
    this.beaten.add(this.rival);
    stored.write('beaten', [...this.beaten].join(','));
    this.showBeaten();
  }

  private showBeaten(): void {
    this.stage.showBeaten([...this.beaten]);
    this.ui.showBeaten(NEIGHBORS.filter((each) => this.beaten.has(each)).length);
  }

  /** In practice every shot of yours makes the circle for the timing fainter or clearer. */
  private learnTiming(): void {
    if (this.rival !== 'bot' || this.drill) return;
    for (const e of this.events) {
      if (e.type !== 'shot' || e.player !== 0 || !hasTiming(e.shot)) continue;
      this.timingHelp.saw(noteOf(e.shot));
      stored.write('timing-help', String(this.timingHelp.strength));
      this.stage.showTimingHelp(this.timingHelp.strength);
    }
  }

  /** What keys and thumbs want at a moment in time. */
  private readControls(time: number): PlayerInput {
    const { cameraYaw } = this.stage;
    this.keyboard.advanceTo(time);
    this.touch.advanceTo(time, this.game.ball.owner === 0);
    this.keyboard.read(cameraYaw, this.mine);
    this.touch.addTo(cameraYaw, this.mine);
    // Only one button counts there, and you are walked to your place.
    if (this.drill) return this.mine;
    this.guarding.help(this.game, this.mine);
    this.rebounding.help(this.game, this.mine);
    return this.mine;
  }

  private advance(now: number, dt: number, speed: number): void {
    if (this.opens && this.screen === 'playing' && this.stage.arrivesIn <= RULES.checkMinTime) {
      this.opens = false;
      this.game.begin();
    }
    this.owed += dt * speed;
    while (this.owed >= STEP) {
      const playing = this.screen === 'playing';
      const mine = playing ? this.readControls(now - (this.owed / speed) * 1000) : this.nobody;
      this.game.step([mine, this.opponent.update(this.game)]);
      this.views.capture(this.game);
      for (const e of this.game.events) {
        this.events.push(e);
        this.shots.see(e, this.game.players);
        if (e.type === 'score' && this.game.winner !== null) this.slowLeft = FEEL.winSlowTime;
      }
      this.owed -= STEP;
    }
  }
}
