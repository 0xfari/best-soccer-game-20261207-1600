// Players: squad construction, movement, stamina, and the AI that runs the
// four outfielders you do not control plus both goalkeepers.
// Home (Harbour City, blue) attacks the right-hand goal; away (Northgate,
// red) attacks the left. Formations are written as anchors; players drift
// from them toward the ball, the carrier, or a run.
import { CFG, angleTo, clamp, dist, norm } from './config.js';

let NEXT_ID = 1;

export class Player {
  constructor(team, role, num, x, y) {
    this.id = NEXT_ID++;
    this.team = team; // 'home' | 'away'
    this.role = role; // 'GK' | 'DF' | 'MF' | 'FW'
    this.num = num;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.face = team === 'home' ? 0 : Math.PI;
    this.anchorX = x;
    this.anchorY = y;
    this.stamina = 100;
    this.stealCd = 0;
    this.speed = role === 'GK' ? CFG.keeperSpeed : CFG.walkSpeed;
  }

  /** Which goal this player attacks: +1 means the right-hand goal. */
  attackDir() {
    return this.team === 'home' ? 1 : -1;
  }

  ownGoalX() {
    return this.team === 'home' ? 0 : CFG.pitch.w;
  }

  oppGoalX() {
    return this.team === 'home' ? CFG.pitch.w : 0;
  }

  /** Accelerate toward a target point at up to `speed`, with a soft stop. */
  moveToward(tx, ty, speed, dt) {
    const d = dist(this.x, this.y, tx, ty);
    if (d < 4) {
      this.vx *= Math.pow(0.001, dt);
      this.vy *= Math.pow(0.001, dt);
    } else {
      const [nx, ny] = norm(tx - this.x, ty - this.y);
      const accel = 1400;
      this.vx += nx * accel * dt;
      this.vy += ny * accel * dt;
      const sp = Math.hypot(this.vx, this.vy);
      if (sp > speed) {
        this.vx = (this.vx / sp) * speed;
        this.vy = (this.vy / sp) * speed;
      }
    }
    this.x = clamp(this.x + this.vx * dt, CFG.playerR, CFG.pitch.w - CFG.playerR);
    this.y = clamp(this.y + this.vy * dt, CFG.playerR, CFG.pitch.h - CFG.playerR);
    if (Math.hypot(this.vx, this.vy) > 12) this.face = Math.atan2(this.vy, this.vx);
    if (this.stealCd > 0) this.stealCd -= dt;
  }

  /** Direct velocity control for the human player (keys give a direction). */
  moveDir(dx, dy, sprint, dt) {
    const wantSprint = sprint && this.stamina > 8 && (dx !== 0 || dy !== 0);
    if (wantSprint) this.stamina = Math.max(0, this.stamina - 26 * dt);
    else this.stamina = Math.min(100, this.stamina + 15 * dt);
    const mult = wantSprint ? CFG.sprintMult : 1;
    const speed = this.speed * mult;
    const target_vx = dx * speed;
    const target_vy = dy * speed;
    const k = 1 - Math.pow(0.0001, dt);
    this.vx += (target_vx - this.vx) * k;
    this.vy += (target_vy - this.vy) * k;
    this.x = clamp(this.x + this.vx * dt, CFG.playerR, CFG.pitch.w - CFG.playerR);
    this.y = clamp(this.y + this.vy * dt, CFG.playerR, CFG.pitch.h - CFG.playerR);
    if (dx !== 0 || dy !== 0) this.face = Math.atan2(dy, dx);
    if (this.stealCd > 0) this.stealCd -= dt;
  }
}

function squad(team) {
  const W = CFG.pitch.w;
  const H = CFG.pitch.h;
  const mid = H / 2;
  if (team === 'home') {
    return [
      new Player('home', 'GK', 1, 44, mid),
      new Player('home', 'DF', 2, 250, 150),
      new Player('home', 'DF', 3, 250, 390),
      new Player('home', 'MF', 8, 430, mid),
      new Player('home', 'FW', 9, 560, mid),
    ];
  }
  return [
    new Player('away', 'GK', 1, W - 44, mid),
    new Player('away', 'DF', 2, W - 250, 150),
    new Player('away', 'DF', 3, W - 250, 390),
    new Player('away', 'MF', 8, W - 430, mid),
    new Player('away', 'FW', 9, W - 560, mid),
  ];
}

