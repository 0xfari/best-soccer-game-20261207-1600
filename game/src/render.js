// Rendering: pitch, stands, players, ball, scoreboard and overlays, all on
// one canvas. The renderer only reads match state; it never mutates it.
import { CFG, clamp } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  const p = CFG.pitch;
  const { ox, oy, w, h } = p;
  // Mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? CFG.colors.pitchA : CFG.colors.pitchB;
    ctx.fillRect(ox + (w / stripes) * i, oy, w / stripes + 1, h);
  }
  ctx.strokeStyle = CFG.colors.line;
  ctx.lineWidth = 3;
  // Boundary, halfway line, centre circle and spot.
  ctx.strokeRect(ox, oy, w, h);
  ctx.beginPath();
  ctx.moveTo(ox + w / 2, oy);
  ctx.lineTo(ox + w / 2, oy + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ox + w / 2, oy + h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = CFG.colors.line;
  ctx.beginPath();
  ctx.arc(ox + w / 2, oy + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal areas, penalty spots, corner arcs.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? ox : ox + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x0, oy + h / 2 - 130, 110 * dir, 260);
    ctx.strokeRect(x0, oy + h / 2 - 85, 55 * dir, 170);
    ctx.beginPath();
    ctx.arc(x0 + 78 * dir, oy + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    const cx = side === 0 ? ox : ox + w;
    for (const cy of [oy, oy + h]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Goals: a white frame and a hint of netting outside each goal line.
  const mouth = CFG.goal.mouth;
  for (const side of [0, 1]) {
    const gx = side === 0 ? ox - CFG.goal.depth : ox + w;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, oy + h / 2 - mouth / 2, CFG.goal.depth, mouth);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.strokeRect(gx, oy + h / 2 - mouth / 2, CFG.goal.depth, mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const gy = oy + h / 2 - mouth / 2 + (mouth / 4) * i;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + CFG.goal.depth, gy);
      ctx.stroke();
    }
  }
}

function drawPlayer(ctx, p, controlled) {
  const p0 = CFG.pitch;
  const x = p0.ox + p.x;
  const y = p0.oy + p.y;
  const c = CFG.colors;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + CFG.playerR - 2, CFG.playerR, CFG.playerR * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  const body = p.team === 'home' ? c.home : c.away;
  const dark = p.team === 'home' ? c.homeDark : c.awayDark;
  const trim = p.team === 'home' ? c.homeTrim : c.awayTrim;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, CFG.playerR, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = dark;
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(p.face) * (CFG.playerR + 3), y + Math.sin(p.face) * (CFG.playerR + 3));
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), x, y + 0.5);
  if (p.role === 'GK') {
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.fillText('GK', x, y - CFG.playerR - 7);
  }
  if (controlled) {
    // White ring, marker arrow and stamina bar for the player you drive.
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, CFG.playerR + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(x, y - CFG.playerR - 16);
    ctx.lineTo(x - 6, y - CFG.playerR - 7);
    ctx.lineTo(x + 6, y - CFG.playerR - 7);
    ctx.closePath();
    ctx.fill();
    const bw = 30;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - bw / 2, y + CFG.playerR + 6, bw, 5);
    ctx.fillStyle = p.stamina > 25 ? '#4ade80' : '#facc15';
    ctx.fillRect(x - bw / 2 + 1, y + CFG.playerR + 7, (bw - 2) * (p.stamina / 100), 3);
  }
}

