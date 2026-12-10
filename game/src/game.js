// game.js — the pinball rules: states, scoring, combos, multiball and ramps.
// One job: own the table state and advance it one fixed step at a time.
// Physics helpers come from physics.js, geometry from table.js, sounds
// from audio.js. Rendering never happens here.

import { BALL, FLIPPER, SCORE, GAME, SHOOTER } from './config.js';
import { clamp, length, closestOnSegment, collideSegment, collideCircle, collideFlipper } from './physics.js';
import { buildTable, bezierPoint, rampPath } from './table.js';

const STEP = 1 / 240;

function newBall(x, y, vx, vy) {
  return { x, y, vx, vy, r: BALL.radius, ramp: null, trail: [] };
}

function newFlipper(pivot, dir) {
  return {
    pivot,
    dir,
    length: FLIPPER.length,
    radius: FLIPPER.radius,
    angle: FLIPPER.restAngle,
    angularVelocity: 0,
    pressed: false,
  };
}

export function createGame(audio) {
  const table = buildTable();
  const flippers = {
    left: newFlipper(FLIPPER.leftPivot, 1),
    right: newFlipper(FLIPPER.rightPivot, -1),
  };

  const game = {
    table,
    flippers,
    state: 'attract', // attract | serve | play | gameover
    score: 0,
    best: 0,
    ballsLeft: GAME.ballsPerGame,
    balls: [],
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    lamps: { leftRamp: false, rightRamp: false, targetBank: false },
    multiball: false,
    popups: [],
    message: null,
    messageUntil: 0,
    time: 0,
    launchPower: 0,
    launchCharging: false,
    servedBall: null,
  };

  function showMessage(text, ms) {
    game.message = text;
    game.messageUntil = game.time + ms / 1000;
  }

  function popup(x, y, text) {
    game.popups.push({ x, y, text, life: 1 });
    if (game.popups.length > 12) game.popups.shift();
  }

  function addScore(base, x, y) {
    const pts = base * game.multiplier;
    game.score += pts;
    if (x !== undefined) popup(x, y, `+${pts}`);
    return pts;
  }

  function bumpCombo() {
    game.combo += 1;
    game.comboTimer = SCORE.comboWindowMs / 1000;
    const next = Math.min(1 + Math.floor(game.combo / 4), SCORE.comboMax);
    if (next > game.multiplier) {
      game.multiplier = next;
      showMessage(`COMBO x${next}`, 900);
    }
  }

  function serveBall() {
    const ball = newBall(SHOOTER.ballX, SHOOTER.restY, 0, 0);
    game.balls = [ball];
    game.servedBall = ball;
    game.state = 'serve';
    game.launchPower = 0;
  }

  function startGame() {
    game.score = 0;
    game.ballsLeft = GAME.ballsPerGame;
    game.combo = 0;
    game.multiplier = 1;
    game.lamps = { leftRamp: false, rightRamp: false, targetBank: false };
    game.multiball = false;
    game.popups = [];
    table.targets.forEach((t) => { t.lit = false; });
    table.lanes.forEach((l) => { l.lit = false; });
    showMessage('LIGHT ALL 3 HARBOR LAMPS FOR MULTIBALL', 2600);
    serveBall();
  }

  function launchBall() {
    const ball = game.servedBall;
    if (!ball || game.state !== 'serve') return;
    const power = SHOOTER.minPower + game.launchPower * (SHOOTER.maxPower - SHOOTER.minPower);
    ball.vy = -power;
    ball.vx = 0;
    game.state = 'play';
    game.servedBall = null;
    game.launchPower = 0;
    game.launchCharging = false;
    audio.launch();
  }

  function checkLamps() {
    if (game.multiball) return;
    if (game.lamps.leftRamp && game.lamps.rightRamp && game.lamps.targetBank) {
      game.lamps = { leftRamp: false, rightRamp: false, targetBank: false };
      table.targets.forEach((t) => { t.lit = false; });
      game.multiball = true;
      addScore(SCORE.multiballStart, 360, 500);
      const extras = [newBall(300, 220, -140, 60), newBall(420, 220, 140, 60)];
      game.balls.push(...extras);
      showMessage('MULTIBALL!', 2200);
      audio.multiball();
    }
  }

  function drainBall(ball) {
    game.balls = game.balls.filter((b) => b !== ball);
    audio.drain();
    game.combo = 0;
    game.multiplier = 1;
    if (game.balls.length > 0) {
      if (game.balls.length === 1) game.multiball = false;
      return;
    }
    game.multiball = false;
    game.ballsLeft -= 1;
    if (game.ballsLeft > 0) {
      showMessage(`BALL ${GAME.ballsPerGame - game.ballsLeft + 1}`, 1400);
      serveBall();
    } else {
      game.best = Math.max(game.best, game.score);
      game.state = 'gameover';
      // No banner here: the game-over overlay already says it, and a banner
      // would print on top of the final score.
      audio.gameOver();
    }
  }

  function stepFlipper(f, dt) {
    const target = f.pressed ? FLIPPER.activeAngle : FLIPPER.restAngle;
    if (f.pressed) {
      if (f.angle > target) {
        f.angle = Math.max(target, f.angle - FLIPPER.flipSpeed * dt);
        f.angularVelocity = -FLIPPER.flipSpeed;
      } else {
        f.angularVelocity = 0;
      }
    } else if (f.angle < target) {
      f.angle = Math.min(target, f.angle + FLIPPER.returnSpeed * dt);
      f.angularVelocity = FLIPPER.returnSpeed;
    } else {
      f.angularVelocity = 0;
    }
  }

  function kickCircle(ball, cx, cy, r, kick) {
    let nx = ball.x - cx;
    let ny = ball.y - cy;
    const d = length(nx, ny);
    const minD = ball.r + r;
    if (d >= minD || d === 0) return false;
    nx /= d;
    ny /= d;
    ball.x += nx * (minD - d);
    ball.y += ny * (minD - d);
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      ball.vx -= (1 + 0.5) * vn * nx;
      ball.vy -= (1 + 0.5) * vn * ny;
    }
    ball.vx += nx * kick;
    ball.vy += ny * kick;
    return true;
  }

  function hitTarget(ball, target) {
    const cx = clamp(ball.x, target.x - target.w / 2, target.x + target.w / 2);
    const cy = clamp(ball.y, target.y - target.h / 2, target.y + target.h / 2);
    let nx = ball.x - cx;
    let ny = ball.y - cy;
    const d = length(nx, ny);
    if (d >= ball.r) return false;
    if (d === 0) { nx = 0; ny = -1; }
    else { nx /= d; ny /= d; }
    ball.x += nx * (ball.r - d);
    ball.y += ny * (ball.r - d);
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      ball.vx -= 1.6 * vn * nx;
      ball.vy -= 1.6 * vn * ny;
    }
    return true;
  }

  function stepBall(ball, dt) {
    // A ball riding a ramp follows the glowing channel, untouched by gravity.
    if (ball.ramp) {
      const run = ball.ramp;
      run.t += dt / run.def.duration;
      const path = rampPath(run.def);
      const p = bezierPoint(path.start, path.control, path.end, clamp(run.t, 0, 1));
      ball.x = p.x;
      ball.y = p.y;
      ball.vx = 0;
      ball.vy = 0;
      if (run.t >= 1) {
        ball.ramp = null;
        ball.vx = run.def.exitVelocity.x;
        ball.vy = run.def.exitVelocity.y;
        addScore(SCORE.ramp, ball.x, ball.y - 20);
        game.lamps[run.def.name === 'left' ? 'leftRamp' : 'rightRamp'] = true;
        showMessage(`${run.def.name.toUpperCase()} RAMP +${SCORE.ramp * game.multiplier}`, 1100);
        audio.ramp();
        checkLamps();
      }
      return;
    }

    ball.vy += BALL.gravity * dt;
    const speed = length(ball.vx, ball.vy);
    if (speed > BALL.maxSpeed) {
      ball.vx = (ball.vx / speed) * BALL.maxSpeed;
      ball.vy = (ball.vy / speed) * BALL.maxSpeed;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Walls.
    for (const w of table.walls) {
      collideSegment(ball, w.ax, w.ay, w.bx, w.by, BALL.restWall);
    }

    // Flippers.
    collideFlipper(ball, flippers.left);
    collideFlipper(ball, flippers.right);

    // Lantern bumpers.
    for (const b of table.bumpers) {
      if (kickCircle(ball, b.x, b.y, b.r, 300)) {
        b.flash = 1;
        bumpCombo();
        addScore(SCORE.bumper, b.x, b.y - b.r - 8);
        audio.bumper();
      }
    }

    // Slingshots: kick along the hit edge's normal.
    for (const s of table.slings) {
      let hit = false;
      for (const seg of s.segments) {
        const c = closestOnSegment(ball.x, ball.y, seg.ax, seg.ay, seg.bx, seg.by);
        let nx = ball.x - c.x;
        let ny = ball.y - c.y;
        const d = length(nx, ny);
        if (d < ball.r && d > 0) {
          nx /= d;
          ny /= d;
          ball.x += nx * (ball.r - d);
          ball.y += ny * (ball.r - d);
          ball.vx = nx * s.kick + ball.vx * 0.2;
          ball.vy = ny * s.kick + ball.vy * 0.2;
          hit = true;
          break;
        }
      }
      if (hit) {
        s.flash = 1;
        bumpCombo();
        addScore(SCORE.slingshot, ball.x, ball.y - 20);
        audio.sling();
      }
    }

    // Market-stall targets.
    for (const t of table.targets) {
      if (t.cooldown > 0) continue;
      if (hitTarget(ball, t)) {
        t.cooldown = 0.15;
        if (!t.lit) {
          t.lit = true;
          bumpCombo();
          addScore(SCORE.target, t.x, t.y - 24);
          audio.target();
          if (table.targets.every((o) => o.lit)) {
            game.lamps.targetBank = true;
            addScore(SCORE.targetBank, 360, 500);
            showMessage('STALLS COMPLETE! BANK LIT', 1400);
            table.targets.forEach((o) => { o.lit = false; });
            checkLamps();
          }
        } else {
          bumpCombo();
          addScore(SCORE.target, t.x, t.y - 24);
          audio.target();
        }
      }
    }

    // Lighthouse jackpot: a round target at the top, worth a fortune in multiball.
    const j = table.jackpot;
    if (collideCircle(ball, j.x, j.y, j.r, 0.6)) {
      j.flash = 1;
      bumpCombo();
      if (game.multiball) {
        addScore(SCORE.jackpot, j.x, j.y + j.r + 18);
        showMessage(`JACKPOT ${SCORE.jackpot * game.multiplier}!`, 1400);
        audio.jackpot();
      } else {
        addScore(500, j.x, j.y + j.r + 18);
        audio.target();
      }
    }

    // Rollover lane lights.
    for (const lane of table.lanes) {
      if (lane.cooldown > 0) continue;
      const d = length(ball.x - lane.x, ball.y - lane.y);
      if (d < lane.r + ball.r * 0.4) {
        lane.cooldown = 0.6;
        if (!lane.lit) {
          lane.lit = true;
          addScore(SCORE.lane, lane.x, lane.y - 20);
          audio.lane();
        }
      }
    }

    // Ramp entrances: only a fast upward ball rides the channel.
    if (!ball.ramp) {
      for (const key of ['left', 'right']) {
        const ramp = table.ramps[key];
        const e = ramp.entrance;
        if (ball.vy < -400 && ball.x > e.x && ball.x < e.x + e.w && ball.y > e.y && ball.y < e.y + e.h) {
          ball.ramp = { def: ramp, t: 0 };
          break;
        }
      }
    }

    // A weak launch falls back into the shooter lane: serve again.
    if (ball.x > SHOOTER.guideX + 4 && ball.y > 960 && ball.vy > 0 && game.state === 'play') {
      ball.x = SHOOTER.ballX;
      ball.y = SHOOTER.restY;
      ball.vx = 0;
      ball.vy = 0;
      game.servedBall = ball;
      game.state = 'serve';
      return;
    }

    // Drain: below the flippers and past the floor line.
    if (ball.y > GAME.drainY) {
      drainBall(ball);
    }
  }

  function update(dt) {
    game.time += dt;
    if (game.message && game.time > game.messageUntil) game.message = null;
    for (const p of game.popups) p.life -= dt * 0.9;
    game.popups = game.popups.filter((p) => p.life > 0);
    if (game.comboTimer > 0) {
      game.comboTimer -= dt;
      if (game.comboTimer <= 0) {
        game.combo = 0;
        game.multiplier = 1;
      }
    }
    for (const b of table.bumpers) b.flash = Math.max(0, b.flash - dt * 4);
    for (const s of table.slings) s.flash = Math.max(0, s.flash - dt * 4);
    table.jackpot.flash = Math.max(0, table.jackpot.flash - dt * 4);
    for (const t of table.targets) t.cooldown = Math.max(0, t.cooldown - dt);
    for (const l of table.lanes) l.cooldown = Math.max(0, l.cooldown - dt);

    // Flippers always animate, even on the attract screen.
    stepFlipper(flippers.left, dt);
    stepFlipper(flippers.right, dt);

    // Launch charging builds power while held.
    if (game.state === 'serve' && game.launchCharging) {
      game.launchPower = Math.min(1, game.launchPower + dt / 1.1);
    }

    if (game.state === 'attract' || game.state === 'gameover') return;

    let remaining = dt;
    while (remaining > 0) {
      const h = Math.min(STEP, remaining);
      for (const ball of [...game.balls]) {
        // The served ball rests in the shooter lane until launched.
        if (game.state === 'serve' && ball === game.servedBall) continue;
        stepBall(ball, h);
      }
      remaining -= h;
    }

    // Ball trails for motion blur.
    for (const ball of game.balls) {
      ball.trail.unshift({ x: ball.x, y: ball.y });
      if (ball.trail.length > 7) ball.trail.pop();
    }
  }

  function onFlipper(side, down) {
    const f = flippers[side];
    if (!f) return;
    if (down && !f.pressed) audio.flipper();
    f.pressed = down;
  }

  function onAction(action) {
    if (action === 'enter') {
      if (game.state === 'attract' || game.state === 'gameover') startGame();
    }
    if (action === 'restart') {
      if (game.state === 'gameover' || game.state === 'play' || game.state === 'serve') startGame();
    }
    if (action === 'space-down') {
      if (game.state === 'attract' || game.state === 'gameover') startGame();
      else if (game.state === 'serve') game.launchCharging = true;
    }
    if (action === 'space-up') {
      if (game.state === 'serve') launchBall();
    }
    if (action === 'mute') audio.toggleMute();
  }

  // Return the live game object, not a copy: the loop reads state, score and
  // balls from it every frame, so its fields must stay the same object.
  return Object.assign(game, {
    startGame,
    update,
    onFlipper,
    onAction,
    launchBall,
    serveBall,
    // Test and screenshot helpers. They drive the same code paths as play.
    debug: {
      startGame,
      launchFull() {
        if (game.state === 'serve') {
          game.launchPower = 1;
          launchBall();
        }
      },
      addBall(x, y, vx, vy) {
        const b = newBall(x, y, vx, vy);
        game.balls.push(b);
        return b;
      },
      forceMultiball() {
        game.lamps = { leftRamp: true, rightRamp: true, targetBank: true };
        checkLamps();
      },
      forceGameOver(finalScore) {
        game.score = finalScore;
        game.ballsLeft = 0;
        game.balls = [];
        game.best = Math.max(game.best, game.score);
        game.state = 'gameover';
      },
      setScore(v) {
        game.score = v;
      },
    },
  });
}
