// Senja Soccer — the match itself: state, rules, clock, goals, stamina.
// One job: own the world and step it forward. Rendering lives in render.js,
// brains in ai.js, raw movement in physics.js.
import { PITCH, GOAL, TEAMS, MATCH_SECONDS, SPEEDS, STAMINA, SHOOT_RANGE, PLAYER_R, BALL_R } from './config.js';
import { dist, clamp, movePlayer, separate, kickBall, updateBall, goalScored, ballOut } from './physics.js';
import { planPlayer, bestPassTarget } from './ai.js';
import { kickSound, whistleSound, cheerSound, blipSound } from './audio.js';

const CONFETTI_COLORS = ['#ffd94a', '#f5a623', '#3a6fd8', '#ffffff', '#ff5a3c', '#7CFC00'];

function formation(teamKey) {
  const dir = TEAMS[teamKey].attack;
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  const gx = teamKey === 'home' ? PITCH.x + 30 : PITCH.x + PITCH.w - 30;
  const spots = [
    { role: 'GK', num: 1, x: gx, y: cy, lane: 0 },
    { role: 'DF', num: 2, x: cx - dir * 290, y: cy - 150, lane: -1 },
    { role: 'DF', num: 3, x: cx - dir * 290, y: cy + 150, lane: 1 },
    { role: 'MF', num: 8, x: cx - dir * 60, y: cy - 60, lane: -1 },
    { role: 'FW', num: 9, x: cx + dir * 150, y: cy + 50, lane: 1 },
  ];
  return spots.map((s) => ({
    team: teamKey,
    teamAttack: dir,
    role: s.role,
    num: s.num,
    x: s.x,
    y: s.y,
    homeX: s.x,
    homeY: s.y,
    lane: s.lane,
    faceX: dir,
    faceY: 0,
    stamina: STAMINA.max,
    holdTime: 0,
  }));
}

export function createWorld() {
  const players = [...formation('home'), ...formation('away')];
  const world = {
    mode: 'title',
    paused: false,
    clock: 0,
    score: { home: 0, away: 0 },
    players,
    ball: { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, free: false, holder: null, shot: false, lastTouch: 'home' },
    active: null,
    possession: 'home',
    goalTimer: 0,
    goalScorer: null,
    outTimer: 0,
    crowd: 0.12,
    confetti: [],
    stats: { shotsHome: 0, shotsAway: 0, passesHome: 0, passesAway: 0 },
    shot: null,
  };
  world.active = players.find((p) => p.team === 'home' && p.role === 'MF');
  world.ball.holder = world.active;
  return world;
}

