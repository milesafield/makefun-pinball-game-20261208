// main.js — boots the Lighthouse Harbor table: canvas, loop and wiring.
// One job: own the frame loop and connect input, game and rendering.
// The loop clamps its delta so a backgrounded tab never jumps the physics.

import { TABLE } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createGame } from './game.js';
import { render } from './render.js';

const canvas = document.getElementById('table');
const ctx = canvas.getContext('2d');

const audio = createAudio();
const game = createGame(audio);

const input = createInput(canvas, {
  onFlipper(side, down) {
    audio.unlock();
    game.onFlipper(side, down);
  },
  onAction(action) {
    audio.unlock();
    if (action === 'pointer' && (game.state === 'attract' || game.state === 'gameover')) {
      game.onAction('enter');
      return;
    }
    game.onAction(action);
  },
});

// Screenshot and test hooks. They drive the same code paths as play, so a
// screenshot is always a real render of the game's own code.
window.__harbor = {
  game,
  audio,
  start: () => game.startGame(),
  launchFull: () => game.debug.launchFull(),
  addBall: (x, y, vx, vy) => game.debug.addBall(x, y, vx, vy),
  multiball: () => game.debug.forceMultiball(),
  gameOver: (score) => game.debug.forceGameOver(score),
  setScore: (v) => game.debug.setScore(v),
  state: () => game.state,
  score: () => game.score,
  balls: () => game.balls.length,
};

// Optional scene presets for screenshots: ?shot=start|play|multiball|end.
function applyShotPreset() {
  const shot = new URLSearchParams(window.location.search).get('shot');
  if (!shot) return;
  if (shot === 'start') return; // attract screen is the default
  if (shot === 'play') {
    game.startGame();
    game.debug.launchFull();
  } else if (shot === 'multiball') {
    game.startGame();
    game.debug.launchFull();
    game.debug.forceMultiball();
  } else if (shot === 'end') {
    game.startGame();
    game.debug.forceGameOver(128400);
  }
}

let last = performance.now();
let lag = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  lag += dt;
  // Fixed 1/120 s steps keep the physics stable on any display.
  while (lag >= 1 / 120) {
    game.update(1 / 120);
    lag -= 1 / 120;
  }
  render(ctx, game);
  requestAnimationFrame(frame);
}

applyShotPreset();
requestAnimationFrame(frame);
