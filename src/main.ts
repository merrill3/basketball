import { App } from './app.ts';
import { Silence } from './audio/silence.ts';
import { Greybox } from './render/greybox.ts';
import './ui/style.css';

const canvas = document.querySelector<HTMLCanvasElement>('#court')!;
const app = new App(new Greybox(canvas), new Silence());

// Lets tests and curious players look at the running game.
Object.assign(window, { elevenFloors: app });
