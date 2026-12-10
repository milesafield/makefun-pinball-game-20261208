// render.js — every pixel of the Lighthouse Harbor table, drawn on one canvas.
// One job: turn the game state into a picture. It never changes the state.

import { TABLE, COLORS, FLIPPER, SHOOTER } from './config.js';
import { flipperTip } from './physics.js';
import { rampPath } from './table.js';

// Fixed stars, same sky on every load.
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STARS = (() => {
  const rand = mulberry32(20261210);
  const stars = [];
  for (let i = 0; i < 90; i++) {
    stars.push({ x: rand() * TABLE.width, y: rand() * 420, r: rand() * 1.6 + 0.4, tw: rand() * 6.28 });
  }
  return stars;
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, TABLE.height);
  g.addColorStop(0, COLORS.nightTop);
  g.addColorStop(0.55, COLORS.nightBottom);
  g.addColorStop(1, COLORS.water);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, TABLE.width, TABLE.height);
  for (const s of STARS) {
    const a = 0.35 + 0.35 * Math.sin(time * 1.4 + s.tw);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Distant harbor rooftops along the bottom edge, behind the table.
  ctx.fillStyle = '#0a1130';
  ctx.beginPath();
  ctx.moveTo(0, 1080);
  ctx.lineTo(0, 1010);
  ctx.lineTo(90, 1010);
  ctx.lineTo(130, 980);
  ctx.lineTo(210, 980);
  ctx.lineTo(250, 1010);
  ctx.lineTo(470, 1010);
  ctx.lineTo(510, 978);
  ctx.lineTo(590, 978);
  ctx.lineTo(640, 1010);
  ctx.lineTo(720, 1010);
  ctx.lineTo(720, 1080);
  ctx.closePath();
  ctx.fill();
}

