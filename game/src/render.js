// Senja Soccer — every pixel on screen: stands, crowd, pitch, players,
// ball, scoreboard, banners. One job: draw the world, never change it.
import { VIEW, PITCH, GOAL, TEAMS, GK_COLORS, PLAYER_R, BALL_R } from './config.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Crowd: fixed dots in the stands so every render is stable.
const CROWD_COLORS = ['#f5d7a1', '#e8b4b8', '#a8d8ea', '#f5f5f5', '#ffd166', '#ef8354', '#8ac926', '#ffffff'];
const crowd = [];
{
  const rnd = mulberry32(20261208);
  for (let i = 0; i < 520; i++) {
    const side = Math.floor(rnd() * 4);
    let x;
    let y;
    if (side === 0) { x = 24 + rnd() * (VIEW.w - 48); y = 8 + rnd() * 52; }
    else if (side === 1) { x = 24 + rnd() * (VIEW.w - 48); y = VIEW.h - 60 + rnd() * 52; }
    else if (side === 2) { x = 10 + rnd() * 46; y = 80 + rnd() * (VIEW.h - 160); }
    else { x = VIEW.w - 56 + rnd() * 46; y = 80 + rnd() * (VIEW.h - 160); }
    crowd.push({ x, y, c: CROWD_COLORS[Math.floor(rnd() * CROWD_COLORS.length)], ph: rnd() * Math.PI * 2 });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2e9e4f' : '#2a8f47';
    ctx.fillRect(PITCH.x + (PITCH.w / 14) * i, PITCH.y, PITCH.w / 14 + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line + centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty + goal boxes, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? PITCH.x : PITCH.x + PITCH.w - 150;
    const gy = PITCH.y + PITCH.h / 2 - 150;
    ctx.strokeRect(bx, gy, 150, 300);
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w - 62;
    ctx.strokeRect(gx, PITCH.y + PITCH.h / 2 - 92, 62, 184);
    const px = side === 0 ? PITCH.x + 108 : PITCH.x + PITCH.w - 108;
    ctx.beginPath();
    ctx.arc(px, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH.x, PITCH.y, 0],
    [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
    [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.h / 2;
  const half = GOAL.mouth / 2;
  for (const side of [0, 1]) {
    const gx0 = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
    const gx1 = side === 0 ? PITCH.x : PITCH.x + PITCH.w + GOAL.depth;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(gx0, gx1), cy - half, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 4;
    ctx.strokeRect(Math.min(gx0, gx1), cy - half, GOAL.depth, GOAL.mouth);
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const x = Math.min(gx0, gx1) + (GOAL.depth / 5) * i;
      ctx.beginPath();
      ctx.moveTo(x, cy - half);
      ctx.lineTo(x, cy + half);
      ctx.stroke();
    }
    for (let i = 1; i < 7; i++) {
      const y = cy - half + (GOAL.mouth / 7) * i;
      ctx.beginPath();
      ctx.moveTo(Math.min(gx0, gx1), y);
      ctx.lineTo(Math.max(gx0, gx1), y);
      ctx.stroke();
    }
  }
}

function drawCrowd(ctx, time, excite) {
  for (const d of crowd) {
    const bounce = excite > 0.05 ? Math.abs(Math.sin(time * 9 + d.ph)) * excite * 7 : 0;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y - bounce, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, world, p, time) {
  const team = TEAMS[p.team];
  const isActive = world.active === p;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_R - 2, PLAYER_R, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Active ring + marker.
  if (isActive && world.mode !== 'title') {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 5, 0, Math.PI * 2);
    ctx.stroke();
    const bob = Math.sin(time * 5) * 3;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(p.x - 7, p.y - PLAYER_R - 14 + bob);
    ctx.lineTo(p.x + 7, p.y - PLAYER_R - 14 + bob);
    ctx.lineTo(p.x, p.y - PLAYER_R - 5 + bob);
    ctx.closePath();
    ctx.fill();
    // Stamina bar.
    const w = 34;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - w / 2, p.y - PLAYER_R - 26, w, 5);
    ctx.fillStyle = p.stamina > 35 ? '#7CFC00' : '#ff5a3c';
    ctx.fillRect(p.x - w / 2 + 1, p.y - PLAYER_R - 25, (w - 2) * (p.stamina / 100), 3);
  }
  // Body.
  ctx.fillStyle = p.role === 'GK' ? GK_COLORS[p.team] : team.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.faceX * (PLAYER_R - 2), p.y + p.faceY * (PLAYER_R - 2));
  ctx.stroke();
  // Number.
  ctx.fillStyle = p.role === 'GK' ? '#222' : team.text;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
}

function drawBall(ctx, ball) {
  // Shadow stays on the grass; the ball lifts with z, so a shot visibly rises.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, BALL_R + ball.z * 0.02, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(ball.x, by, 2.2, 0, Math.PI * 2);
  ctx.fill();
  const a = ball.spin;
  for (let i = 0; i < 3; i++) {
    const ang = a + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(ang) * 4.6, by + Math.sin(ang) * 4.6, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawConfetti(ctx, confetti) {
  for (const c of confetti) {
    ctx.fillStyle = c.color;
    ctx.fillRect(c.x, c.y, 5, 8);
  }
}

function minuteOf(world) {
  return Math.min(90, Math.floor((world.clock / 120) * 90) + 1);
}

function drawScoreboard(ctx, world) {
  const w = 460;
  const x = (VIEW.w - w) / 2;
  const y = 10;
  ctx.fillStyle = 'rgba(8,20,12,0.85)';
  roundRect(ctx, x, y, w, 52, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAMS.home.color;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('SENJA', x + 78, y + 20);
  ctx.fillStyle = TEAMS.away.color;
  ctx.fillText('FAJAR', x + w - 78, y + 20);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`${world.score.home} - ${world.score.away}`, x + w / 2, y + 20);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#cfe8d4';
  const mm = String(Math.floor(world.clock / 60)).padStart(2, '0');
  const ss = String(Math.floor(world.clock % 60)).padStart(2, '0');
  ctx.fillText(`${minuteOf(world)}'  •  ${mm}:${ss}`, x + w / 2, y + 42);
}

function drawHints(ctx) {
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'WASD / Panah gerak  •  SPASI oper  •  S tembak  •  KLIK oper ke titik  •  SHIFT sprint  •  Q ganti pemain  •  P jeda  •  R ulang  •  M suara',
    VIEW.w / 2,
    VIEW.h - 12,
  );
}

function banner(ctx, title, sub) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, VIEW.h / 2 - 78, VIEW.w, 156);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(title, VIEW.w / 2, VIEW.h / 2 - 18);
  if (sub) {
    ctx.fillStyle = '#fff';
    ctx.font = '22px sans-serif';
    ctx.fillText(sub, VIEW.w / 2, VIEW.h / 2 + 42);
  }
}

