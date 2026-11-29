// Tumbleworks renderer: everything on screen is drawn in code — sky, yard,
// parts, toolbar and overlays. One canvas, one fixed 1280x720 stage.
import { FLAG_X, GAP_X0, GAP_X1, GROUND_Y, HEIGHT_LINE_Y, HUD_H, MATERIALS, TOOLBAR_Y, TOOLS, PRESETS, VIEW_H, VIEW_W } from './config.js';
import { bodyVertices } from './physics.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

// Toolbar geometry, shared with the hit test the main loop uses.
export function toolbarLayout() {
  const tools = TOOLS.map((t, i) => ({ id: t.id, label: t.label, key: t.key, x: 12 + i * 72, y: TOOLBAR_Y + 8, w: 68, h: 54 }));
  const presets = PRESETS.map((p, i) => ({ id: p.id, label: p.label, x: 668 + i * 64, y: TOOLBAR_Y + 8, w: 60, h: 54 }));
  return {
    tools,
    presets,
    gravity: { x: 932, y: TOOLBAR_Y + 14, w: 108, h: 12, label: 'Gravity' },
    wind: { x: 1052, y: TOOLBAR_Y + 14, w: 108, h: 12, label: 'Wind' },
    launch: { x: 1172, y: TOOLBAR_Y + 8, w: 96, h: 54, label: 'LAUNCH' },
  };
}

export function hitToolbar(x, y) {
  if (y < TOOLBAR_Y) return null;
  const lay = toolbarLayout();
  for (const t of lay.tools) {
    if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) return { kind: 'tool', id: t.id };
  }
  for (const p of lay.presets) {
    if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) return { kind: 'preset', id: p.id };
  }
  for (const key of ['gravity', 'wind']) {
    const s = lay[key];
    if (x >= s.x - 4 && x <= s.x + s.w + 4 && y >= s.y - 10 && y <= s.y + 26) {
      return { kind: 'slider', id: key, frac: Math.max(0, Math.min(1, (x - s.x) / s.w)) };
    }
  }
  const L = lay.launch;
  if (x >= L.x && x <= L.x + L.w && y >= L.y && y <= L.y + L.h) return { kind: 'button', id: 'launch' };
  return { kind: 'none' };
}

// Top-bar action buttons (pause / clear / bombs / mute).
export function hudButtons() {
  const labels = [
    { id: 'pause', label: 'II Pause' },
    { id: 'clear', label: 'Clear' },
    { id: 'bombs', label: 'Detonate' },
    { id: 'mute', label: 'Sound' },
  ];
  let x = VIEW_W - 12;
  const out = [];
  for (const b of labels) {
    const w = 84;
    x -= w;
    out.push({ ...b, x, y: 8, w, h: 30 });
    x -= 8;
  }
  return out;
}

