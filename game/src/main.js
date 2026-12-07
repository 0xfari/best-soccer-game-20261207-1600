// Harbour City Cup — boot and game loop. One job: wire the modules together
// and run one frame at a time. ?scene=kickoff|attack|goal|end stages a moment
// for a screenshot; the game itself is identical either way.
import { PITCH, PITCH_CX, PITCH_CY, GOAL } from './config.js';
import { makeBall, updateBall } from './ball.js';
import { makeTeam, resetPositions, updatePlayers, tryPass, tryShoot, tryTackle } from './players.js';
import { makeMatch, startMatch, onGoal, onDead, updateMatch } from './match.js';
import { makeCrowd, updateCrowd } from './crowd.js';
import { makeSfx } from './audio.js';
import { makeInput } from './input.js';
import { draw } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = makeInput(canvas);
const sfx = makeSfx();
const ball = makeBall();
const home = makeTeam('home');
const away = makeTeam('away');
const match = makeMatch();
const crowd = makeCrowd();
const S = { ctx, input, sfx, ball, home, away, match, crowd, active: home[4], time: 0 };

resetPositions(home, away, ball, 'home');

function applyScene(scene) {
  if (!scene) return;
  if (scene === 'kickoff') {
    startMatch(match);
    match.countT = 30;
    match.bannerT = 30;
    return;
  }
  if (scene === 'attack') {
    startMatch(match);
    match.phase = 'play';
    match.scoreH = 1;
    match.clock = 107;
    match.banner = '';
    const fw = home.find((p) => p.role === 'FW');
    fw.x = PITCH.x + PITCH.w - 210;
    fw.y = PITCH_CY + 30;
    fw.faceX = 1;
    fw.faceY = 0;
    ball.owner = fw;
    ball.lastTouch = 'home';
    const df = away.find((p) => p.role === 'DF');
    df.x = PITCH.x + PITCH.w - 150;
    df.y = PITCH_CY + 90;
    S.active = fw;
    return;
  }
  if (scene === 'goal') {
    startMatch(match);
    match.phase = 'goal';
    match.scoreH = 2;
    match.clock = 72;
    match.banner = 'GOAL! HARBOUR CITY';
    match.bannerT = 30;
    ball.owner = null;
    ball.x = PITCH.x + PITCH.w + 12;
    ball.y = PITCH_CY - 10;
    ball.vx = 0;
    ball.vy = 0;
    ball.lastTouch = 'home';
    crowd.excitement = 1;
    const fw = home.find((p) => p.role === 'FW');
    fw.x = PITCH.x + PITCH.w - 120;
    fw.y = PITCH_CY - 60;
    return;
  }
  if (scene === 'end') {
    startMatch(match);
    match.phase = 'end';
    match.scoreH = 2;
    match.scoreA = 1;
    match.clock = 0;
  }
}

applyScene(new URLSearchParams(location.search).get('scene'));

let last = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
  last = now;
  S.time += dt;
  const m = match;

  if (input.pressed('Enter') && m.phase === 'menu') {
    sfx.unlock();
    startMatch(m);
    sfx.whistle(1);
  }
  if (input.mouse.clicked && m.phase === 'menu') {
    sfx.unlock();
    startMatch(m);
    sfx.whistle(1);
  }
  if (input.pressed('KeyR') && m.phase === 'end') {
    startMatch(m);
    sfx.whistle(1);
  }
  if (input.pressed('KeyP') && (m.phase === 'play' || m.paused)) m.paused = !m.paused;
  if (input.pressed('KeyM')) sfx.toggleMute();

  if (!m.paused) {
    if (m.phase === 'play') {
      if (input.pressed('Space')) {
        if (ball.owner && ball.owner.team === 'home') tryPass(S, false);
        else if (S.active) tryTackle(S, S.active);
      }
      if (input.pressed('KeyF')) {
        if (ball.owner && ball.owner.team === 'home') tryShoot(S, false);
      }
      if (input.mouse.clicked) {
        if (ball.owner && ball.owner.team === 'home') tryPass(S, true);
      }
      if (input.mouse.rightClicked) {
        if (ball.owner && ball.owner.team === 'home') tryShoot(S, true);
      }
      updatePlayers(S, dt);
      const evt = updateBall(ball, dt);
      if (evt) {
        if (evt.type === 'goal') onGoal(S, evt.team);
        else onDead(S, evt);
      }
    }
    updateMatch(S, dt);
    updateCrowd(crowd, dt, m.phase === 'goal');
  }

  draw(S);
  input.endFrame();
}
requestAnimationFrame(loop);
