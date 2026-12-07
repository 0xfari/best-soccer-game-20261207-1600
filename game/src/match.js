// Match state. One job: the clock, the score, and the phase machine
// (menu, countdown, play, goal, dead ball, full time).
import { MATCH_SECONDS, PITCH, PITCH_CX, PITCH_CY } from './config.js';
import { resetPositions } from './players.js';

export function makeMatch() {
  return {
    phase: 'menu', paused: false,
    scoreH: 0, scoreA: 0, clock: MATCH_SECONDS,
    countT: 0, banner: '', bannerT: 0,
    dead: null, deadT: 0, kickoffTeam: 'home',
  };
}

export function startMatch(m) {
  m.scoreH = 0;
  m.scoreA = 0;
  m.clock = MATCH_SECONDS;
  m.phase = 'countdown';
  m.paused = false;
  m.countT = 1.4;
  m.banner = 'KICK OFF';
  m.bannerT = 1.4;
  m.kickoffTeam = 'home';
  m.dead = null;
}

export function onGoal(S, team) {
  const m = S.match;
  if (team === 'home') m.scoreH++;
  else m.scoreA++;
  m.phase = 'goal';
  m.banner = team === 'home' ? 'GOAL! HARBOUR CITY' : 'GOAL! NORTHGATE';
  m.bannerT = 2.6;
  m.kickoffTeam = team === 'home' ? 'away' : 'home';
  S.sfx.cheer();
  S.sfx.whistle(1);
}

export function onDead(S, evt) {
  const m = S.match;
  m.phase = 'dead';
  m.dead = evt;
  m.deadT = 1.1;
  m.banner = evt.kind === 'throwin' ? 'Throw-in' : evt.kind === 'corner' ? 'Corner' : 'Goal kick';
  m.bannerT = 1.1;
}

function kickoff(S) {
  const m = S.match;
  resetPositions(S.home, S.away, S.ball, m.kickoffTeam);
  m.phase = 'countdown';
  m.countT = 1.1;
  m.banner = 'KICK OFF';
  m.bannerT = 1.1;
}

function resumeDead(S) {
  const m = S.match;
  const evt = m.dead;
  const ball = S.ball;
  const takers = evt.team === 'home' ? S.home : S.away;
  ball.x = evt.x;
  ball.y = evt.y;
  ball.vx = 0;
  ball.vy = 0;
  ball.owner = null;
  ball.lastTouch = evt.team;
  ball.passTarget = null;
  let best = null;
  let bd = Infinity;
  for (const p of takers) {
    if (p.role === 'GK') continue;
    const d = (p.x - evt.x) ** 2 + (p.y - evt.y) ** 2;
    if (d < bd) { bd = d; best = p; }
  }
  if (best) {
    best.x = evt.x + (evt.team === 'home' ? -26 : 26);
    best.y = evt.y;
    best.vx = 0;
    best.vy = 0;
    best.faceX = evt.team === 'home' ? 1 : -1;
    best.faceY = 0;
    ball.owner = best;
  }
  m.phase = 'play';
  m.banner = '';
  m.dead = null;
}

export function updateMatch(S, dt) {
  const m = S.match;
  if (m.phase === 'countdown') {
    m.countT -= dt;
    m.bannerT -= dt;
    if (m.countT <= 0) {
      m.phase = 'play';
      m.banner = '';
    }
  } else if (m.phase === 'goal') {
    m.bannerT -= dt;
    if (m.bannerT <= 0) kickoff(S);
  } else if (m.phase === 'dead') {
    m.deadT -= dt;
    m.bannerT -= dt;
    if (m.deadT <= 0) resumeDead(S);
  } else if (m.phase === 'play') {
    m.clock -= dt;
    if (m.clock <= 0) {
      m.clock = 0;
      m.phase = 'end';
      S.sfx.whistle(3);
    }
  }
}
