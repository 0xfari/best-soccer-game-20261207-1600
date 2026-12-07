// Drawing. One job: turn the match state into a picture — pitch, goals, players,
// ball, scoreboard, crowd, and the phase overlays.
import { VIEW, PITCH, GOAL, PITCH_CX, PITCH_CY, TEAM_HOME, TEAM_AWAY, PLAYER_R } from './config.js';
import { drawCrowd } from './crowd.js';

function fmtClock(s) {
  s = Math.max(0, Math.ceil(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
    ctx.fillRect(PITCH.x + (PITCH.w / 10) * i, PITCH.y, PITCH.w / 10 + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CX, PITCH.y);
  ctx.lineTo(PITCH_CX, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 78, 0, 6.2832);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 4, 0, 6.2832);
  ctx.fill();
  // Penalty boxes and goal areas, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? PITCH.x : PITCH.x + PITCH.w - 150;
    ctx.strokeRect(bx, PITCH_CY - 150, 150, 300);
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w - 70;
    ctx.strokeRect(gx, PITCH_CY - 100, 70, 200);
    // Penalty spot and arc.
    const px = side === 0 ? PITCH.x + 108 : PITCH.x + PITCH.w - 108;
    ctx.beginPath();
    ctx.arc(px, PITCH_CY, 4, 0, 6.2832);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, PITCH_CY, 62, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH.x, PITCH.y, 0],
    [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
    [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const mouthTop = PITCH_CY - GOAL.mouth / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(gx, mouthTop, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, mouthTop + (GOAL.mouth / 4) * i);
      ctx.lineTo(gx + GOAL.depth, mouthTop + (GOAL.mouth / 4) * i);
      ctx.stroke();
    }
    // Frame.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx, mouthTop);
    ctx.lineTo(side === 0 ? gx : gx + GOAL.depth, mouthTop);
    ctx.lineTo(side === 0 ? gx : gx + GOAL.depth, mouthTop + GOAL.mouth);
    ctx.lineTo(gx, mouthTop + GOAL.mouth);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, S) {
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 9, PLAYER_R * 0.9, PLAYER_R * 0.45, 0, 0, 6.2832);
  ctx.fill();
  // Kit.
  const team = p.team === 'home' ? TEAM_HOME : TEAM_AWAY;
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R, 0, 6.2832);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.faceX * (PLAYER_R + 5), p.y + p.faceY * (PLAYER_R + 5));
  ctx.stroke();
  // Active player: yellow ring and stamina bar.
  if (p === S.active && p.team === 'home') {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 6, 0, 6.2832);
    ctx.stroke();
    if (p.stamina < 99) {
      const w = 36;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(p.x - w / 2, p.y - PLAYER_R - 14, w, 5);
      ctx.fillStyle = p.stamina > 40 ? '#7be382' : '#ff9d4d';
      ctx.fillRect(p.x - w / 2, p.y - PLAYER_R - 14, w * (p.stamina / 100), 5);
    }
  }
}

function drawBall(ctx, ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  const scale = 1 + Math.min(speed, 800) / 4000;
  // Trail on a fast ball.
  if (speed > 300) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ball.x - ball.vx * 0.03, ball.y - ball.vy * 0.03);
    ctx.lineTo(ball.x, ball.y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 7, ball.r * 0.9, ball.r * 0.4, 0, 0, 6.2832);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r * scale, 0, 6.2832);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Spots that turn with the ball.
  ctx.fillStyle = '#222222';
  for (let i = 0; i < 3; i++) {
    const a = ball.spin + (i * 2.094);
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 4, ball.y + Math.sin(a) * 4, 1.8, 0, 6.2832);
    ctx.fill();
  }
}

