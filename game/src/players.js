// Players. One job: teams, movement, AI, tackling, passing, shooting, stamina.
// Home (blue, the player) defends the left goal and attacks right.
// Away (red, AI) defends right and attacks left.
import { PITCH, PITCH_CX, PITCH_CY, GOAL, SPEEDS, PLAYER_R } from './config.js';

const ROLES = ['GK', 'DF', 'DF', 'MF', 'FW'];

function formation(team) {
  const dir = team === 'home' ? 1 : -1;
  const gx = team === 'home' ? PITCH.x + 30 : PITCH.x + PITCH.w - 30;
  return [
    { x: gx, y: PITCH_CY },
    { x: PITCH_CX - 330 * dir, y: PITCH_CY - 130 },
    { x: PITCH_CX - 330 * dir, y: PITCH_CY + 130 },
    { x: PITCH_CX - 90 * dir, y: PITCH_CY - 90 },
    { x: PITCH_CX + 130 * dir, y: PITCH_CY },
  ];
}

export function makeTeam(team) {
  const spots = formation(team);
  return spots.map((s, i) => ({
    team, role: ROLES[i], num: i + 1,
    x: s.x, y: s.y, hx: s.x, hy: s.y,
    vx: 0, vy: 0, faceX: team === 'home' ? 1 : -1, faceY: 0,
    stamina: 100, kickCd: 0, trapCd: 0, tackleCd: 0, deflectCd: 0, slowT: 0,
  }));
}

export function resetPositions(home, away, ball, kickoffTeam) {
  for (const p of [...home, ...away]) {
    p.x = p.hx;
    p.y = p.hy;
    p.vx = 0;
    p.vy = 0;
    p.stamina = 100;
    p.kickCd = 0;
    p.trapCd = 0;
    p.tackleCd = 0;
    p.deflectCd = 0;
    p.slowT = 0;
    p.faceX = p.team === 'home' ? 1 : -1;
    p.faceY = 0;
  }
  ball.x = PITCH_CX;
  ball.y = PITCH_CY;
  ball.vx = 0;
  ball.vy = 0;
  ball.owner = null;
  ball.lastTouch = kickoffTeam;
  ball.passTarget = null;
  const takers = kickoffTeam === 'home' ? home : away;
  const fw = takers.find((p) => p.role === 'FW');
  fw.x = PITCH_CX + (kickoffTeam === 'home' ? -26 : 26);
  fw.y = PITCH_CY;
  ball.owner = fw;
}

function clampPitch(p) {
  p.x = Math.min(Math.max(p.x, PITCH.x + PLAYER_R), PITCH.x + PITCH.w - PLAYER_R);
  p.y = Math.min(Math.max(p.y, PITCH.y + PLAYER_R), PITCH.y + PITCH.h - PLAYER_R);
}

// Accelerate a player toward (tx, ty) at up to `speed`, then integrate.
function steer(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  let wantX = 0;
  let wantY = 0;
  if (d > 4) {
    wantX = (dx / d) * speed;
    wantY = (dy / d) * speed;
  }
  const k = 1 - Math.exp(-10 * dt);
  p.vx += (wantX - p.vx) * k;
  p.vy += (wantY - p.vy) * k;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (Math.hypot(p.vx, p.vy) > 30) {
    const s = Math.hypot(p.vx, p.vy);
    p.faceX = p.vx / s;
    p.faceY = p.vy / s;
  }
  clampPitch(p);
}

function goalLineX(team) {
  return team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
}

function ownGoalY(team, ball) {
  const mouthTop = PITCH_CY - GOAL.mouth / 2 + 24;
  const mouthBot = PITCH_CY + GOAL.mouth / 2 - 24;
  return Math.min(Math.max(ball.y, mouthTop), mouthBot);
}

// Goalkeeper: hold the line tracking the ball, rush out when it comes close.
function updateGk(p, ball, dt) {
  const gx = goalLineX(p.team);
  const inset = p.team === 'home' ? 34 : -34;
  const near = Math.abs(ball.x - gx) < 300;
  const loose = !ball.owner && Math.hypot(ball.vx, ball.vy) < 500;
  const towardGoal = ball.owner
    ? (p.team === 'home' ? ball.owner.faceX < 0 : ball.owner.faceX > 0)
    : (p.team === 'home' ? ball.vx < 0 : ball.vx > 0);
  if (near && (loose || towardGoal)) {
    steer(p, ball.x, ball.y, SPEEDS.gk, dt);
  } else {
    steer(p, gx + inset, ownGoalY(p.team, ball), SPEEDS.gk * 0.8, dt);
  }
  // A save: a fast ball that reaches the keeper is parried away.
  if (p.deflectCd <= 0 && !ball.owner) {
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    const speed = Math.hypot(ball.vx, ball.vy);
    if (d < 26 && speed > 200) {
      ball.vx = -ball.vx * 0.35 + (Math.random() - 0.5) * 160;
      ball.vy = (Math.random() - 0.5) * 320;
      ball.lastTouch = p.team;
      ball.passTarget = null;
      p.deflectCd = 0.8;
    }
  }
}

