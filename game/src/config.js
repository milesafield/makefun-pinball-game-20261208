// config.js — Lighthouse Harbor Night Market: table layout, theme and scoring.
// One job: every number the rest of the game agrees on, in one place.

export const TABLE = {
  width: 720,
  height: 1080,
  wallLeft: 36,
  wallRight: 684,
  topArcCenterX: 360,
  topArcCenterY: 360,
  topArcRadius: 324,
  floorY: 1078,
};

export const BALL = {
  radius: 11,
  gravity: 1500,
  maxSpeed: 1700,
  restWall: 0.42,
};

export const FLIPPER = {
  length: 78,
  radius: 13,
  restAngle: 0.5, // radians below horizontal, tips pointing down toward the drain
  activeAngle: -0.45, // radians above horizontal when flipped
  flipSpeed: 24, // rad/s snapping up
  returnSpeed: 11, // rad/s falling back
  leftPivot: { x: 274, y: 996 },
  rightPivot: { x: 446, y: 996 },
};

// Three paper-lantern bumpers across the upper table.
export const BUMPERS = [
  { x: 252, y: 330, r: 27, name: 'amber' },
  { x: 468, y: 330, r: 27, name: 'coral' },
  { x: 360, y: 302, r: 27, name: 'jade' },
];

export const BUMPER_KICK = 430;

// Two slingshot triangles just above the flippers.
export const SLINGSHOTS = [
  {
    name: 'left',
    points: [
      { x: 168, y: 840 },
      { x: 258, y: 872 },
      { x: 192, y: 940 },
    ],
    kick: 520,
  },
  {
    name: 'right',
    points: [
      { x: 552, y: 840 },
      { x: 462, y: 872 },
      { x: 528, y: 940 },
    ],
    kick: 520,
  },
];

// Three market-stall standup targets mid-table. Light all three for a bonus.
export const TARGETS = [
  { x: 268, y: 566, w: 44, h: 26 },
  { x: 360, y: 566, w: 44, h: 26 },
  { x: 452, y: 566, w: 44, h: 26 },
];

// Rollover lights on the return guides: a ball rolling down a guide passes them.
export const LANES = [
  { name: 'left-upper', x: 50, y: 880, r: 15 },
  { name: 'left-lower', x: 120, y: 941, r: 15 },
  { name: 'right-lower', x: 600, y: 941, r: 15 },
  { name: 'right-upper', x: 670, y: 880, r: 15 },
];

// The shooter lane on the right edge, separated from the playfield by a guide.
export const SHOOTER = {
  guideX: 640,
  guideTopY: 360,
  guideBottomY: 946,
  floorY: 1044,
  ballX: 662,
  restY: 1033,
  minPower: 620,
  maxPower: 1950, // full plunge must reach the top arc at x=662 (y=243), which needs ~1740 px/s up the lane
};

// Ramp runs: a ball entering an entrance fast and upward rides the glowing
// channel over the lighthouse and drops out on the far side.
export const RAMPS = {
  left: {
    name: 'left',
    entrance: { x: 52, y: 396, w: 78, h: 64 },
    duration: 1.05,
    exit: { x: 628, y: 430 },
    exitVelocity: { x: 240, y: 430 },
  },
  right: {
    name: 'right',
    entrance: { x: 576, y: 396, w: 60, h: 64 },
    duration: 1.05,
    exit: { x: 92, y: 430 },
    exitVelocity: { x: -240, y: 430 },
  },
};

// The lighthouse jackpot: a round target at the top centre, only live in multiball.
export const JACKPOT = { x: 360, y: 128, r: 24 };

export const SCORE = {
  bumper: 100,
  slingshot: 50,
  target: 250,
  targetBank: 2000,
  lane: 150,
  ramp: 1000,
  orbit: 1500,
  jackpot: 5000,
  multiballStart: 2500,
  comboWindowMs: 3000,
  comboMax: 5,
};

export const GAME = {
  ballsPerGame: 3,
  multiballBalls: 3,
  drainY: 1056,
};

// Harbor night palette: cold blue night, warm amber lamps, teal water.
export const COLORS = {
  nightTop: '#0a1230',
  nightBottom: '#14224e',
  frame: '#1d2f57',
  frameEdge: '#2c4476',
  playfield: '#101d42',
  playfieldLine: '#2a3d6e',
  brass: '#d9a441',
  brassDark: '#8a6420',
  lampAmber: '#ffb347',
  lampCoral: '#ff7a59',
  lampJade: '#5fe3b3',
  rampGlow: '#6fd3ff',
  ball: '#fff3d6',
  ballGlow: '#ffd76a',
  text: '#f4ead2',
  textDim: '#9db1d8',
  danger: '#ff5d5d',
  water: '#0d2b3d',
};
