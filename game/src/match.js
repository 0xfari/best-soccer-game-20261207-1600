// The match: state machine, clock, score, restarts and the rules that turn
// a rolling ball into a game of football. States: kickoff, play, goal,
// throwin, corner, goalkick, paused, fulltime. The renderer only reads this
// object; it never writes to it.
import { CFG, clamp, dist } from './config.js';
import { Ball } from './ball.js';
import {
  choosePassTarget,
  createSquads,
  doPass,
  doShoot,
  nearestTo,
  resetPositions,
  updateKeeper,
  updateOutfieldAI,
} from './players.js';

export class Match {
  constructor() {
    const { home, away } = createSquads();
    this.home = home;
    this.away = away;
    this.ball = new Ball();
    this.controlled = home.find((p) => p.role === 'FW');
    this.state = 'kickoff';
    this.prevState = 'play';
    this.stateTimer = 0;
    this.clock = CFG.matchSeconds;
    this.score = { home: 0, away: 0 };
    this.shots = { home: 0, away: 0 };
    this.possTime = { home: 0, away: 0 };
    this.kickoffTeam = 'home';
    this.scorer = null;
    this.toast = '';
    this.toastTimer = 0;
    this.restartPlayer = null;
    this.frozen = false;
    this.holdGoal = false;
    this.switchTimer = 0;
    this.reset(false);
  }

  reset(keepScore = false) {
    if (!keepScore) {
      this.score = { home: 0, away: 0 };
      this.shots = { home: 0, away: 0 };
      this.possTime = { home: 0, away: 0 };
    }
    this.clock = CFG.matchSeconds;
    this.kickoffTeam = 'home';
    this.state = 'kickoff';
    this.stateTimer = 0;
    this.scorer = null;
    this.toast = '';
    this.toastTimer = 0;
    this.restartPlayer = null;
    this.frozen = false;
    this.holdGoal = false;
    const fw = resetPositions(this.home, this.away, this.kickoffTeam);
    this.ball.reset(CFG.pitch.w / 2, CFG.pitch.h / 2);
    this.ball.attachTo(fw);
    this.controlled = fw;
  }

  teamName(team) {
    return team === 'home' ? 'Harbour City' : 'Northgate';
  }

