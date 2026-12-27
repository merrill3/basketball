import { App } from './app.ts';
import { CourtSound } from './audio/court-sound.ts';
import { Scene } from './render/scene.ts';
import './ui/style.css';

const canvas = document.querySelector<HTMLCanvasElement>('#court')!;
const app = new App(new Scene(canvas), new CourtSound());

// Lets tests and curious players look at the running game.
Object.assign(window, { elevenFloors: app });
