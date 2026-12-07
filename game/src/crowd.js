// The crowd in the stands. One job: a ring of fans that bounces when a goal goes in.
import { PITCH } from './config.js';

let seed = 7;
function rnd() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

const SHIRTS = ['#f2f2f2', '#ffd94d', '#7fd4ff', '#ff9d7a', '#b7f0a0', '#e8a0d8', '#9aa7ff'];

export function makeCrowd() {
  const fans = [];
  const shirt = () => SHIRTS[(rnd() * SHIRTS.length) | 0];
  for (let x = 70; x <= 1210; x += 26) {
    fans.push({ x, y: 60 + rnd() * 24, c: shirt(), ph: rnd() * 6.28, sp: 2 + rnd() * 2 });
    fans.push({ x, y: 664 + rnd() * 24, c: shirt(), ph: rnd() * 6.28, sp: 2 + rnd() * 2 });
  }
  for (let y = 116; y <= 616; y += 26) {
    fans.push({ x: 22 + rnd() * 24, y, c: shirt(), ph: rnd() * 6.28, sp: 2 + rnd() * 2 });
    fans.push({ x: 1234 + rnd() * 24, y, c: shirt(), ph: rnd() * 6.28, sp: 2 + rnd() * 2 });
  }
  return { fans, excitement: 0, t: 0 };
}

export function updateCrowd(crowd, dt, excited) {
  crowd.t += dt;
  if (excited) crowd.excitement = 1;
  else crowd.excitement = Math.max(0, crowd.excitement - dt * 0.45);
}

export function drawCrowd(ctx, crowd) {
  for (const f of crowd.fans) {
    const jump = crowd.excitement > 0
      ? Math.abs(Math.sin(crowd.t * 10 + f.ph)) * 11 * crowd.excitement
      : Math.sin(crowd.t * f.sp + f.ph) * 1.2;
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.arc(f.x, f.y - jump, 5, 0, 6.2832);
    ctx.fill();
  }
}
