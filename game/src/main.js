// Harbour City Cup — entry point. Wires input, match, crowd, sound and the
// renderer together and runs the frame loop. `?scene=` stages a preset state
// for screenshots: kickoff, attack, goal or end.
import { Crowd } from './crowd.js';
import { Sfx } from './audio.js';
import { Input } from './input.js';
import { Match } from './match.js';
import { draw } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const match = new Match();
const crowd = new Crowd();
const sfx = new Sfx();
const input = new Input(canvas);

const params = new URLSearchParams(window.location.search);
const scene = params.get('scene');
if (scene) match.setScene(scene);

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;

  const vec = input.vector();
  const clicked = input.consumeClick();
  const anyKey = input.pressed.size > 0;

  // A frozen scene (attack staging) wakes on the first key or click.
  if (match.frozen && (anyKey || clicked)) match.frozen = false;
  if (anyKey || clicked) sfx.ensure();

  const ctrl = {
    mx: vec.touch ? 0 : vec.x,
    my: vec.touch ? 0 : vec.y,
    touch: vec.touch,
    tx: vec.touch ? vec.tx : 0,
    ty: vec.touch ? vec.ty : 0,
    sprint: input.sprinting(),
    pass: input.consume('Space') || (match.state === 'play' && clicked),
    shoot: input.consume('KeyF') || input.consumeRightClick(),
    kickoff: input.consume('Enter') || (match.state === 'kickoff' && clicked),
    pause: input.consume('KeyP'),
    restart: input.consume('KeyR'),
    mute: input.consume('KeyM'),
  };

  match.update(dt, ctrl, sfx, crowd);
  crowd.update(dt);
  draw(ctx, match, crowd);
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