function drawScoreboard(ctx, S) {
  const m = S.match;
  ctx.fillStyle = '#101c2e';
  ctx.fillRect(0, 0, VIEW.w, 48);
  ctx.textBaseline = 'middle';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillStyle = '#8fa8c8';
  ctx.textAlign = 'left';
  ctx.fillText('HARBOUR CITY CUP  •  5-A-SIDE', 28, 25);
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAM_HOME.color;
  ctx.fillText(TEAM_HOME.name, 468, 25);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText(m.scoreH + '  :  ' + m.scoreA, 640, 26);
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAM_AWAY.color;
  ctx.fillText(TEAM_AWAY.name, 812, 25);
  ctx.fillStyle = '#cfe0ff';
  ctx.textAlign = 'right';
  ctx.fillText(fmtClock(m.clock), 1252, 25);
}

function pill(ctx, text, cx, y, font, fg, bg) {
  ctx.font = font;
  const w = ctx.measureText(text).width + 56;
  ctx.fillStyle = bg;
  ctx.fillRect(cx - w / 2, y - 30, w, 60);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y + 1);
}

function drawMenu(ctx) {
  ctx.fillStyle = 'rgba(4,20,10,0.78)';
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.fillText('HARBOUR CITY CUP', 640, 220);
  ctx.font = '22px Arial, sans-serif';
  ctx.fillStyle = '#cfe0ff';
  ctx.fillText('5-a-side soccer — first to the final whistle, 3:00 on the clock', 640, 268);
  ctx.font = '18px Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  const lines = [
    'Move ......... WASD or arrow keys',
    'Pass ......... SPACE or left-click (toward your cursor)',
    'Shoot ........ F or right-click (aim with your cursor)',
    'Sprint ....... SHIFT — drains stamina, walk to recover',
    'Pause ........ P      Mute ......... M',
  ];
  lines.forEach((l, i) => ctx.fillText(l, 640, 330 + i * 30));
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('Press ENTER or click to kick off', 640, 520);
}

function drawEnd(ctx, S) {
  const m = S.match;
  ctx.fillStyle = 'rgba(4,20,10,0.8)';
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px Arial, sans-serif';
  ctx.fillText('FULL TIME', 640, 250);
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.fillText(m.scoreH + '  :  ' + m.scoreA, 640, 340);
  ctx.font = '24px Arial, sans-serif';
  ctx.fillStyle = '#cfe0ff';
  const verdict = m.scoreH > m.scoreA
    ? 'Harbour City win the cup!'
    : m.scoreA > m.scoreH ? 'Northgate steal it at the death.' : 'Honours even — a draw.';
  ctx.fillText(verdict, 640, 410);
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('Press R to play again', 640, 480);
}

export function draw(S) {
  const ctx = S.ctx;
  ctx.fillStyle = '#0a2f1a';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawCrowd(ctx, S.crowd);
  drawPitch(ctx);
  drawGoals(ctx);
  for (const p of [...S.away, ...S.home]) drawPlayer(ctx, p, S);
  drawBall(ctx, S.ball);
  drawScoreboard(ctx, S);
  const m = S.match;
  if (m.phase === 'menu') drawMenu(ctx);
  else if (m.phase === 'countdown' && m.banner) pill(ctx, m.banner, 640, 360, 'bold 54px Arial, sans-serif', '#ffffff', 'rgba(0,0,0,0.55)');
  else if (m.phase === 'goal') pill(ctx, m.banner, 640, 300, 'bold 84px Arial, sans-serif', '#ffd94d', 'rgba(0,0,0,0.6)');
  else if (m.phase === 'dead' && m.banner) {
    const who = m.dead && m.dead.team === 'home' ? 'Harbour City' : 'Northgate';
    pill(ctx, m.banner + ' — ' + who, 640, 180, 'bold 34px Arial, sans-serif', '#ffffff', 'rgba(0,0,0,0.55)');
  } else if (m.phase === 'end') drawEnd(ctx, S);
  if (m.paused) pill(ctx, 'PAUSED — press P to resume', 640, 360, 'bold 40px Arial, sans-serif', '#ffffff', 'rgba(0,0,0,0.65)');
}
