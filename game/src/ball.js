// The ball: a free-rolling body with exponential damping, or a body glued to a
// carrier's feet while dribbling. Boundary exits (throw-ins, corners, goals)
// are the match's job, not the ball's — the ball only integrates and slows.
import { CFG } from './config.js';

export class Ball {
  constructor() {
    this.x = CFG.pitch.w / 2;
    this.y = CFG.pitch.h / 2;
    this.vx = 0;
    this.vy = 0;
    /** 'home' | 'away' | null — who touched it last, for restarts. */
    this.lastTouch = null;
    this.free = true;
    /** Player currently dribbling, or null. */
    this.carrier = null;
    /** Short window after a steal during which nobody can trap it again. */
    this.trapDelay = 0;
  }

  reset(x = CFG.pitch.w / 2, y = CFG.pitch.h / 2) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.lastTouch = null;
    this.free = true;
    this.carrier = null;
    this.trapDelay = 0;
  }

  speed() {
    return Math.hypot(this.vx, this.vy);
  }

  kick(angle, power) {
    this.vx = Math.cos(angle) * power;
    this.vy = Math.sin(angle) * power;
    this.free = true;
    this.carrier = null;
  }

  attachTo(player) {
    this.carrier = player;
    this.free = false;
    this.vx = 0;
    this.vy = 0;
    this.lastTouch = player.team;
  }

  /** Keep the ball a boot's length ahead of whoever is dribbling it. */
  followCarrier() {
    if (!this.carrier) return;
    const p = this.carrier;
    const gap = CFG.playerR + CFG.ballR + 2;
    this.x = p.x + Math.cos(p.face) * gap;
    this.y = p.y + Math.sin(p.face) * gap;
  }

  update(dt) {
    if (!this.free) {
      this.followCarrier();
      return;
    }
    if (this.trapDelay > 0) this.trapDelay -= dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const damp = Math.pow(CFG.ballDamp, dt);
    this.vx *= damp;
    this.vy *= damp;
    if (Math.abs(this.vx) < 4) this.vx = 0;
    if (Math.abs(this.vy) < 4) this.vy = 0;
  }
}
