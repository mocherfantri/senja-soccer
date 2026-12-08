// Senja Soccer — brains for every player the human does not control.
// One job: given the world, return each AI player's intent (move + action).
// The game executes the actions; this file never mutates the world.
import { PITCH, GOAL, SHOOT_RANGE, PASS_RANGE, SPEEDS } from './config.js';
import { dist, clamp } from './physics.js';

function goalCentre(teamKey) {
  const cy = PITCH.y + PITCH.h / 2;
  return teamKey === 'home'
    ? { x: PITCH.x + PITCH.w, y: cy }
    : { x: PITCH.x, y: cy };
}

function ownGoalCentre(teamKey) {
  const cy = PITCH.y + PITCH.h / 2;
  return teamKey === 'home'
    ? { x: PITCH.x, y: cy }
    : { x: PITCH.x + PITCH.w, y: cy };
}

/** Best pass target for a carrier: the most open teammate up the pitch. */
export function bestPassTarget(world, carrier) {
  const mates = world.players.filter((p) => p.team === carrier.team && p !== carrier && p.role !== 'GK');
  let best = null;
  let bestScore = -Infinity;
  const goal = goalCentre(carrier.team);
  for (const m of mates) {
    const d = dist(carrier.x, carrier.y, m.x, m.y);
    if (d > PASS_RANGE) continue;
    // Prefer moving the ball forward and toward open space.
    const forward = (m.x - carrier.x) * carrier.teamAttack;
    const nearestFoe = Math.min(
      ...world.players.filter((p) => p.team !== carrier.team).map((p) => dist(m.x, m.y, p.x, p.y)),
    );
    const score = forward * 1.4 + nearestFoe * 1.1 - d * 0.25 + dist(m.x, m.y, goal.x, goal.y) * -0.05;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

/**
 * Plan one AI player's movement + action for this frame.
 * Returns { vx, vy, action } where action is 'pass' | 'shoot' | null.
 */
export function planPlayer(world, p, dt) {
  const ball = world.ball;
  const hasBall = ball.holder === p;
  const myBall = ball.holder && ball.holder.team === p.team;
  const goal = goalCentre(p.team);
  const ownGoal = ownGoalCentre(p.team);
  let tx = p.homeX;
  let ty = p.homeY;
  let speed = SPEEDS.ai;
  let action = null;

  if (p.role === 'GK') {
    // Track the ball along the goal line; dive when a shot is coming in.
    const gx = p.team === 'home' ? PITCH.x + 16 : PITCH.x + PITCH.w - 16;
    const cy = PITCH.y + PITCH.h / 2;
    tx = gx;
    ty = clamp(ball.y, cy - GOAL.mouth / 2 + 10, cy + GOAL.mouth / 2 - 10);
    const incoming =
      ball.free && Math.hypot(ball.vx, ball.vy) > 260 && dist(ball.x, ball.y, gx, ty) < 190;
    if (incoming) {
      tx = ball.x;
      ty = ball.y;
      speed = SPEEDS.gk;
    }
    if (hasBall) {
      // Hold it a beat, then distribute up the pitch.
      p.holdTime = (p.holdTime || 0) + dt;
      if (p.holdTime > 0.9) {
        action = 'pass';
        p.holdTime = 0;
      }
    }
  } else if (hasBall) {
    // Dribble at the goal; shoot in range, pass when pressed.
    const dGoal = dist(p.x, p.y, goal.x, goal.y);
    const nearestFoe = Math.min(
      ...world.players.filter((q) => q.team !== p.team).map((q) => dist(p.x, p.y, q.x, q.y)),
    );
    if (dGoal < SHOOT_RANGE && Math.abs(p.y - goal.y) < 240) {
      action = 'shoot';
    } else if (nearestFoe < 46) {
      action = 'pass';
    }
    // Veer around the nearest defender instead of running straight into them.
    const foe = world.players
      .filter((q) => q.team !== p.team)
      .sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y))[0];
    tx = goal.x;
    ty = goal.y;
    if (foe && dist(p.x, p.y, foe.x, foe.y) < 90) {
      const side = p.y < foe.y ? -1 : 1;
      ty = clamp(p.y + side * 120, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    }
    speed = SPEEDS.ai + 18;
  } else if (myBall) {
    // Support: push up the pitch to a spot ahead of the ball.
    const dir = p.team === 'home' ? 1 : -1;
    tx = clamp(ball.x + dir * (90 + p.lane * 60), PITCH.x + 60, PITCH.x + PITCH.w - 60);
    ty = clamp(p.homeY + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.35, PITCH.y + 40, PITCH.y + PITCH.h - 40);
    speed = SPEEDS.ai + 8;
  } else {
    // Defending: nearest outfielder presses the ball, the rest fall goal-side.
    const foes = world.players.filter((q) => q.team !== p.team && q.role !== 'GK');
    const presser = [...foes].sort(
      (a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y),
    )[0];
    if (presser === p) {
      tx = ball.x;
      ty = ball.y;
      speed = SPEEDS.ai + 22;
    } else {
      const dir = p.team === 'home' ? -1 : 1;
      tx = clamp(ball.x + dir * (120 + p.lane * 40), PITCH.x + 40, PITCH.x + PITCH.w - 40);
      ty = clamp(p.homeY * 0.6 + ball.y * 0.4, PITCH.y + 40, PITCH.y + PITCH.h - 40);
      // Stay between the ball and our own goal.
      const gx = ownGoal.x;
      tx = p.team === 'home' ? Math.min(tx, ball.x) : Math.max(tx, ball.x);
      void gx;
    }
  }

  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) return { vx: 0, vy: 0, action };
  const s = Math.min(speed, (d / Math.max(dt, 0.001)) * 0.9);
  return { vx: (dx / d) * Math.min(speed, s), vy: (dy / d) * Math.min(speed, s), action };
}