  clockText() {
    const s = Math.max(0, Math.ceil(this.clock));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  /** ?scene= presets: frozen frames for screenshots, same rules underneath. */
  setScene(name) {
    this.reset(false);
    if (name === 'attack') {
      this.score = { home: 1, away: 0 };
      this.clock = 84;
      this.state = 'play';
      const fw = this.home.find((p) => p.role === 'FW');
      const mf = this.home.find((p) => p.role === 'MF');
      fw.x = 730;
      fw.y = 258;
      fw.face = 0;
      mf.x = 606;
      mf.y = 330;
      this.ball.attachTo(fw);
      this.controlled = fw;
      const df1 = this.away[1];
      const df2 = this.away[2];
      df1.x = 688;
      df1.y = 300;
      df2.x = 700;
      df2.y = 212;
      this.away[0].x = CFG.pitch.w - 52;
      this.away[0].y = 268;
      this.frozen = true; // hold the frame until the player touches a key
    } else if (name === 'goal') {
      this.score = { home: 2, away: 0 };
      this.clock = 41;
      this.state = 'goal';
      this.scorer = 'home';
      this.stateTimer = 999;
      this.holdGoal = true;
      this.ball.free = true;
      this.ball.carrier = null;
      this.ball.x = CFG.pitch.w + 6;
      this.ball.y = CFG.pitch.h / 2 - 12;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.home.find((p) => p.role === 'FW').x = CFG.pitch.w - 90;
      this.home.find((p) => p.role === 'FW').y = CFG.pitch.h / 2 - 30;
    } else if (name === 'end') {
      this.score = { home: 2, away: 1 };
      this.clock = 0;
      this.state = 'fulltime';
      this.shots = { home: 7, away: 5 };
      this.possTime = { home: 96, away: 84 };
    }
    // 'kickoff' (or anything else) is just the fresh reset above.
  }

  togglePause(sfx) {
    if (this.state === 'play' || this.state === 'kickoff') {
      this.prevState = this.state;
      this.state = 'paused';
      if (sfx) sfx.click();
    } else if (this.state === 'paused') {
      this.state = this.prevState;
      if (sfx) sfx.click();
    }
  }

  /** Human pass / shoot. Returns true if a kick happened. */
  humanKick(kind, sfx) {
    if (this.state !== 'play') return false;
    if (this.ball.carrier !== this.controlled) return false;
    if (kind === 'pass') {
      const target = choosePassTarget(this.controlled, this.home);
      if (target) doPass(this.ball, this.controlled, target);
      else doPass(this.ball, this.controlled, this.home.find((p) => p.role === 'MF') || this.home[1]);
    } else {
      doShoot(this.ball, this.controlled, { ball: this.ball, home: this.home, away: this.away, shots: this.shots });
    }
    if (sfx) sfx.kick(kind === 'shoot' ? 1 : 0.7);
    return true;
  }

  update(dt, ctrl, sfx, crowd) {
    if (this.frozen) return;
    if (this.toastTimer > 0) this.toastTimer -= dt;

    if (ctrl.pause) this.togglePause(sfx);
    if (ctrl.restart) {
      this.reset(false);
      if (sfx) sfx.whistle(false);
      return;
    }
    if (ctrl.mute && sfx) sfx.toggleMute();

    switch (this.state) {
      case 'kickoff': {
        if (ctrl.kickoff) {
          this.state = 'play';
          if (sfx) sfx.whistle(false);
        }
        this.ball.update(dt);
        break;
      }
      case 'play': {
        this.clock -= dt;
        if (this.clock <= 0) {
          this.clock = 0;
          this.state = 'fulltime';
          if (sfx) sfx.whistle(true);
          if (crowd) crowd.cheer(0.6);
          break;
        }
        this._updatePlay(dt, ctrl, sfx, crowd);
        break;
      }
      case 'goal': {
        this.stateTimer -= dt;
        if (!this.holdGoal && this.stateTimer <= 0) {
          const conceded = this.scorer === 'home' ? 'away' : 'home';
          this.kickoffTeam = conceded;
          const fw = resetPositions(this.home, this.away, conceded);
          this.ball.reset(CFG.pitch.w / 2, CFG.pitch.h / 2);
          this.ball.attachTo(fw);
          this.controlled = fw;
          this.state = 'kickoff';
          this.scorer = null;
        }
        this.ball.update(dt);
        break;
      }
      case 'throwin':
      case 'corner':
      case 'goalkick': {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0 && this.restartPlayer) {
          this.ball.attachTo(this.restartPlayer);
          if (this.restartPlayer.team === 'home') this.controlled = this.restartPlayer;
          this.restartPlayer = null;
          this.state = 'play';
        }
        break;
      }
      case 'paused':
      case 'fulltime':
        break;
    }
  }