export function hitHud(x, y) {
  if (y > HUD_H) return null;
  for (const b of hudButtons()) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

export function createRenderer(canvas) {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSky(time) {
    const g = ctx.createLinearGradient(0, 0, 0, TOOLBAR_Y);
    g.addColorStop(0, '#6fb7e8');
    g.addColorStop(0.6, '#bfe3f5');
    g.addColorStop(1, '#eaf6ff');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, TOOLBAR_Y);
    // Sun.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(1120, 92, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,217,77,0.35)';
    ctx.beginPath();
    ctx.arc(1120, 92, 54, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 340 + time * 12) % 1500) - 110;
      const cy = 70 + i * 42;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 52, 18, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34, cy + 6, 38, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant hills.
    ctx.fillStyle = '#9ccb8b';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(220, 470, 460, GROUND_Y);
    ctx.quadraticCurveTo(760, 500, 1000, GROUND_Y);
    ctx.quadraticCurveTo(1160, 520, VIEW_W, GROUND_Y);
    ctx.lineTo(VIEW_W, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }

  function drawGround() {
    // The gap: a dark pit between the two yards.
    ctx.fillStyle = '#2c2118';
    ctx.fillRect(GAP_X0, GROUND_Y, GAP_X1 - GAP_X0, TOOLBAR_Y - GROUND_Y);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(GAP_X0, GROUND_Y, GAP_X1 - GAP_X0, 6);
    // Dirt platforms with a grass lip.
    for (const [x0, x1] of [[0, GAP_X0], [GAP_X1, VIEW_W]]) {
      ctx.fillStyle = '#8a5a26';
      ctx.fillRect(x0, GROUND_Y, x1 - x0, TOOLBAR_Y - GROUND_Y);
      ctx.fillStyle = '#6f4520';
      for (let x = x0 + 14; x < x1; x += 46) {
        ctx.fillRect(x, GROUND_Y + 16, 5, 5);
        ctx.fillRect(x + 22, GROUND_Y + 30, 5, 5);
      }
      ctx.fillStyle = '#5da24a';
      ctx.fillRect(x0, GROUND_Y, x1 - x0, 10);
      ctx.fillStyle = '#7cc45f';
      ctx.fillRect(x0, GROUND_Y, x1 - x0, 4);
    }
    // Height challenge line.
    ctx.strokeStyle = 'rgba(228,60,60,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(0, HEIGHT_LINE_Y);
    ctx.lineTo(VIEW_W, HEIGHT_LINE_Y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#e43c3c';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('▲ RED LINE — build above it!', 14, HEIGHT_LINE_Y - 8);
    // Flag on the far yard.
    ctx.strokeStyle = '#5b4636';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(FLAG_X, GROUND_Y);
    ctx.lineTo(FLAG_X, GROUND_Y - 120);
    ctx.stroke();
    ctx.fillStyle = '#e43c3c';
    ctx.beginPath();
    ctx.moveTo(FLAG_X, GROUND_Y - 120);
    ctx.lineTo(FLAG_X + 52, GROUND_Y - 104);
    ctx.lineTo(FLAG_X, GROUND_Y - 88);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5b4636';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('FLAG', FLAG_X - 8, GROUND_Y + 26);
    // Gap label.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE GAP — bridge it!', (GAP_X0 + GAP_X1) / 2, GROUND_Y + 26);
    ctx.textAlign = 'left';
  }

  function drawBody(b) {
    const mat = MATERIALS[b.kind] || MATERIALS.box;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    if (b.shape === 'circle') {
      ctx.fillStyle = mat.edge;
      ctx.beginPath();
      ctx.arc(0, 0, b.r + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mat.fill;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      if (b.kind === 'ball') {
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, b.r * 0.55, -0.6, 1.2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(-b.r * 0.35, -b.r * 0.4, b.r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'wheel') {
        ctx.strokeStyle = '#d7dde6';
        ctx.lineWidth = 4;
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * (b.r - 5), Math.sin(a) * (b.r - 5));
          ctx.stroke();
        }
        ctx.fillStyle = '#e8ecf2';
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e4572e';
        ctx.beginPath();
        ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'bomb') {
        ctx.fillStyle = '#3a3d47';
        ctx.fillRect(-2, -b.r - 10, 4, 10);
        ctx.fillStyle = '#ff9f1c';
        ctx.beginPath();
        ctx.arc(0, -b.r - 12, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.arc(-b.r * 0.35, -b.r * 0.35, b.r * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const hw = b.w / 2;
      const hh = b.h / 2;
      ctx.fillStyle = mat.edge;
      rr(-hw - 2, -hh - 2, b.w + 4, b.h + 4, 5);
      ctx.fill();
      ctx.fillStyle = mat.fill;
      rr(-hw, -hh, b.w, b.h, 4);
      ctx.fill();
      if (b.kind === 'plank') {
        ctx.strokeStyle = 'rgba(90,50,10,0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-hw + 8, 0);
        ctx.lineTo(hw - 8, 0);
        ctx.stroke();
        ctx.fillStyle = '#5b4636';
        ctx.beginPath();
        ctx.arc(-hw + 10, 0, 3, 0, Math.PI * 2);
        ctx.arc(hw - 10, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'box') {
        ctx.strokeStyle = 'rgba(90,50,10,0.6)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-hw, -hh);
        ctx.lineTo(hw, hh);
        ctx.moveTo(hw, -hh);
        ctx.lineTo(-hw, hh);
        ctx.stroke();
      } else if (b.kind === 'rocket') {
        ctx.fillStyle = '#e4572e';
        ctx.beginPath();
        ctx.moveTo(0, -hh - 12);
        ctx.lineTo(-12, -hh + 6);
        ctx.lineTo(12, -hh + 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#3a6fd8';
        ctx.beginPath();
        ctx.arc(0, -4, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e4572e';
        ctx.fillRect(-hw - 6, hh - 14, 6, 14);
        ctx.fillRect(hw, hh - 14, 6, 14);
        if (b.thrusting && b.thrustTime > 0) {
          ctx.fillStyle = '#ff9f1c';
          ctx.beginPath();
          ctx.moveTo(-8, hh);
          ctx.lineTo(0, hh + 34);
          ctx.lineTo(8, hh);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffd166';
          ctx.beginPath();
          ctx.moveTo(-4, hh);
          ctx.lineTo(0, hh + 20);
          ctx.lineTo(4, hh);
          ctx.closePath();
          ctx.fill();
        }
      } else if (b.kind === 'steel') {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(-hw + 4, -hh + 4, b.w - 8, 5);
        ctx.fillStyle = '#2f3642';
        for (const [rx, ry] of [[-hw + 8, -hh + 8], [hw - 8, -hh + 8], [-hw + 8, hh - 8], [hw - 8, hh - 8]]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawSprings(world) {
    for (const c of world.constraints) {
      if (c.type !== 'spring') continue;
      const a = c.a;
      const b = c.b;
      ctx.strokeStyle = '#2f9e44';
      ctx.lineWidth = 3;
      ctx.beginPath();
      const segs = 8;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t + (i % 2 === 0 ? 0 : 7);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (const c of world.constraints) {
      if (c.type !== 'pin') continue;
      ctx.fillStyle = '#2f3642';
      ctx.beginPath();
      ctx.arc(c.b.x, c.b.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGhost(world, mouse) {
    if (!world.ghost) return;
    const g = world.ghost;
    ctx.save();
    ctx.globalAlpha = 0.55;
    if (g.kind === 'plank') {
      const len = Math.hypot(g.x2 - g.x1, g.y2 - g.y1);
      const ang = Math.atan2(g.y2 - g.y1, g.x2 - g.x1);
      ctx.translate(g.x1, g.y1);
      ctx.rotate(ang);
      ctx.fillStyle = '#c98f4e';
      rr(0, -8, Math.max(20, len), 16, 4);
      ctx.fill();
      ctx.fillStyle = '#5b4636';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(`${Math.round(len)} px`, 6, -14);
    } else {
      ctx.translate(mouse.x, mouse.y);
      ctx.fillStyle = '#e4572e';
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHud(world, screen, muted) {
    ctx.fillStyle = '#22303e';
    ctx.fillRect(0, 0, VIEW_W, HUD_H);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TUMBLEWORKS', 14, 29);
    ctx.fillStyle = '#9fc3d8';
    ctx.font = '13px sans-serif';
    ctx.fillText('Gravity Yard', 176, 29);
    const chips = [
      ['Tower', world.challenges.tower],
      ['Bridge', world.challenges.bridge],
      ['Flag', world.challenges.flag],
    ];
    let cx = 300;
    ctx.font = 'bold 12px sans-serif';
    for (const [label, ok] of chips) {
      ctx.fillStyle = ok ? '#2f9e44' : '#3d4c5c';
      rr(cx, 10, 72, 26, 13);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(`${ok ? '✓ ' : ''}${label}`, cx + 9, 28);
      cx += 78;
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`SCORE ${world.score}`, 556, 21);
    ctx.font = '11px sans-serif';
    ctx.fillStyle = '#cfe3ef';
    const parts = world.bodies.filter((b) => !b.static).length;
    ctx.fillText(`Height ${world.bestHeight}px · Distance ${world.bestDistance}px · Parts ${parts} · Lost ${world.lost}${muted ? ' · MUTED' : ''}`, 556, 39);
    for (const b of hudButtons()) {
      ctx.fillStyle = '#3d4c5c';
      rr(b.x, b.y, b.w, b.h, 6);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + 20);
      ctx.textAlign = 'left';
    }
  }

  function drawToolbar(world, mouse) {
    ctx.fillStyle = '#22303e';
    ctx.fillRect(0, TOOLBAR_Y, VIEW_W, VIEW_H - TOOLBAR_Y);
    ctx.fillStyle = '#31424f';
    ctx.fillRect(0, TOOLBAR_Y, VIEW_W, 2);
    const lay = toolbarLayout();
    ctx.font = 'bold 11px sans-serif';
    for (const t of lay.tools) {
      const sel = world.tool === t.id;
      ctx.fillStyle = sel ? '#ffd94d' : '#3d4c5c';
      rr(t.x, t.y, t.w, t.h, 7);
      ctx.fill();
      ctx.fillStyle = sel ? '#22303e' : '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(t.label, t.x + t.w / 2, t.y + 22);
      ctx.font = '10px sans-serif';
      ctx.fillStyle = sel ? '#5b4636' : '#9fc3d8';
      const tool = TOOLS.find((o) => o.id === t.id);
      ctx.fillText(`[${t.key}] ${tool.hint}`, t.x + t.w / 2, t.y + 40);
      ctx.font = 'bold 11px sans-serif';
    }
    ctx.textAlign = 'left';
    for (const p of lay.presets) {
      ctx.fillStyle = '#2f6f4f';
      rr(p.x, p.y, p.w, p.h, 7);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(p.label, p.x + p.w / 2, p.y + 22);
      ctx.font = '10px sans-serif';
      ctx.fillStyle = '#bfe3c8';
      ctx.fillText('preset', p.x + p.w / 2, p.y + 40);
      ctx.font = 'bold 11px sans-serif';
    }
    ctx.textAlign = 'left';
    for (const key of ['gravity', 'wind']) {
      const s = lay[key];
      const val = key === 'gravity' ? world.gravityScale : world.wind / 260;
      ctx.fillStyle = '#9fc3d8';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(`${s.label}: ${key === 'gravity' ? world.gravityScale.toFixed(2) + '×' : Math.round(world.wind)}`, s.x, s.y - 2);
      ctx.fillStyle = '#3d4c5c';
      rr(s.x, s.y, s.w, s.h, 6);
      ctx.fill();
      const frac = key === 'gravity' ? (world.gravityScale - 0.3) / 1.3 : (world.wind + 260) / 520;
      ctx.fillStyle = '#ffd94d';
      rr(s.x, s.y, Math.max(8, s.w * frac), s.h, 6);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(s.x + s.w * frac, s.y + s.h / 2, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    const L = lay.launch;
    const hovering = mouse && mouse.x >= L.x && mouse.x <= L.x + L.w && mouse.y >= L.y && mouse.y <= L.y + L.h;
    ctx.fillStyle = hovering ? '#ff7b2e' : '#e4572e';
    rr(L.x, L.y, L.w, L.h, 7);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🚀 LAUNCH', L.x + L.w / 2, L.y + 24);
    ctx.font = '10px sans-serif';
    ctx.fillText('[Space]', L.x + L.w / 2, L.y + 42);
    ctx.textAlign = 'left';
  }

  function drawBanner(world) {
    if (!world.banner || world.bannerTime <= 0) return;
    const alpha = Math.min(1, world.bannerTime);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 26px sans-serif';
    const w = ctx.measureText(world.banner).width;
    ctx.fillStyle = 'rgba(34,48,62,0.88)';
    rr((VIEW_W - w) / 2 - 18, 58, w + 36, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.textAlign = 'center';
    ctx.fillText(world.banner, VIEW_W / 2, 89);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  function drawTitle(world) {
    ctx.fillStyle = 'rgba(20,32,44,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TUMBLEWORKS', VIEW_W / 2, 190);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('— Gravity Yard —', VIEW_W / 2, 232);
    ctx.font = '17px sans-serif';
    ctx.fillStyle = '#d8e8f2';
    const lines = [
      'Build with planks, boxes, balls, motor wheels, springs and rockets.',
      'Towers wobble, bridges sag, rovers roll — and bombs make it all fall down.',
      '',
      '★ Beat all three yard challenges: top the RED LINE, bridge THE GAP, reach the FLAG.',
      '',
      'Click a tool below, then click or drag in the yard. 1–9 switch tools.',
      'Space launches rockets · P pauses · B detonates bombs · R clears the yard.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 290 + i * 28));
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Click anywhere to start building', VIEW_W / 2, 540);
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(20,32,44,0.6)';
    ctx.fillRect(0, HUD_H, VIEW_W, TOOLBAR_Y - HUD_H);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_W / 2, 330);
    ctx.font = '18px sans-serif';
    ctx.fillText('Press P or click II Pause to keep building', VIEW_W / 2, 368);
    ctx.textAlign = 'left';
  }

  function drawMaster(world) {
    const done = Object.values(world.challenges).filter(Boolean).length;
    if (done < 3) return;
    ctx.fillStyle = 'rgba(34,48,62,0.9)';
    rr(VIEW_W / 2 - 260, 150, 520, 120, 12);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🏆 YARD MASTER!', VIEW_W / 2, 200);
    ctx.fillStyle = '#fff';
    ctx.font = '18px sans-serif';
    ctx.fillText(`All three challenges done — score ${world.score}`, VIEW_W / 2, 234);
    ctx.textAlign = 'left';
  }

  function draw(world, screen, mouse, muted, statusEl) {
    ctx.save();
    if (world.shake > 0) {
      ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
    }
    drawSky(world.time);
    drawGround();
    drawSprings(world);
    for (const b of world.bodies) {
      if (b.dead) continue;
      if (b.static && b.kind === 'steel' && b.y > GROUND_Y) continue; // ground is drawn by hand
      drawBody(b);
    }
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (screen === SCREEN_PLAY) drawGhost(world, mouse);
    ctx.restore();
    drawHud(world, screen, muted);
    drawToolbar(world, mouse);
    drawBanner(world);
    drawMaster(world);
    if (screen === SCREEN_TITLE) drawTitle(world);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (statusEl) {
      statusEl.textContent = `Tumbleworks. Score ${world.score}. Height ${world.bestHeight} pixels. Distance ${world.bestDistance} pixels. ${Object.values(world.challenges).filter(Boolean).length} of 3 challenges done.`;
    }
  }

  return { draw, toolbarLayout, hitToolbar, hitHud };
}
