// Harbour City Cup — shared constants. One job: the numbers every module agrees on.
export const VIEW = { w: 1280, h: 720 };
export const PITCH = { x: 90, y: 96, w: 1100, h: 528 };
export const GOAL = { mouth: 150, depth: 26, postR: 5 };
export const MATCH_SECONDS = 180;
export const BALL_R = 9;
export const PLAYER_R = 15;
export const PITCH_CX = PITCH.x + PITCH.w / 2;
export const PITCH_CY = PITCH.y + PITCH.h / 2;

export const TEAM_HOME = { name: 'HARBOUR CITY', short: 'HAR', color: '#2f7fe0', trim: '#bcd8ff' };
export const TEAM_AWAY = { name: 'NORTHGATE', short: 'NGA', color: '#e04a3a', trim: '#ffc4bc' };

export const SPEEDS = { move: 205, sprint: 298, dribble: 188, gk: 252 };
