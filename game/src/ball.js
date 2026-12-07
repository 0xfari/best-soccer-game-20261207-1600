// Ball physics. One job: move a free ball, bounce it off posts and lines,
// and report goals and dead balls. A ball owned by a player is dribbled by players.js.
import { PITCH, GOAL, BALL_R, PITCH_CX, PITCH_CY } from './config.js';

export function makeBall() {
  return {
    x: PITCH_CX, y: PITCH_CY, vx: 0, vy: 0, r: BALL_R,
    owner: null, lastTouch: 'home', passTarget: null, spin: 0,
  };
}

function postBounce(ball, px, py) {
  const dx = ball.x - px;
  const dy = ball.y - py;
  const d2 = dx * dx + dy * dy;
  const min = ball.r + GOAL.postR;
  if (d2 > 0.01 && d2 < min * min) {
    const d = Math.sqrt(d2);
    const nx = dx / d;
    const ny = dy / d;
    const dot = ball.vx * nx + ball.vy * ny;
    if (dot < 0) {
      ball.vx -= 2 * dot * nx;
      ball.vy -= 2 * dot * ny;
      ball.vx *= 0.82;
      ball.vy *= 0.82;
    }
    ball.x = px + nx * min;
    ball.y = py + ny * min;
  }
}

// Moves a free ball. Returns null, {type:'goal', team} or
// {type:'dead', kind, x, y, team} where team takes the restart.
export function updateBall(ball, dt) {
  if (ball.owner) return null;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const fr = Math.exp(-0.9 * dt);
  ball.vx *= fr;
  ball.vy *= fr;
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;

  const top = PITCH.y;
  const bot = PITCH.y + PITCH.h;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.w;
  const mouthTop = PITCH_CY - GOAL.mouth / 2;
  const mouthBot = PITCH_CY + GOAL.mouth / 2;

  // A ball fully past the line inside the mouth is a goal.
  if (ball.x < left - 4 && ball.y > mouthTop + 4 && ball.y < mouthBot - 4) {
    return { type: 'goal', team: 'away' };
  }
  if (ball.x > right + 4 && ball.y > mouthTop + 4 && ball.y < mouthBot - 4) {
    return { type: 'goal', team: 'home' };
  }

  postBounce(ball, left, mouthTop);
  postBounce(ball, left, mouthBot);
  postBounce(ball, right, mouthTop);
  postBounce(ball, right, mouthBot);

  // Touchlines: throw-in to the team that did not touch it last.
  if (ball.y - ball.r < top) {
    return {
      type: 'dead', kind: 'throwin',
      x: Math.min(Math.max(ball.x, left + 30), right - 30), y: top + 26,
      team: ball.lastTouch === 'home' ? 'away' : 'home',
    };
  }
  if (ball.y + ball.r > bot) {
    return {
      type: 'dead', kind: 'throwin',
      x: Math.min(Math.max(ball.x, left + 30), right - 30), y: bot - 26,
      team: ball.lastTouch === 'home' ? 'away' : 'home',
    };
  }

  // Goal lines outside the mouth: corner if a defender touched it last,
  // goal kick if an attacker did. Home attacks right, away attacks left.
  if (ball.x - ball.r < left) {
    const corner = ball.lastTouch === 'home';
    return {
      type: 'dead', kind: corner ? 'corner' : 'goalkick',
      x: corner ? left + 14 : left + 90,
      y: corner ? (ball.y < PITCH_CY ? top + 14 : bot - 14) : PITCH_CY + (ball.y < PITCH_CY ? -90 : 90),
      team: corner ? 'away' : 'home',
    };
  }
  if (ball.x + ball.r > right) {
    const corner = ball.lastTouch === 'away';
    return {
      type: 'dead', kind: corner ? 'corner' : 'goalkick',
      x: corner ? right - 14 : right - 90,
      y: corner ? (ball.y < PITCH_CY ? top + 14 : bot - 14) : PITCH_CY + (ball.y < PITCH_CY ? -90 : 90),
      team: corner ? 'home' : 'away',
    };
  }
  return null;
}