function drawFrame(ctx) {
  ctx.strokeStyle = COLORS.frameEdge;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(TABLE.topArcCenterX, TABLE.topArcCenterY, TABLE.topArcRadius, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(TABLE.wallLeft, 360);
  ctx.lineTo(TABLE.wallLeft, 900);
  ctx.lineTo(FLIPPER.leftPivot.x, FLIPPER.leftPivot.y);
  ctx.moveTo(TABLE.wallRight, 360);
  ctx.lineTo(TABLE.wallRight, 946);
  ctx.moveTo(SHOOTER.guideX, 900);
  ctx.lineTo(FLIPPER.rightPivot.x, FLIPPER.rightPivot.y);
  ctx.stroke();
  // Shooter lane divider.
  ctx.strokeStyle = COLORS.brassDark;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(SHOOTER.guideX, SHOOTER.guideTopY);
  ctx.lineTo(SHOOTER.guideX, SHOOTER.guideBottomY);
  ctx.stroke();
}

function drawRamps(ctx, game) {
  for (const key of ['left', 'right']) {
    const ramp = game.table.ramps[key];
    const path = rampPath(ramp);
    const lit = game.lamps[key === 'left' ? 'leftRamp' : 'rightRamp'];
    ctx.save();
    ctx.strokeStyle = lit ? COLORS.lampAmber : COLORS.rampGlow;
    ctx.globalAlpha = lit ? 0.95 : 0.55;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(path.start.x, path.start.y);
    ctx.quadraticCurveTo(path.control.x, path.control.y, path.end.x, path.end.y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#0a1230';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.moveTo(path.start.x, path.start.y);
    ctx.quadraticCurveTo(path.control.x, path.control.y, path.end.x, path.end.y);
    ctx.stroke();
    ctx.restore();
  }
}

function drawLighthouse(ctx, game, time) {
  const j = game.table.jackpot;
  // Rotating beam from the lamp.
  const beamAngle = time * 0.55;
  ctx.save();
  ctx.translate(j.x, j.y);
  ctx.rotate(beamAngle);
  const beam = ctx.createLinearGradient(0, 0, 300, 0);
  beam.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
  beam.addColorStop(1, 'rgba(255, 214, 120, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(300, -26);
  ctx.lineTo(300, 26);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Tower.
  ctx.fillStyle = '#e8ddc0';
  ctx.beginPath();
  ctx.moveTo(j.x - 16, j.y + 62);
  ctx.lineTo(j.x - 11, j.y - 6);
  ctx.lineTo(j.x + 11, j.y - 6);
  ctx.lineTo(j.x + 16, j.y + 62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b33a3a';
  ctx.fillRect(j.x - 13, j.y + 22, 26, 12);
  ctx.fillRect(j.x - 15, j.y + 46, 30, 10);
  // The lamp itself is the jackpot target. Its label sits below the lamp so
  // the word never has to squeeze inside the circle.
  const glow = game.multiball ? 1 : 0.55 + j.flash * 0.45;
  ctx.save();
  ctx.shadowColor = COLORS.lampAmber;
  ctx.shadowBlur = 18 + j.flash * 30;
  ctx.globalAlpha = glow;
  ctx.fillStyle = COLORS.lampAmber;
  ctx.beginPath();
  ctx.arc(j.x, j.y, j.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#3a2a10';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (game.multiball) ctx.fillText('5000', j.x, j.y);
  ctx.fillStyle = COLORS.lampAmber;
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('JACKPOT', j.x, j.y - j.r - 12);
}

function drawBumpers(ctx, game) {
  for (const b of game.table.bumpers) {
    const color = b.name === 'amber' ? COLORS.lampAmber : b.name === 'coral' ? COLORS.lampCoral : COLORS.lampJade;
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12 + b.flash * 34;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.55 + b.flash * 0.45;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#3a2a10';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r - 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#3a2a10';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('100', b.x, b.y);
  }
}

function drawTargets(ctx, game) {
  for (const t of game.table.targets) {
    const x = t.x - t.w / 2;
    const y = t.y - t.h / 2;
    ctx.save();
    if (t.lit) {
      ctx.shadowColor = COLORS.lampAmber;
      ctx.shadowBlur = 16;
    }
    ctx.fillStyle = t.lit ? '#ffb347' : '#27407a';
    roundRect(ctx, x, y, t.w, t.h, 6);
    ctx.fill();
    ctx.restore();
    // Striped market awning on top.
    ctx.fillStyle = '#ff7a59';
    ctx.fillRect(x, y - 8, t.w / 2, 8);
    ctx.fillStyle = '#f4ead2';
    ctx.fillRect(x + t.w / 2, y - 8, t.w / 2, 8);
    ctx.fillStyle = t.lit ? '#3a2a10' : COLORS.text;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STALL', t.x, t.y + 1);
  }
}

function drawSlings(ctx, game) {
  for (const s of game.table.slings) {
    ctx.save();
    if (s.flash > 0) {
      ctx.shadowColor = COLORS.lampCoral;
      ctx.shadowBlur = 20 * s.flash;
    }
    ctx.fillStyle = s.flash > 0 ? '#ff8a6a' : '#1d2f57';
    ctx.strokeStyle = COLORS.brass;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s.points[0].x, s.points[0].y);
    ctx.lineTo(s.points[1].x, s.points[1].y);
    ctx.lineTo(s.points[2].x, s.points[2].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawLanes(ctx, game) {
  for (const lane of game.table.lanes) {
    ctx.save();
    if (lane.lit) {
      ctx.shadowColor = COLORS.lampJade;
      ctx.shadowBlur = 14;
    }
    ctx.fillStyle = lane.lit ? COLORS.lampJade : '#22345f';
    ctx.beginPath();
    ctx.arc(lane.x, lane.y, lane.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = COLORS.brassDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(lane.x, lane.y, lane.r, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawFlipper(ctx, flipper) {
  const tip = flipperTip(flipper);
  ctx.save();
  ctx.strokeStyle = COLORS.brass;
  ctx.lineWidth = flipper.radius * 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(flipper.pivot.x, flipper.pivot.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();
  ctx.fillStyle = COLORS.brassDark;
  ctx.beginPath();
  ctx.arc(flipper.pivot.x, flipper.pivot.y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBall(ctx, ball) {
  for (let i = ball.trail.length - 1; i >= 0; i--) {
    const p = ball.trail[i];
    ctx.globalAlpha = 0.12 * (1 - i / ball.trail.length);
    ctx.fillStyle = COLORS.ballGlow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, ball.r * (1 - i / (ball.trail.length + 2)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.shadowColor = COLORS.ballGlow;
  ctx.shadowBlur = 16;
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(ball.x - 3.5, ball.y - 4, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawHud(ctx, game) {
  ctx.fillStyle = 'rgba(6, 10, 26, 0.72)';
  ctx.fillRect(0, 0, TABLE.width, 64);
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`SCORE ${game.score.toLocaleString('en-US')}`, 18, 24);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`BEST ${Math.max(game.best, game.score).toLocaleString('en-US')}`, 18, 48);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`BALL ${game.ballsLeft}/3`, 702, 24);
  if (game.multiball) {
    ctx.fillStyle = COLORS.lampAmber;
    ctx.fillText('MULTIBALL', 702, 48);
  } else if (game.multiplier > 1) {
    ctx.fillStyle = COLORS.lampCoral;
    ctx.fillText(`COMBO x${game.multiplier}`, 702, 48);
  }
  // Harbor lamps: left ramp, right ramp, stall bank.
  const lamps = [
    { on: game.lamps.leftRamp, label: 'L RAMP' },
    { on: game.lamps.rightRamp, label: 'R RAMP' },
    { on: game.lamps.targetBank, label: 'STALLS' },
  ];
  lamps.forEach((lamp, i) => {
    const x = 300 + i * 60;
    ctx.save();
    if (lamp.on) {
      ctx.shadowColor = COLORS.lampAmber;
      ctx.shadowBlur = 12;
    }
    ctx.fillStyle = lamp.on ? COLORS.lampAmber : '#22345f';
    ctx.beginPath();
    ctx.arc(x, 26, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lamp.label, x, 48);
  });
}

function drawPopups(ctx, game) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of game.popups) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = COLORS.lampAmber;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(p.text, p.x, p.y - (1 - p.life) * 34);
  }
  ctx.globalAlpha = 1;
}

function drawMessage(ctx, game) {
  // The game-over overlay owns that screen; a leftover banner would print
  // across the final score.
  if (!game.message || game.state === 'gameover') return;
  ctx.save();
  ctx.fillStyle = 'rgba(6, 10, 26, 0.78)';
  const w = ctx.measureText(game.message).width + 56;
  roundRect(ctx, 360 - w / 2, 470, w, 52, 12);
  ctx.fill();
  ctx.fillStyle = COLORS.lampAmber;
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(game.message, 360, 497);
  ctx.restore();
}

function drawServeMeter(ctx, game) {
  if (game.state !== 'serve') return;
  const x = 700;
  const top = 700;
  const height = 260;
  ctx.fillStyle = 'rgba(6, 10, 26, 0.72)';
  roundRect(ctx, x - 22, top - 14, 34, height + 28, 8);
  ctx.fill();
  const fillH = height * game.launchPower;
  const g = ctx.createLinearGradient(0, top + height, 0, top);
  g.addColorStop(0, COLORS.lampJade);
  g.addColorStop(1, COLORS.lampCoral);
  ctx.fillStyle = g;
  ctx.fillRect(x - 14, top + height - fillH, 18, fillH);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POWER', x - 5, top - 26);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '13px sans-serif';
  ctx.fillText('HOLD SPACE', 360, 620);
  ctx.fillText('RELEASE TO LAUNCH', 360, 642);
}

function drawAttract(ctx, game) {
  ctx.fillStyle = 'rgba(6, 10, 26, 0.66)';
  ctx.fillRect(0, 64, TABLE.width, TABLE.height - 64);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.lampAmber;
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('LIGHTHOUSE', 360, 420);
  ctx.fillText('HARBOR', 360, 482);
  ctx.fillStyle = COLORS.text;
  ctx.font = '22px sans-serif';
  ctx.fillText('a night-market pinball table', 360, 530);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '17px sans-serif';
  ctx.fillText('Light all 3 harbor lamps for multiball', 360, 580);
  ctx.fillText('Ramps, stalls and the lighthouse pay the most', 360, 606);
  const blink = 0.55 + 0.45 * Math.sin(game.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = COLORS.lampAmber;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('PRESS ENTER OR TAP TO START', 360, 680);
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '15px sans-serif';
  ctx.fillText('Left flipper: ← or Z · Right flipper: → or / · Launch: hold Space', 360, 730);
  ctx.fillText('M mute · R restart', 360, 754);
}

function drawGameOver(ctx, game) {
  ctx.fillStyle = 'rgba(6, 10, 26, 0.72)';
  ctx.fillRect(0, 64, TABLE.width, TABLE.height - 64);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.lampAmber;
  ctx.font = 'bold 48px sans-serif';
  ctx.fillText('GAME OVER', 360, 440);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`FINAL SCORE ${game.score.toLocaleString('en-US')}`, 360, 510);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '20px sans-serif';
  ctx.fillText(`BEST ${game.best.toLocaleString('en-US')}`, 360, 552);
  const blink = 0.55 + 0.45 * Math.sin(game.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = COLORS.lampAmber;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('PRESS R OR ENTER TO PLAY AGAIN', 360, 620);
  ctx.globalAlpha = 1;
}

export function render(ctx, game) {
  drawSky(ctx, game.time);
  drawFrame(ctx);
  drawRamps(ctx, game);
  drawLanes(ctx, game);
  drawSlings(ctx, game);
  drawTargets(ctx, game);
  drawLighthouse(ctx, game, game.time);
  drawBumpers(ctx, game);
  drawFlipper(ctx, game.flippers.left);
  drawFlipper(ctx, game.flippers.right);
  for (const ball of game.balls) drawBall(ctx, ball);
  drawHud(ctx, game);
  drawPopups(ctx, game);
  drawServeMeter(ctx, game);
  drawMessage(ctx, game);
  if (game.state === 'attract') drawAttract(ctx, game);
  if (game.state === 'gameover') drawGameOver(ctx, game);
}