function nearestPlayer(world, team, x, y, excludeGk = false) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== team) continue;
    if (excludeGk && p.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function switchControl(world) {
  if (world.possession !== 'home') {
    world.active = nearestPlayer(world, 'home', world.ball.x, world.ball.y) || world.active;
    return;
  }
  if (world.ball.holder && world.ball.holder.team === 'home') {
    world.active = world.ball.holder;
  } else {
    world.active = nearestPlayer(world, 'home', world.ball.x, world.ball.y) || world.active;
  }
}

function burstConfetti(world, x, y) {
  for (let i = 0; i < 130; i++) {
    world.confetti.push({
      x: x + (Math.random() - 0.5) * 120,
      y: y + (Math.random() - 0.5) * 60,
      vx: (Math.random() - 0.5) * 260,
      vy: -40 - Math.random() * 220,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      life: 2.2 + Math.random() * 0.8,
    });
  }
}

function kickoff(world, teamKey) {
  const spots = formation('home').concat(formation('away'));
  world.players.forEach((p, i) => {
    p.x = spots[i].x;
    p.y = spots[i].y;
    p.stamina = Math.max(p.stamina, 55);
    p.holdTime = 0;
  });
  world.ball.x = PITCH.x + PITCH.w / 2;
  world.ball.y = PITCH.y + PITCH.h / 2;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.free = false;
  const taker = world.players.find((p) => p.team === teamKey && p.role === 'MF');
  world.ball.holder = taker;
  world.ball.shot = false;
  world.ball.lastTouch = teamKey;
  world.possession = teamKey;
  world.mode = 'play';
  switchControl(world);
}

function doPass(world, from, targetX, targetY) {
  const ball = world.ball;
  const lead = 0.35;
  const tx = targetX + (targetX - from.x) * lead * 0.2;
  const ty = targetY + (targetY - from.y) * lead * 0.2;
  const d = dist(from.x, from.y, tx, ty);
  const speed = Math.min(SPEEDS.pass + d * 0.35, 720);
  kickBall(ball, tx, ty, speed, 0);
  ball.shot = false;
  ball.lastTouch = from.team;
  world.possession = from.team;
  if (from.team === 'home') world.stats.passesHome++;
  else world.stats.passesAway++;
  kickSound(0.45);
}

function doShoot(world, from) {
  const ball = world.ball;
  const goal = from.team === 'home'
    ? { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 }
    : { x: PITCH.x, y: PITCH.y + PITCH.h / 2 };
  const d = dist(from.x, from.y, goal.x, goal.y);
  const spread = clamp(46 - d * 0.06, 8, 46);
  const ty = goal.y + (Math.random() * 2 - 1) * spread;
  const power = clamp(1.15 - d / 900, 0.55, 1.1);
  kickBall(ball, goal.x, ty, SPEEDS.shoot * power, 130 + Math.random() * 90);
  ball.shot = true; // a shot can only be stopped by the goalkeeper
  ball.lastTouch = from.team;
  if (from.team === 'home') world.stats.shotsHome++;
  else world.stats.shotsAway++;
  kickSound(1);
}

function executeAction(world, p, action) {
  if (action === 'pass') {
    const target = bestPassTarget(world, p);
    if (target) doPass(world, p, target.x, target.y);
    else doPass(world, p, p.x + p.teamAttack * 220, p.y);
  } else if (action === 'shoot') {
    doShoot(world, p);
  }
}

function handleGoal(world, teamKey) {
  world.score[teamKey]++;
  world.goalScorer = teamKey;
  world.mode = 'goal';
  world.goalTimer = 2.8;
  world.crowd = 1;
  const gx = teamKey === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  burstConfetti(world, gx, PITCH.y + PITCH.h / 2);
  cheerSound();
  whistleSound('short');
}

function handleOut(world) {
  const ball = world.ball;
  const conceding = ball.lastTouch;
  const takerTeam = conceding === 'home' ? 'away' : 'home';
  // Ball to the nearest edge point; the other team takes the kick-in.
  const x = clamp(ball.x, PITCH.x + 20, PITCH.x + PITCH.w - 20);
  const y = clamp(ball.y, PITCH.y + 20, PITCH.y + PITCH.h - 20);
  const taker = nearestPlayer(world, takerTeam, x, y, true);
  ball.x = taker.x;
  ball.y = taker.y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.free = false;
  ball.holder = taker;
  ball.shot = false;
  ball.lastTouch = takerTeam;
  world.possession = takerTeam;
  world.outTimer = 0.9;
  whistleSound('short');
  switchControl(world);
}

/** One simulation step. Input is read here; rendering never calls this. */
export function update(world, input, dt) {
  dt = Math.min(dt, 0.05);

  // Confetti + crowd always animate.
  for (const c of world.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 300 * dt;
    c.life -= dt;
  }
  world.confetti = world.confetti.filter((c) => c.life > 0);
  world.crowd += (0.12 - world.crowd) * dt * 0.5;

  if (world.mode === 'title') {
    if (input.pressed('Enter') || input.mouse.clicked) {
      world.mode = 'play';
      blipSound();
      whistleSound('short');
    }
    return;
  }
  if (world.mode === 'fulltime') {
    if (input.pressed('KeyR')) {
      const fresh = createWorld();
      Object.assign(world, fresh);
      world.mode = 'play';
      blipSound();
      whistleSound('short');
    }
    return;
  }
  if (input.pressed('KeyP') && world.mode === 'play') {
    world.paused = !world.paused;
    blipSound();
  }
  if (input.pressed('KeyR') && (world.mode === 'play' || world.mode === 'goal')) {
    const fresh = createWorld();
    Object.assign(world, fresh);
    world.mode = 'play';
    blipSound();
    whistleSound('short');
    return;
  }
  if (input.pressed('KeyM')) {
    world.muted = !world.muted;
  }
  if (world.paused) return;

  if (world.mode === 'goal') {
    world.goalTimer -= dt;
    world.clock += dt;
    if (world.goalTimer <= 0) {
      kickoff(world, world.goalScorer === 'home' ? 'away' : 'home');
    }
    return;
  }

  // --- mode 'play' ---
  world.clock += dt;
  if (world.clock >= MATCH_SECONDS) {
    world.clock = MATCH_SECONDS;
    world.mode = 'fulltime';
    whistleSound('long');
    return;
  }
  if (world.outTimer > 0) {
    world.outTimer -= dt;
    return;
  }

  const ball = world.ball;

  // Human control: the active player follows input; sprint drains stamina.
  const me = world.active;
  if (me && world.mode === 'play') {
    const mv = input.moveVector();
    const sprinting = input.sprinting() && (mv.x !== 0 || mv.y !== 0) && me.stamina > 4;
    const factor = STAMINA.minFactor + (1 - STAMINA.minFactor) * (me.stamina / STAMINA.max);
    const speed = (sprinting ? SPEEDS.sprint : SPEEDS.walk) * factor;
    movePlayer(me, mv.x * speed, mv.y * speed, dt);
    if (sprinting) me.stamina = Math.max(0, me.stamina - STAMINA.sprintDrain * dt);
    if (input.pressed('KeyQ')) {
      world.active = nearestPlayer(world, 'home', ball.x, ball.y, true) || me;
    }
    if (ball.holder === me) {
      if (input.pressed('Space')) {
        const target = bestPassTarget(world, me);
        if (target) doPass(world, me, target.x, target.y);
        else doPass(world, me, me.x + me.teamAttack * 240, me.y);
      } else if (input.pressed('KeyS')) {
        doShoot(world, me);
      } else if (input.mouse.clicked) {
        doPass(world, me, input.mouse.x, input.mouse.y);
      }
    }
  }

  // AI for everyone else (and for the human's teammates).
  for (const p of world.players) {
    if (p === world.active) continue;
    const intent = planPlayer(world, p, dt);
    const factor = STAMINA.minFactor + (1 - STAMINA.minFactor) * (p.stamina / STAMINA.max);
    movePlayer(p, intent.vx * factor, intent.vy * factor, dt);
    if (intent.action && ball.holder === p) executeAction(world, p, intent.action);
  }

  // Stamina recovery for everyone not sprinting.
  for (const p of world.players) {
    if (p !== me || !input.sprinting()) {
      p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.regen * dt);
    }
  }

  // Dribbling: the ball rides at the holder's feet.
  if (ball.holder) {
    ball.x = ball.holder.x + ball.holder.faceX * (PLAYER_R + BALL_R - 2);
    ball.y = ball.holder.y + ball.holder.faceY * (PLAYER_R + BALL_R - 2);
    ball.z = 0;
  } else {
    updateBall(ball, dt);
  }

  // Trapping a loose ball. A shot flies past outfielders — only the
  // goalkeeper can stop it; a pass can be trapped or intercepted by anyone.
  if (ball.free) {
    for (const p of world.players) {
      if (ball.shot && p.role !== 'GK') continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      const catchRange = p.role === 'GK' ? 26 : 19;
      if (d < catchRange && (ballSpeed < 720 || p.role === 'GK')) {
        ball.free = false;
        ball.holder = p;
        ball.shot = false;
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
        ball.lastTouch = p.team;
        world.possession = p.team;
        if (p.role === 'GK') p.holdTime = 0;
        switchControl(world);
        break;
      }
    }
  }

  // Tackles: a defender close to the carrier can win the ball.
  if (ball.holder) {
    const carrier = ball.holder;
    for (const p of world.players) {
      if (p.team === carrier.team) continue;
      if (dist(p.x, p.y, carrier.x, carrier.y) < 21 && Math.random() < dt * 1.1) {
        ball.holder = p;
        ball.lastTouch = p.team;
        world.possession = p.team;
        switchControl(world);
        kickSound(0.25);
        break;
      }
    }
  }

  separate(world.players);

  const scored = goalScored(ball);
  if (scored) {
    handleGoal(world, scored);
    return;
  }
  if (ball.free && ballOut(ball)) {
    handleOut(world);
  }
}

export { SHOOT_RANGE };
