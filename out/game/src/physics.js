// Senja Soccer — pure movement and ball physics, no game rules here.
import { PITCH, GOAL, BALL_R, PLAYER_R, SPEEDS } from './config.js';

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Move a player by a desired velocity, kept inside the pitch. */
export function movePlayer(p, vx, vy, dt) {
  p.x = clamp(p.x + vx * dt, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
  p.y = clamp(p.y + vy * dt, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
  if (vx !== 0 || vy !== 0) {
    p.faceX = vx / Math.hypot(vx, vy);
    p.faceY = vy / Math.hypot(vx, vy);
  }
}

/** Gentle separation so players never stack on one spot. */
export function separate(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

/** Launch the ball toward a point with a given speed; z lifts it (a shot rises). */
export function kickBall(ball, tx, ty, speed, lift = 0) {
  const d = Math.max(1, dist(ball.x, ball.y, tx, ty));
  ball.vx = ((tx - ball.x) / d) * speed;
  ball.vy = ((ty - ball.y) / d) * speed;
  ball.vz = lift;
  ball.free = true;
  ball.holder = null;
}

/** Ball step: friction, height arc, bounce off the posts, never leaves the world. */
export function updateBall(ball, dt) {
  if (!ball.free) return;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= 520 * dt; // gravity pulls the rise back down
  if (ball.z < 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  const decay = Math.pow(SPEEDS.ballFriction, dt);
  ball.vx *= decay;
  ball.vy *= decay;
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > SPEEDS.ballMax) {
    ball.vx = (ball.vx / sp) * SPEEDS.ballMax;
    ball.vy = (ball.vy / sp) * SPEEDS.ballMax;
  }
  // Posts: the ball bounces off the goal frame, it never passes through it.
  const cy = PITCH.y + PITCH.h / 2;
  const half = GOAL.mouth / 2;
  for (const gx of [PITCH.x, PITCH.x + PITCH.w]) {
    for (const py of [cy - half, cy + half]) {
      const d = dist(ball.x, ball.y, gx, py);
      if (d < BALL_R + 4 && d > 0.01) {
        const nx = (ball.x - gx) / d;
        const ny = (ball.y - py) / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
        }
      }
    }
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
}

/** True when the ball has fully crossed a goal line inside the mouth. */
export function goalScored(ball) {
  const cy = PITCH.y + PITCH.h / 2;
  const half = GOAL.mouth / 2;
  if (ball.y < cy - half || ball.y > cy + half) return null;
  if (ball.x < PITCH.x - GOAL.depth) return 'away'; // home's goal, away scores
  if (ball.x > PITCH.x + PITCH.w + GOAL.depth) return 'home';
  return null;
}

/** True when the ball left the pitch somewhere other than a goal. */
export function ballOut(ball) {
  const cy = PITCH.y + PITCH.h / 2;
  const half = GOAL.mouth / 2;
  const inMouth = ball.y >= cy - half && ball.y <= cy + half;
  if (inMouth && (ball.x < PITCH.x - 4 || ball.x > PITCH.x + PITCH.w + 4)) return false;
  return (
    ball.x < PITCH.x - 24 ||
    ball.x > PITCH.x + PITCH.w + 24 ||
    ball.y < PITCH.y - 24 ||
    ball.y > PITCH.y + PITCH.h + 24
  );
}
