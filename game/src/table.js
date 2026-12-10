// table.js — the pinball table's fixed geometry, built once from config.
// One job: turn the layout numbers into the walls, guides and sensors the
// game loop collides against. Nothing here moves or scores.

import { TABLE, BUMPERS, SLINGSHOTS, TARGETS, LANES, SHOOTER, RAMPS, JACKPOT, FLIPPER } from './config.js';

function arcSegments(cx, cy, r, fromAngle, toAngle, step) {
  const pts = [];
  for (let a = fromAngle; a <= toAngle + 1e-9; a += step) {
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    segs.push({ ax: pts[i].x, ay: pts[i].y, bx: pts[i + 1].x, by: pts[i + 1].y });
  }
  return segs;
}

export function buildTable() {
  const walls = [];
  // Top arc: a half circle over the table, from the left wall to the right.
  walls.push(...arcSegments(TABLE.topArcCenterX, TABLE.topArcCenterY, TABLE.topArcRadius, Math.PI, Math.PI * 2, Math.PI / 24));
  // Side walls. The right wall runs down to the bottom of the shooter guide
  // so the lane stays enclosed on both sides.
  walls.push({ ax: TABLE.wallLeft, ay: 360, bx: TABLE.wallLeft, by: 900 });
  walls.push({ ax: TABLE.wallRight, ay: 360, bx: TABLE.wallRight, by: 946 });
  // Return guides funnel the ball down onto the flippers. Each guide ends
  // exactly at its flipper's pivot: ending it below the pivot wedges the
  // ball in the corner between guide and flipper, where it sticks forever.
  walls.push({ ax: TABLE.wallLeft, ay: 900, bx: FLIPPER.leftPivot.x, by: FLIPPER.leftPivot.y });
  walls.push({ ax: SHOOTER.guideX, ay: 900, bx: FLIPPER.rightPivot.x, by: FLIPPER.rightPivot.y });
  // Shooter lane: a guide wall and a floor for the ball to rest on.
  walls.push({ ax: SHOOTER.guideX, ay: SHOOTER.guideTopY, bx: SHOOTER.guideX, by: SHOOTER.guideBottomY });
  walls.push({ ax: SHOOTER.guideX, ay: SHOOTER.floorY, bx: TABLE.wallRight, by: SHOOTER.floorY });

  // Slingshots are triangles: three segments each.
  const slings = SLINGSHOTS.map((s) => {
    const segs = [];
    for (let i = 0; i < s.points.length; i++) {
      const p = s.points[i];
      const q = s.points[(i + 1) % s.points.length];
      segs.push({ ax: p.x, ay: p.y, bx: q.x, by: q.y });
    }
    return { name: s.name, points: s.points, segments: segs, kick: s.kick, flash: 0 };
  });

  return {
    walls,
    bumpers: BUMPERS.map((b) => ({ ...b, flash: 0 })),
    slings,
    targets: TARGETS.map((t) => ({ ...t, lit: false, cooldown: 0 })),
    lanes: LANES.map((l) => ({ ...l, lit: false, cooldown: 0 })),
    jackpot: { ...JACKPOT, flash: 0 },
    ramps: {
      left: { ...RAMPS.left, control: { x: 360, y: 60 } },
      right: { ...RAMPS.right, control: { x: 360, y: 60 } },
    },
  };
}

// Point on a quadratic bezier at t, for the ramp runs.
export function bezierPoint(p0, c, p1, t) {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x,
    y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y,
  };
}

// Ramp run start and end points, for drawing the glowing channel.
export function rampPath(ramp) {
  const start = ramp.name === 'left'
    ? { x: ramp.entrance.x + ramp.entrance.w / 2, y: ramp.entrance.y + ramp.entrance.h / 2 }
    : { x: ramp.entrance.x + ramp.entrance.w / 2, y: ramp.entrance.y + ramp.entrance.h / 2 };
  return { start, control: ramp.control, end: ramp.exit };
}