  _updatePlay(dt, ctrl, sfx, crowd) {
    const ball = this.ball;

    // --- Human control: move the controlled player, switch when sensible.
    this.switchTimer -= dt;
    if (ball.carrier && ball.carrier.team === 'home' && ball.carrier.role !== 'GK') {
      this.controlled = ball.carrier;
    } else if (this.switchTimer <= 0) {
      const near = nearestTo(this.home.filter((p) => p.role !== 'GK'), ball.x, ball.y);
      if (near && near !== this.controlled) this.controlled = near;
      this.switchTimer = 0.5;
    }
    const c = this.controlled;
    if (ctrl.touch) {
      const tx = ctrl.tx - CFG.pitch.ox;
      const ty = ctrl.ty - CFG.pitch.oy;
      const d = dist(c.x, c.y, tx, ty);
      if (d > 14) {
        const ang = Math.atan2(ty - c.y, tx - c.x);
        c.moveDir(Math.cos(ang), Math.sin(ang), ctrl.sprint, dt);
      } else {
        c.moveDir(0, 0, false, dt);
      }
    } else {
      c.moveDir(ctrl.mx, ctrl.my, ctrl.sprint, dt);
    }
    if (ctrl.pass) this.humanKick('pass', sfx);
    if (ctrl.shoot) this.humanKick('shoot', sfx);

    // --- AI: keepers always, outfielders except the controlled one.
    const world = { ball, home: this.home, away: this.away, shots: this.shots };
    for (const p of [...this.home, ...this.away]) {
      if (p === this.controlled) continue;
      if (p.role === 'GK') updateKeeper(p, ball, dt);
      else updateOutfieldAI(p, world, dt);
    }

    // --- Ball physics, trapping and steals.
    ball.update(dt);
    if (ball.carrier) {
      this.possTime[ball.carrier.team] += dt;
      const carrier = ball.carrier;
      const foes = carrier.team === 'home' ? this.away : this.home;
      for (const foe of foes) {
        if (foe.stealCd > 0) continue;
        if (dist(foe.x, foe.y, carrier.x, carrier.y) < CFG.stealRadius) {
          const ang = Math.atan2(foe.y - carrier.y, foe.x - carrier.x) + (Math.random() - 0.5) * 0.9;
          ball.lastTouch = foe.team;
          ball.kick(ang, 175);
          ball.trapDelay = 0.25;
          foe.stealCd = CFG.stealCooldown;
          if (sfx) sfx.kick(0.45);
          break;
        }
      }
    } else if (ball.free && ball.trapDelay <= 0 && ball.speed() < 320) {
      let best = null;
      let bestD = 18;
      for (const p of [...this.home, ...this.away]) {
        const d = dist(p.x, p.y, ball.x, ball.y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      if (best) {
        ball.attachTo(best);
        if (best.team === 'home' && best.role !== 'GK') this.controlled = best;
      }
    }

    this._boundaries(sfx, crowd);
  }

  _boundaries(sfx, crowd) {
    const ball = this.ball;
    if (!ball.free) return;
    const W = CFG.pitch.w;
    const H = CFG.pitch.h;
    const mouth = CFG.goal.mouth / 2;
    const midY = H / 2;

    // Top / bottom: throw-in to the team that did NOT touch it last.
    if (ball.y < -4 || ball.y > H + 4) {
      const throwing = ball.lastTouch === 'home' ? 'away' : 'home';
      const edgeTop = ball.y < -4;
      ball.x = clamp(ball.x, 30, W - 30);
      ball.y = edgeTop ? 4 : H - 4;
      ball.vx = 0;
      ball.vy = 0;
      const mates = (throwing === 'home' ? this.home : this.away).filter((p) => p.role !== 'GK');
      const taker = nearestTo(mates, ball.x, ball.y);
      taker.x = ball.x;
      taker.y = edgeTop ? 16 : H - 16;
      taker.vx = 0;
      taker.vy = 0;
      this.restartPlayer = taker;
      this.state = 'throwin';
      this.stateTimer = 1.1;
      this.toast = `Throw-in — ${this.teamName(throwing)}`;
      this.toastTimer = 2.2;
      if (sfx) sfx.click();
      return;
    }

    // Behind the goal line.
    if (ball.x < -4 || ball.x > W + 4) {
      const rightSide = ball.x > W + 4;
      const inMouth = Math.abs(ball.y - midY) < mouth;
      if (inMouth) {
        const scoring = rightSide ? 'home' : 'away';
        this.score[scoring]++;
        this.scorer = scoring;
        this.state = 'goal';
        this.stateTimer = 3.2;
        this.toast = '';
        if (crowd) crowd.cheer(1);
        if (sfx) sfx.goal();
        return;
      }
      const attacking = rightSide ? 'home' : 'away';
      const defending = rightSide ? 'away' : 'home';
      if (ball.lastTouch === attacking) {
        // Goal kick: defending keeper takes it.
        const gk = (defending === 'home' ? this.home : this.away).find((p) => p.role === 'GK');
        gk.x = defending === 'home' ? 60 : W - 60;
        gk.y = midY;
        gk.vx = 0;
        gk.vy = 0;
        ball.x = defending === 'home' ? 78 : W - 78;
        ball.y = midY;
        ball.vx = 0;
        ball.vy = 0;
        this.restartPlayer = gk;
        this.state = 'goalkick';
        this.stateTimer = 1.1;
        this.toast = `Goal kick — ${this.teamName(defending)}`;
        this.toastTimer = 2.2;
      } else {
        // Corner: attacking team's nearest outfielder takes it.
        const cornerY = ball.y < midY ? 14 : H - 14;
        const cornerX = rightSide ? W - 14 : 14;
        ball.x = cornerX;
        ball.y = cornerY;
        ball.vx = 0;
        ball.vy = 0;
        const mates = (attacking === 'home' ? this.home : this.away).filter((p) => p.role !== 'GK');
        const taker = nearestTo(mates, cornerX, cornerY);
        taker.x = rightSide ? W - 34 : 34;
        taker.y = cornerY < midY ? 34 : H - 34;
        taker.vx = 0;
        taker.vy = 0;
        this.restartPlayer = taker;
        this.state = 'corner';
        this.stateTimer = 1.1;
        this.toast = `Corner — ${this.teamName(attacking)}`;
        this.toastTimer = 2.2;
        if (crowd) crowd.cheer(0.5);
      }
      if (sfx) sfx.click();
    }
  }
}