function drawBall(ctx, ball) {
  const p = CFG.pitch;
  const x = p.ox + ball.x;
  const y = p.oy + ball.y;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + CFG.ballR - 1, CFG.ballR, CFG.ballR * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(x, y, CFG.ballR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(x - 1.5, y - 1, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 2.5, y + 2, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, match) {
  ctx.fillStyle = CFG.colors.board;
  ctx.fillRect(0, 0, CFG.canvasW, 44);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 44, CFG.canvasW, 2);
  ctx.textBaseline = 'middle';
  // Home side.
  ctx.textAlign = 'right';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#7fb0ff';
  ctx.fillText('HARBOUR CITY', 372, 23);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(String(match.score.home), 396, 23);
  // Clock.
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px system-ui, monospace';
  ctx.fillStyle = match.clock <= 30 && match.state === 'play' ? '#f87171' : '#f8fafc';
  ctx.fillText(match.clockText(), 480, 23);
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('3:00 MATCH', 480, 38);
  // Away side.
  ctx.textAlign = 'left';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(String(match.score.away), 564, 23);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#ff9d97';
  ctx.fillText('NORTHGATE', 588, 23);
  // Restart toast (throw-in / corner / goal kick).
  if (match.toastTimer > 0 && match.toast) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px system-ui, sans-serif';
    const tw = ctx.measureText(match.toast).width + 28;
    ctx.fillStyle = 'rgba(16,24,40,0.85)';
    roundRect(ctx, 480 - tw / 2, 52, tw, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.fillText(match.toast, 480, 65);
  }
}

function drawOverlay(ctx, match) {
  const cx = CFG.canvasW / 2;
  if (match.state === 'kickoff') {
    ctx.fillStyle = 'rgba(10,16,32,0.55)';
    ctx.fillRect(0, 0, CFG.canvasW, CFG.canvasH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('HARBOUR CITY CUP', cx, 250);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Harbour City vs Northgate  ·  5v5  ·  3-minute match', cx, 292);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#fde68a';
    ctx.fillText('Press Enter or click to kick off', cx, 340);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('WASD / arrows move  ·  Space pass  ·  F shoot  ·  Shift sprint  ·  P pause  ·  M mute  ·  R restart', cx, 372);
  } else if (match.state === 'goal') {
    const pop = match.holdGoal ? 1 : clamp(1 - Math.abs(match.stateTimer - 1.6) / 1.6, 0.4, 1);
    ctx.save();
    ctx.translate(cx, 300);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.font = 'bold 92px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillText('GOAL!', 4, 6);
    ctx.fillStyle = '#fde047';
    ctx.fillText('GOAL!', 0, 0);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(match.scorer === 'home' ? 'Harbour City scores!' : 'Northgate scores!', 0, 62);
    ctx.restore();
  } else if (match.state === 'paused') {
    ctx.fillStyle = 'rgba(10,16,32,0.6)';
    ctx.fillRect(0, 0, CFG.canvasW, CFG.canvasH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('PAUSED', cx, 320);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Press P to resume', cx, 356);
  } else if (match.state === 'fulltime') {
    ctx.fillStyle = 'rgba(10,16,32,0.72)';
    ctx.fillRect(0, 0, CFG.canvasW, CFG.canvasH);
    const pw = 460;
    const ph = 250;
    const px = cx - pw / 2;
    const py = 190;
    ctx.fillStyle = '#101828';
    roundRect(ctx, px, py, pw, ph, 16);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    roundRect(ctx, px, py, pw, ph, 16);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('FULL TIME', cx, py + 48);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`Harbour City ${match.score.home} – ${match.score.away} Northgate`, cx, py + 100);
    const totalPoss = match.possTime.home + match.possTime.away;
    const homePoss = totalPoss > 0 ? Math.round((match.possTime.home / totalPoss) * 100) : 50;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`Shots  ${match.shots.home} – ${match.shots.away}    Possession  ${homePoss}% – ${100 - homePoss}%`, cx, py + 142);
    const verdict = match.score.home > match.score.away
      ? 'Harbour City take the Cup!'
      : match.score.home < match.score.away
        ? 'Northgate steal it at the death.'
        : 'Honours even — a proper derby.';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(verdict, cx, py + 178);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Press R for a rematch', cx, py + 214);
  }
}

function drawHintBar(ctx) {
  ctx.fillStyle = 'rgba(16,24,40,0.9)';
  ctx.fillRect(0, CFG.canvasH - 22, CFG.canvasW, 22);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('WASD / arrows move   ·   Space pass   ·   F shoot   ·   Shift sprint   ·   P pause   ·   M mute   ·   R restart', CFG.canvasW / 2, CFG.canvasH - 11);
}

export function draw(ctx, match, crowd) {
  ctx.clearRect(0, 0, CFG.canvasW, CFG.canvasH);
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, CFG.canvasW, CFG.canvasH);
  crowd.draw(ctx);
  drawPitch(ctx);
  const all = [...match.home, ...match.away].sort((a, b) => a.y - b.y);
  for (const p of all) drawPlayer(ctx, p, p === match.controlled && match.state !== 'fulltime');
  drawBall(ctx, match.ball);
  drawScoreboard(ctx, match);
  drawOverlay(ctx, match);
  drawHintBar(ctx);
}