export function draw(ctx, world, time) {
  // Stands.
  ctx.fillStyle = '#123f22';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawCrowd(ctx, time, world.crowd);
  drawPitch(ctx);
  drawGoals(ctx);
  drawConfetti(ctx, world.confetti);
  for (const p of world.players) drawPlayer(ctx, world, p, time);
  drawBall(ctx, world.ball);
  drawScoreboard(ctx, world);
  drawHints(ctx);

  if (world.mode === 'title') {
    ctx.fillStyle = 'rgba(4,18,9,0.72)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText('SENJA SOCCER', VIEW.w / 2, 218);
    ctx.fillStyle = '#fff';
    ctx.font = '24px sans-serif';
    ctx.fillText('SENJA FC vs FAJAR FC  •  5 lawan 5  •  90 menit dalam 2 menit', VIEW.w / 2, 278);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#cfe8d4';
    ctx.fillText('WASD / Panah — gerak     SPASI — oper     S — tembak     KLIK — oper ke titik', VIEW.w / 2, 330);
    ctx.fillText('SHIFT — sprint (stamina)     Q — ganti pemain     P — jeda     R — ulang', VIEW.w / 2, 360);
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('TEKAN ENTER ATAU KLIK UNTUK MULAI', VIEW.w / 2, 440);
  } else if (world.mode === 'goal') {
    banner(ctx, 'GOOOL!', `${world.goalScorer === 'home' ? 'SENJA FC' : 'FAJAR FC'} mencetak gol — ${world.score.home} : ${world.score.away}`);
  } else if (world.mode === 'fulltime') {
    ctx.fillStyle = 'rgba(4,18,9,0.78)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('FULL TIME', VIEW.w / 2, 210);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(`SENJA FC ${world.score.home} — ${world.score.away} FAJAR FC`, VIEW.w / 2, 290);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#cfe8d4';
    const winner = world.score.home > world.score.away ? 'SENJA FC MENANG!' : world.score.home < world.score.away ? 'FAJAR FC MENANG!' : 'IMBANG!';
    ctx.fillText(winner, VIEW.w / 2, 348);
    ctx.fillText(
      `Tembakan  ${world.stats.shotsHome} : ${world.stats.shotsAway}    •    Operan  ${world.stats.passesHome} : ${world.stats.passesAway}`,
      VIEW.w / 2,
      392,
    );
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('TEKAN R UNTUK MAIN LAGI', VIEW.w / 2, 452);
  }
  if (world.paused && world.mode === 'play') banner(ctx, 'JEDA', 'Tekan P untuk lanjut');
}