export function createSquads() {
  return { home: squad('home'), away: squad('away') };
}

/** Everyone back to formation; the kickoff team's forward stands by the ball. */
export function resetPositions(home, away, kickoffTeam) {
  const all = [...home, ...away];
  for (const p of all) {
    p.x = p.anchorX;
    p.y = p.anchorY;
    p.vx = 0;
    p.vy = 0;
    p.face = p.team === 'home' ? 0 : Math.PI;
    p.stealCd = 0;
  }
  const fw = (kickoffTeam === 'home' ? home : away).find((p) => p.role === 'FW');
  fw.x = CFG.pitch.w / 2 - fw.attackDir() * 26;
  fw.y = CFG.pitch.h / 2;
  return fw;
}

/** Nearest player of `team` to a point, optionally excluding one player. */
export function nearestTo(team, x, y, exclude = null) {
  let best = null;
  let bestD = Infinity;
  for (const p of team) {
    if (p === exclude) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Goalkeeper: hug the line, track the ball's height, rush a slow loose ball. */
export function updateKeeper(p, ball, dt) {
  const goalX = p.ownGoalX();
  const lineX = goalX === 0 ? 34 : CFG.pitch.w - 34;
  const mouth = CFG.goal.mouth / 2;
  const ballNear = ball.free && dist(p.x, p.y, ball.x, ball.y) < 120 && ball.speed() < 240;
  if (ballNear) {
    p.moveToward(ball.x, ball.y, p.speed * 1.15, dt);
    return 'chase';
  }
  const ty = clamp(ball.y, CFG.pitch.h / 2 - mouth + 10, CFG.pitch.h / 2 + mouth - 10);
  // Step off the line a little when the ball is far up the pitch.
  const ballDist = Math.abs(ball.x - goalX);
  const tx = lineX + (goalX === 0 ? 1 : -1) * clamp(70 - ballDist * 0.12, 0, 46);
  p.moveToward(tx, ty, p.speed, dt);
  return 'hold';
}

/**
 * Outfield AI for one player. `world` carries the ball, both squads and the
 * match state the brain needs: { ball, home, away, controlled }.
 * Returns a string describing what the player did, for debugging.
 */
export function updateOutfieldAI(p, world, dt) {
  const { ball } = world;
  const mates = p.team === 'home' ? world.home : world.away;
  const foes = p.team === 'home' ? world.away : world.home;
  const carrier = ball.carrier;

  // --- I have the ball: dribble upfield, shoot in range, pass if pressed.
  if (carrier === p) {
    const goalY = CFG.pitch.h / 2;
    const goalX = p.oppGoalX();
    const dGoal = dist(p.x, p.y, goalX, goalY);
    const nearestFoe = nearestTo(foes, p.x, p.y);
    const pressed = nearestFoe && dist(nearestFoe.x, nearestFoe.y, p.x, p.y) < 46;
    if (dGoal < 250 && Math.abs(p.y - goalY) < 150) {
      doShoot(ball, p, world);
      return 'shoot';
    }
    if (pressed) {
      const target = choosePassTarget(p, mates);
      if (target) {
        doPass(ball, p, target);
        return 'pass';
      }
    }
    // Dribble toward goal, veering away from the nearest defender.
    let tx = goalX;
    let ty = goalY + (p.y < goalY ? -40 : 40) * 0.4;
    if (nearestFoe) {
      const away = angleTo(nearestFoe.x, nearestFoe.y, p.x, p.y);
      tx = p.x + Math.cos(away) * 60 + p.attackDir() * 120;
      ty = p.y + Math.sin(away) * 60;
    }
    p.moveToward(clamp(tx, 20, CFG.pitch.w - 20), clamp(ty, 20, CFG.pitch.h - 20), p.speed * CFG.dribbleMult, dt);
    return 'dribble';
  }

  // --- Loose ball: the closest mate chases, the rest hold shape.
  if (ball.free) {
    const chaser = nearestTo(mates, ball.x, ball.y);
    if (chaser === p) {
      p.moveToward(ball.x, ball.y, p.speed * 1.05, dt);
      return 'chase';
    }
    return driftToAnchor(p, ball, dt);
  }

  // --- Opponent has it: two nearest press, the rest fall back.
  if (carrier && carrier.team !== p.team) {
    const sorted = [...mates].sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
    if (sorted[0] === p || sorted[1] === p) {
      p.moveToward(carrier.x, carrier.y, p.speed * 1.08, dt);
      return 'press';
    }
    return driftToAnchor(p, ball, dt, -0.35);
  }

  // --- A mate has it: push up, forwards make runs beyond the ball.
  const push = p.role === 'FW' ? 90 : p.role === 'MF' ? 45 : 10;
  const tx = clamp(p.anchorX + p.attackDir() * push + (ball.x - CFG.pitch.w / 2) * 0.18, 20, CFG.pitch.w - 20);
  const ty = clamp(p.anchorY + (ball.y - CFG.pitch.h / 2) * 0.3, 20, CFG.pitch.h - 20);
  p.moveToward(tx, ty, p.speed * 0.9, dt);
  return 'support';
}

/** Hold formation, shifted a little toward the ball. `lean` scales the shift. */
function driftToAnchor(p, ball, dt, lean = 0.3) {
  const tx = clamp(p.anchorX + (ball.x - CFG.pitch.w / 2) * lean * 0.5, 20, CFG.pitch.w - 20);
  const ty = clamp(p.anchorY + (ball.y - CFG.pitch.h / 2) * lean * 0.5, 20, CFG.pitch.h - 20);
  p.moveToward(tx, ty, p.speed * 0.9, dt);
  return 'shape';
}

/** Pick the teammate furthest upfield who is roughly ahead of the carrier. */
export function choosePassTarget(carrier, mates) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === carrier || m.role === 'GK') continue;
    const forward = (m.x - carrier.x) * carrier.attackDir();
    const d = dist(carrier.x, carrier.y, m.x, m.y);
    if (d < 40 || d > 420) continue;
    const align = Math.cos(angleTo(carrier.x, carrier.y, m.x, m.y) - carrier.face);
    const score = forward * 1.4 + align * 90 - Math.abs(d - 220) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

export function doPass(ball, carrier, target) {
  const lead = 26;
  const tx = target.x + target.vx * 0.12 + Math.cos(target.face) * lead * 0.3;
  const ty = target.y + target.vy * 0.12;
  ball.lastTouch = carrier.team;
  ball.kick(angleTo(carrier.x, carrier.y, tx, ty), CFG.passSpeed);
  carrier.face = angleTo(carrier.x, carrier.y, tx, ty);
}

export function doShoot(ball, carrier, world) {
  const goalX = carrier.oppGoalX();
  const goalY = CFG.pitch.h / 2;
  const keeper = (carrier.team === 'home' ? world.away : world.home).find((p) => p.role === 'GK');
  // Aim at the post farther from the keeper, with a little error.
  const farPost = keeper.y > goalY ? goalY - CFG.goal.mouth / 2 + 16 : goalY + CFG.goal.mouth / 2 - 16;
  const aimY = clamp(farPost + (Math.random() - 0.5) * 26, goalY - CFG.goal.mouth / 2 + 10, goalY + CFG.goal.mouth / 2 - 10);
  ball.lastTouch = carrier.team;
  ball.kick(angleTo(carrier.x, carrier.y, goalX, aimY), CFG.shootSpeed);
  carrier.face = angleTo(carrier.x, carrier.y, goalX, aimY);
  if (world.shots) world.shots[carrier.team] = (world.shots[carrier.team] || 0) + 1;
}
