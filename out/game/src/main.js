// Senja Soccer — boot + frame loop + ?shot= presets for screenshots.
// One job: wire input, world and renderer together, then run the match.
import { VIEW, PITCH } from './config.js';
import { Input } from './input.js';
import { createWorld, update } from './game.js';
import { draw } from './render.js';
import { unlockAudio, setMuted } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');

const input = new Input(canvas);
const world = createWorld();

/** Deterministic scenes for screenshots — real renders of the game's own code. */
function applyShotPreset(shot) {
  if (!shot) return;
  world.shot = shot;
  const cy = PITCH.y + PITCH.h / 2;
  if (shot === 'start') {
    // Kickoff: both teams in formation, Senja's midfielder on the ball.
    world.mode = 'play';
    world.clock = 0;
  } else if (shot === 'play') {
    // Mid-match: Senja lead 1-0, their forward dribbling at the Fajar box.
    world.mode = 'play';
    world.clock = 62;
    world.score = { home: 1, away: 0 };
    const fw = world.players.find((p) => p.team === 'home' && p.role === 'FW');
    fw.x = PITCH.x + 820;
    fw.y = cy - 30;
    fw.faceX = 1;
    fw.faceY = 0;
    world.ball.holder = fw;
    world.ball.lastTouch = 'home';
    world.possession = 'home';
    world.active = fw;
    const foe = world.players.find((p) => p.team === 'away' && p.role === 'DF');
    foe.x = PITCH.x + 900;
    foe.y = cy + 10;
  } else if (shot === 'goal') {
    // Just scored: Senja 2-1, GOOL banner, confetti, crowd on its feet.
    world.mode = 'goal';
    world.clock = 84;
    world.score = { home: 2, away: 1 };
    world.goalScorer = 'home';
    world.goalTimer = 2.8;
    world.crowd = 1;
    for (let i = 0; i < 130; i++) {
      world.confetti.push({
        x: PITCH.x + PITCH.w - 100 + (Math.random() - 0.5) * 200,
        y: cy + (Math.random() - 0.5) * 120,
        vx: (Math.random() - 0.5) * 200,
        vy: -40 - Math.random() * 200,
        color: ['#ffd94a', '#f5a623', '#3a6fd8', '#ffffff', '#ff5a3c'][i % 5],
        life: 2.5,
      });
    }
  } else if (shot === 'end') {
    // Full time: Senja win 2-1, final stats on the board.
    world.mode = 'fulltime';
    world.clock = 120;
    world.score = { home: 2, away: 1 };
    world.stats = { shotsHome: 9, shotsAway: 6, passesHome: 41, passesAway: 33 };
  }
}

const params = new URLSearchParams(window.location.search);
applyShotPreset(params.get('shot'));

// Debug handle for automated playtests (read-only state inspection).
window.__senja = world;

window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

let last = performance.now();
let time = 0;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  time += dt;
  if (input.pressed('KeyM')) setMuted(!world.muted);
  update(world, input, dt);
  draw(ctx, world, time);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
