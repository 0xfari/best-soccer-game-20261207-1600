// Harbour City Cup — shared tuning, pitch geometry and small math helpers.
// Every number here is the game's own tuning; change one value and the whole
// feel of the match shifts, so keep edits deliberate.
export const CFG = {
  canvasW: 960,
  canvasH: 660,
  // Pitch in its own coordinate space; the renderer offsets it on screen.
  pitch: { w: 900, h: 540, ox: 30, oy: 64 },
  goal: { depth: 16, mouth: 150 },
  matchSeconds: 180,
  playerR: 13,
  ballR: 7,
  walkSpeed: 168,
  sprintMult: 1.5,
  dribbleMult: 0.84,
  keeperSpeed: 158,
  passSpeed: 430,
  shootSpeed: 660,
  // How fast a rolling ball sheds speed: velocity *= 0.35 every second.
  ballDamp: 0.35,
  // A defender this close to the carrier pops the ball loose.
  stealRadius: 14,
  stealCooldown: 0.8,
  colors: {
    home: '#2b6fe3',
    homeDark: '#174a9e',
    homeTrim: '#bcd6ff',
    away: '#e0392f',
    awayDark: '#9e1f18',
    awayTrim: '#ffc4bf',
    pitchA: '#34a853',
    pitchB: '#2e9e4b',
    line: 'rgba(255,255,255,0.92)',
    stand: '#1d2b45',
    standEdge: '#0f1830',
    board: '#101828',
  },
};

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
export const angleTo = (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1);

/** Normalise an (x, y) pair; returns [0, 0] for a zero vector. */
export function norm(x, y) {
  const len = Math.hypot(x, y);
  return len < 0.0001 ? [0, 0] : [x / len, y / len];
}