function nearestOutfield(team, ball, exclude) {
  let best = null;
  let bd = Infinity;
  for (const p of team) {
    if (p.role === 'GK' || p === exclude) continue;
    const d = (p.x - ball.x) ** 2 + (p.y - ball.y) ** 2;
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function pickActive(S) {
  const cur = S.active;
  const best = nearestOutfield(S.home, S.ball);
  if (!best) return;
  if (!cur) { S.active = best; return; }
  const dCur = (cur.x - S.ball.x) ** 2 + (cur.y - S.ball.y) ** 2;
  const dBest = (best.x - S.ball.x) ** 2 + (best.y - S.ball.y) ** 2;
  if (dBest < dCur - 1600) S.active = best; // 40px hysteresis so control rarely flickers
}

// One tackle attempt: a defender within reach pokes the ball loose half the time.
function tackleAttempt(S, defender) {
  const ball = S.ball;
  const carrier = ball.owner;
  if (!carrier || carrier.team === defender.team) return false;
  if (defender.tackleCd > 0) return false;
  if (Math.hypot(carrier.x - defender.x, carrier.y - defender.y) > 28) return false;
  defender.tackleCd = 1.4;
  if (Math.random() < 0.5) {
    const dx = ball.x - defender.x;
    const dy = ball.y - defender.y;
    const d = Math.hypot(dx, dy) || 1;
    ball.owner = null;
    ball.vx = (dx / d) * 300 + (Math.random() - 0.5) * 120;
    ball.vy = (dy / d) * 300 + (Math.random() - 0.5) * 120;
    ball.lastTouch = defender.team;
    ball.passTarget = null;
    carrier.slowT = 0.6;
    return true;
  }
  return false;
}

export function tryTackle(S, defender) {
  tackleAttempt(S, defender);
}

export function updatePlayers(S, dt) {
  const { ball, home, away, input } = S;
  pickActive(S);

  for (const p of [...home, ...away]) {
    p.kickCd = Math.max(0, p.kickCd - dt);
    p.trapCd = Math.max(0, p.trapCd - dt);
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    p.deflectCd = Math.max(0, p.deflectCd - dt);
    p.slowT = Math.max(0, p.slowT - dt);
  }

  // The player's active outfielder follows the keys; sprint drains stamina.
  const active = S.active;
  if (active) {
    const a = input.axis();
    const sprinting = input.sprint() && active.stamina > 15 && a.active;
    const base = ball.owner === active ? SPEEDS.dribble : SPEEDS.move;
    const speed = (sprinting ? SPEEDS.sprint : base) * (active.slowT > 0 ? 0.5 : 1);
    if (sprinting) active.stamina = Math.max(0, active.stamina - 22 * dt);
    else active.stamina = Math.min(100, active.stamina + 14 * dt);
    steer(active, active.x + a.x * 60, active.y + a.y * 60, a.active ? speed : 0, dt);
    if (!a.active) {
      active.vx *= Math.exp(-8 * dt);
      active.vy *= Math.exp(-8 * dt);
    }
  }

  // Other home players hold a shape shifted toward the ball; the nearest
  // chases a loose ball.
  for (const p of home) {
    if (p === active || p.role === 'GK') continue;
    const looseBall = !ball.owner;
    const chaser = looseBall && nearestOutfield(home, ball) === p;
    if (chaser) {
      steer(p, ball.x, ball.y, SPEEDS.move * 0.92, dt);
    } else {
      const tx = p.hx + (ball.x - PITCH_CX) * 0.22;
      const ty = p.hy + (ball.y - PITCH_CY) * 0.22;
      steer(p, tx, ty, SPEEDS.move * 0.7, dt);
    }
  }

  // Away AI: press the carrier, chase a loose ball, push up when in possession.
  const awayCarrier = ball.owner && ball.owner.team === 'away' ? ball.owner : null;
  for (const p of away) {
    if (p.role === 'GK') continue;
    if (p === awayCarrier) {
      const gx = PITCH.x;
      const gy = PITCH_CY + (Math.random() - 0.5) * 40;
      steer(p, gx, gy, SPEEDS.dribble, dt);
      continue;
    }
    const chaser = nearestOutfield(away, ball) === p;
    if (chaser) {
      steer(p, ball.x, ball.y, SPEEDS.move * 0.95, dt);
    } else if (awayCarrier) {
      steer(p, p.hx - 140, p.hy + (ball.y - PITCH_CY) * 0.2, SPEEDS.move * 0.7, dt);
    } else {
      const tx = p.hx + (ball.x - PITCH_CX) * 0.22;
      const ty = p.hy + (ball.y - PITCH_CY) * 0.22;
      steer(p, tx, ty, SPEEDS.move * 0.7, dt);
    }
  }

  // Goalkeepers.
  updateGk(home[0], ball, dt);
  updateGk(away[0], ball, dt);

  // Dribbling: the ball rides just ahead of its owner.
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + o.faceX * 24;
    ball.y = o.y + o.faceY * 24;
    ball.vx = o.vx;
    ball.vy = o.vy;
    ball.lastTouch = o.team;
  } else {
    // Trapping: a slow ball at a player's feet is controlled; a pass
    // is trapped by its target even while it is still travelling.
    const speed = Math.hypot(ball.vx, ball.vy);
    let best = null;
    let bd = Infinity;
    for (const p of [...home, ...away]) {
      if (p.trapCd > 0) continue;
      const d = Math.hypot(ball.x - p.x, ball.y - p.y);
      if (d < bd) { bd = d; best = p; }
    }
    const isTarget = ball.passTarget && bd < 34 && best === ball.passTarget;
    if (best && bd < 22 && (speed < 340 || isTarget)) {
      ball.owner = best;
      ball.vx = 0;
      ball.vy = 0;
      ball.lastTouch = best.team;
      ball.passTarget = null;
      best.trapCd = 0.5;
    }
  }

  // AI tackles: one attempt per frame, first eligible defender only.
  if (ball.owner && ball.owner.team === 'home') {
    for (const p of away) {
      if (p.role === 'GK') continue;
      if (tackleAttempt(S, p)) break;
    }
  }
}

export function tryPass(S, towardMouse) {
  const ball = S.ball;
  const carrier = ball.owner;
  if (!carrier || carrier.team !== 'home' || carrier.kickCd > 0) return;
  const mates = S.home.filter((p) => p !== carrier && p.role !== 'GK');
  let target = null;
  let bestScore = -Infinity;
  const mx = towardMouse ? S.input.mouse.x : PITCH.x + PITCH.w;
  const my = towardMouse ? S.input.mouse.y : PITCH_CY;
  const dxm = mx - carrier.x;
  const dym = my - carrier.y;
  const dm = Math.hypot(dxm, dym) || 1;
  for (const p of mates) {
    const dx = p.x - carrier.x;
    const dy = p.y - carrier.y;
    const d = Math.hypot(dx, dy) || 1;
    const align = (dx * dxm + dy * dym) / (d * dm);
    const score = align * 2 - d / 900 + (p.x > carrier.x ? 0.3 : 0);
    if (score > bestScore) { bestScore = score; target = p; }
  }
  if (!target) return;
  const leadX = target.x + target.vx * 0.25;
  const leadY = target.y + target.vy * 0.25;
  const dx = leadX - ball.x;
  const dy = leadY - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / d) * 560;
  ball.vy = (dy / d) * 560;
  ball.lastTouch = 'home';
  ball.passTarget = target;
  carrier.kickCd = 0.35;
  S.sfx.kick();
}

export function tryShoot(S, towardMouse) {
  const ball = S.ball;
  const carrier = ball.owner;
  if (!carrier || carrier.team !== 'home' || carrier.kickCd > 0) return;
  const gx = PITCH.x + PITCH.w;
  const gy = towardMouse
    ? Math.min(Math.max(S.input.mouse.y, PITCH_CY - GOAL.mouth / 2 + 10), PITCH_CY + GOAL.mouth / 2 - 10)
    : PITCH_CY + (Math.random() - 0.5) * 70;
  const dx = gx - ball.x;
  const dy = gy - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const spread = (Math.random() - 0.5) * 0.08;
  const ang = Math.atan2(dy, dx) + spread;
  ball.owner = null;
  ball.vx = Math.cos(ang) * 820;
  ball.vy = Math.sin(ang) * 820;
  ball.lastTouch = 'home';
  ball.passTarget = null;
  carrier.kickCd = 0.4;
  S.sfx.kick();
}
