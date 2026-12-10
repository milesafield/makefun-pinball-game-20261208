// physics.js — small 2D circle physics for the pinball table.
// One job: move a ball and resolve it against segments, circles and flippers.
// Nothing here knows about score, rules or drawing.

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function length(x, y) {
  return Math.hypot(x, y);
}

// Closest point on segment AB to point P, as {x, y, t} with t in [0, 1].
export function closestOnSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  let t = 0;
  if (lenSq > 0) t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
  return { x: ax + abx * t, y: ay + aby * t, t };
}

// Resolve a ball against a static segment. Returns true when a hit happened.
// Pushes the ball out along the contact normal and reflects the approaching
// velocity with the given restitution.
export function collideSegment(ball, ax, ay, bx, by, restitution) {
  const c = closestOnSegment(ball.x, ball.y, ax, ay, bx, by);
  let nx = ball.x - c.x;
  let ny = ball.y - c.y;
  const d = length(nx, ny);
  if (d >= ball.r || d === 0) return false;
  nx /= d;
  ny /= d;
  ball.x += nx * (ball.r - d);
  ball.y += ny * (ball.r - d);
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
    return true;
  }
  return false;
}

// Resolve a ball against a static circle (a bumper body). Returns true on hit.
export function collideCircle(ball, cx, cy, r, restitution) {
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
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
    return true;
  }
  return false;
}

// A flipper is a rotating segment: pivot, length, angle and angular velocity.
// The tip moves fastest, so a ball struck near the tip flies further.
export function flipperTip(flipper) {
  return {
    x: flipper.pivot.x + Math.cos(flipper.angle) * flipper.length * flipper.dir,
    y: flipper.pivot.y + Math.sin(flipper.angle) * flipper.length,
  };
}

export function flipperSegment(flipper) {
  const tip = flipperTip(flipper);
  return { ax: flipper.pivot.x, ay: flipper.pivot.y, bx: tip.x, by: tip.y };
}

// Velocity of the flipper surface at a point on it, from its angular velocity.
export function flipperPointVelocity(flipper, px, py) {
  const rx = px - flipper.pivot.x;
  const ry = py - flipper.pivot.y;
  // v = omega x r, in 2D: (-omega * ry, omega * rx), omega signed by dir.
  const omega = flipper.angularVelocity * flipper.dir;
  return { x: -omega * ry, y: omega * rx };
}

// Resolve a ball against a moving flipper. Returns true when the flipper
// struck the ball. The flipper's own motion is added to the rebound, so a
// fast snap launches the ball and a resting flipper just holds it.
export function collideFlipper(ball, flipper) {
  const seg = flipperSegment(flipper);
  const c = closestOnSegment(ball.x, ball.y, seg.ax, seg.ay, seg.bx, seg.by);
  let nx = ball.x - c.x;
  let ny = ball.y - c.y;
  const d = length(nx, ny);
  const hitR = ball.r + flipper.radius;
  if (d >= hitR || d === 0) return false;
  nx /= d;
  ny /= d;
  ball.x += nx * (hitR - d);
  ball.y += ny * (hitR - d);
  const pv = flipperPointVelocity(flipper, c.x, c.y);
  const rvx = ball.vx - pv.x;
  const rvy = ball.vy - pv.y;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const restitution = 0.25;
    const nvx = rvx - (1 + restitution) * vn * nx;
    const nvy = rvy - (1 + restitution) * vn * ny;
    ball.vx = nvx + pv.x;
    ball.vy = nvy + pv.y;
    // A snapping flipper adds extra lift, strongest near the tip.
    const snap = Math.abs(flipper.angularVelocity) * c.t * 14;
    if (snap > 0) ball.vy -= snap;
    // A resting flipper holds the ball: damp the slide along its surface
    // so the ball does not roll off the tip while the player aims. While
    // the flipper is snapping or returning, its motion is untouched.
    if (Math.abs(flipper.angularVelocity) < 0.5) {
      const tx = -ny;
      const ty = nx;
      const vt = ball.vx * tx + ball.vy * ty;
      ball.vx -= vt * tx * 0.6;
      ball.vy -= vt * ty * 0.6;
    }
    return true;
  }
  return false;
}

// Flipper angle targets are applied by the game loop: a pressed flipper snaps
// toward its active angle, a released one falls back to rest. The angle itself
// is stored per flipper in game.js, where the side (left/right) is known.
