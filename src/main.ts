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

const canvas = document.querySelector<HTMLCanvasElement>('#court')!;
app = new App(new Scene(canvas), new CourtSound());
app.onTitle = () => {
  updates?.look();
  updates?.apply();
};

// Lets tests and curious players look at the running game.
Object.assign(window, { elevenFloors: app });
