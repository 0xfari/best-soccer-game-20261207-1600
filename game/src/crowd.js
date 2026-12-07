// The crowd: four stands of coloured dots around the pitch. Excitement rises
// on shots and goals and decays back to a murmur; the dots bounce harder the
// more excited the stand is. Pure decoration, but it sells a goal.
import { CFG } from './config.js';

const PALETTE = ['#f8fafc', '#fbbf24', '#f472b6', '#60a5fa', '#34d399', '#f87171', '#e879f9', '#fde68a'];

function makeDots(count, w, h) {
  const dots = [];
  for (let i = 0; i < count; i++) {
    dots.push({
      x: 4 + Math.random() * (w - 8),
      y: 3 + Math.random() * (h - 6),
      c: PALETTE[(Math.random() * PALETTE.length) | 0],
      ph: Math.random() * Math.PI * 2,
      sp: 1.6 + Math.random() * 1.8,
    });
  }
  return dots;
}

export class Crowd {
  constructor() {
    const p = CFG.pitch;
    // Stand bands: top, bottom, left, right of the pitch.
    this.bands = [
      { x: p.ox - 26, y: p.oy - 24, w: p.w + 52, h: 20, dots: makeDots(340, p.w + 52, 20) },
      { x: p.ox - 26, y: p.oy + p.h + 4, w: p.w + 52, h: 20, dots: makeDots(340, p.w + 52, 20) },
      { x: p.ox - 26, y: p.oy, w: 20, h: p.h, dots: makeDots(150, 20, p.h) },
      { x: p.ox + p.w + 6, y: p.oy, w: 20, h: p.h, dots: makeDots(150, 20, p.h) },
    ];
    this.excitement = 0.25;
    this.phase = 0;
  }

  cheer(amount = 1) {
    this.excitement = Math.min(1, this.excitement + amount);
  }

  update(dt) {
    this.phase += dt * (2 + this.excitement * 9);
    this.excitement = Math.max(0.18, this.excitement - dt * 0.12);
  }

  draw(ctx) {
    for (const b of this.bands) {
      ctx.fillStyle = CFG.colors.stand;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = CFG.colors.standEdge;
      ctx.lineWidth = 1;
      ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
      const amp = 0.5 + this.excitement * 3.2;
      for (const d of b.dots) {
        const bob = Math.sin(this.phase * d.sp + d.ph) * amp;
        ctx.fillStyle = d.c;
        ctx.fillRect(b.x + d.x - 1.4, b.y + d.y + bob - 1.4, 2.8, 2.8);
      }
    }
  }
}
