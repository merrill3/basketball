import { App } from './app.ts';
import { CourtSound } from './audio/court-sound.ts';
import { Updates } from './offline.ts';
import { Scene } from './render/scene.ts';
import { byId } from './ui/dom.ts';
import { offerInstall } from './ui/install.ts';
import './ui/style.css';

let app: App | null = null;

// Before the game: if a version ever fails to start, the next one must still get through.
// The development server always has the latest files, and must not be hidden behind a copy.
const updates = import.meta.env.PROD ? new Updates(() => !app || app.state.screen === 'title') : null;
offerInstall(byId('install'));

/** Some phones and browsers have no 3D, or none left when too much is open. */
function yard(): Scene | null {
  try {
    return new Scene(document.querySelector<HTMLCanvasElement>('#court')!);
  } catch {
    byId('cannot-draw').hidden = false;
    return null;
  }
}

const scene = yard();
if (scene) {
  app = new App(scene, new CourtSound());
  app.onTitle = () => {
    updates?.look();
    updates?.apply();
  };
}

// Lets tests and curious players look at the running game.
Object.assign(window, { elevenFloors: app });
