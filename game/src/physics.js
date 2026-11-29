// Tumbleworks physics: small rigid-body engine, written for this game.
// Bodies are circles or boxes. Each fixed step runs a few substeps; every
// substep integrates forces, finds contacts (circle-circle, circle-box and
// box-box by SAT), applies impulses with friction and restitution, corrects
// penetration, then relaxes pin and spring constraints. No library is used.
import { MATERIALS } from './config.js';

let nextId = 1;

export function resetBodyIds() {
  nextId = 1;
}

export function createBody(kind, x, y, opts = {}) {
  const mat = MATERIALS[kind] || MATERIALS.box;
  const shape = opts.shape || (kind === 'ball' || kind === 'wheel' || kind === 'bomb' ? 'circle' : 'box');
  const w = opts.w ?? (kind === 'plank' ? 150 : 56);
  const h = opts.h ?? (kind === 'plank' ? 16 : 56);
  const r = opts.r ?? (kind === 'ball' ? 26 : kind === 'wheel' ? 30 : kind === 'bomb' ? 24 : 28);
  const area = shape === 'circle' ? Math.PI * r * r : w * h;
  const mass = opts.static ? 0 : area * mat.density;
  const inertia = shape === 'circle'
    ? (mass * r * r) / 2
    : (mass * (w * w + h * h)) / 12;
  return {
    id: nextId++,
    kind,
    shape,
    x, y,
    vx: 0, vy: 0,
    angle: opts.angle ?? 0,
    angVel: 0,
    w, h, r,
    mass,
    invMass: mass > 0 ? 1 / mass : 0,
    inertia,
    invInertia: inertia > 0 ? 1 / inertia : 0,
    rest: mat.rest,
    friction: kind === 'wheel' ? 0.9 : 0.55,
    static: !!opts.static,
    motor: kind === 'wheel',
    motorSpeed: opts.motorSpeed ?? 4,
    rocket: kind === 'rocket',
    thrustTime: 0,
    thrusting: false,
    bomb: kind === 'bomb',
    fuse: -1,
    dead: false,
    sleeping: false,
    moved: 0,
  };
}

export function bodyVertices(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  const corners = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return corners.map(([lx, ly]) => ({ x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c }));
}

function cross(ax, ay, bx, by) {
  return ax * by - ay * bx;
}

// Impulse at a contact point, with friction. `bias` is a positional push.
// Contacts are solved several times over (see stepPhysics): one pass over
// two corner contacts would spin a flat box, because the first corner's
// impulse alone is a huge torque; iterating lets the corners balance.
function applyImpulse(a, b, px, py, nx, ny, depth, rest, biasScale = 1) {
  const rax = px - a.x;
  const ray = py - a.y;
  const rbx = px - b.x;
  const rby = py - b.y;
  const rvx = (b.vx + -b.angVel * rby) - (a.vx + -a.angVel * ray);
  const rvy = (b.vy + b.angVel * rbx) - (a.vy + a.angVel * rax);
  const vn = rvx * nx + rvy * ny;
  const rnA = cross(rax, ray, nx, ny);
  const rnB = cross(rbx, rby, nx, ny);
  const kn = a.invMass + b.invMass + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
  if (kn === 0) return;
  // Positional correction as a small separating velocity bias.
  const bias = Math.max(0, depth - 0.5) * 0.18 * biasScale;
  let jn = (-(vn - rest * Math.max(0, -vn)) + bias) / kn;
  if (jn < 0) jn = 0;
  const jnx = jn * nx;
  const jny = jn * ny;
  a.vx -= jnx * a.invMass;
  a.vy -= jny * a.invMass;
  a.angVel -= a.invInertia * cross(rax, ray, jnx, jny);
  b.vx += jnx * b.invMass;
  b.vy += jny * b.invMass;
  b.angVel += b.invInertia * cross(rbx, rby, jnx, jny);
  // Friction along the tangent.
  const tx = -ny;
  const ty = nx;
  const vt = rvx * tx + rvy * ty;
  const rtA = cross(rax, ray, tx, ty);
  const rtB = cross(rbx, rby, tx, ty);
  const kt = a.invMass + b.invMass + a.invInertia * rtA * rtA + b.invInertia * rtB * rtB;
  if (kt === 0) return;
  let jt = -vt / kt;
  const mu = Math.sqrt(a.friction * b.friction);
  const maxF = mu * jn;
  jt = Math.max(-maxF, Math.min(maxF, jt));
  a.vx -= jt * tx * a.invMass;
  a.vy -= jt * ty * a.invMass;
  a.angVel -= a.invInertia * cross(rax, ray, jt * tx, jt * ty);
  b.vx += jt * tx * b.invMass;
  b.vy += jt * ty * b.invMass;
  b.angVel += b.invInertia * cross(rbx, rby, jt * tx, jt * ty);
}

// Push two bodies apart along the contact normal so penetration never
// accumulates: velocity impulses alone let a resting pile sink a little
// every step. Split by inverse mass, with a small allowed overlap (slop).
function correctPosition(a, b, nx, ny, depth) {
  const percent = 0.6;
  const slop = 0.5;
  const mag = Math.max(0, depth - slop) * percent;
  if (mag <= 0) return;
  const sum = a.invMass + b.invMass;
  if (sum === 0) return;
  a.x -= nx * mag * (a.invMass / sum);
  a.y -= ny * mag * (a.invMass / sum);
  b.x += nx * mag * (b.invMass / sum);
  b.y += ny * mag * (b.invMass / sum);
}

function circleCircle(a, b, out) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const sum = a.r + b.r;
  if (dist >= sum || dist === 0) return;
  const nx = dx / dist;
  const ny = dy / dist;
  out.push({ px: (a.x + b.x) / 2, py: (a.y + b.y) / 2, nx, ny, depth: sum - dist });
}

function circleBox(circle, box, out) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const cx = Math.max(-box.w / 2, Math.min(box.w / 2, lx));
  const cy = Math.max(-box.h / 2, Math.min(box.h / 2, ly));
  const qx = lx - cx;
  const qy = ly - cy;
  const d2 = qx * qx + qy * qy;
  if (d2 >= circle.r * circle.r) return;
  let nx;
  let ny;
  let depth;
  if (d2 > 0.0001) {
    const d = Math.sqrt(d2);
    nx = qx / d;
    ny = qy / d;
    depth = circle.r - d;
  } else {
    // Centre inside the box: push out along the smallest penetration axis.
    const px = box.w / 2 - Math.abs(lx);
    const py = box.h / 2 - Math.abs(ly);
    if (px < py) {
      nx = lx > 0 ? 1 : -1;
      ny = 0;
      depth = px + circle.r;
    } else {
      nx = 0;
      ny = ly > 0 ? 1 : -1;
      depth = py + circle.r;
    }
  }
  const wc = Math.cos(box.angle);
  const ws = Math.sin(box.angle);
  const wnx = nx * wc - ny * ws;
  const wny = nx * ws + ny * wc;
  const pcx = box.x + cx * wc - cy * ws;
  const pcy = box.y + cx * ws + cy * wc;
  out.push({ px: pcx, py: pcy, nx: wnx, ny: wny, depth });
}

function boxBox(a, b, out) {
  const va = bodyVertices(a);
  const vb = bodyVertices(b);
  const axes = [];
  for (const verts of [va, vb]) {
    for (let i = 0; i < 2; i++) {
      const p = verts[i];
      const q = verts[(i + 1) % 4];
      const ex = q.x - p.x;
      const ey = q.y - p.y;
      const len = Math.hypot(ex, ey) || 1;
      axes.push({ x: -ey / len, y: ex / len });
    }
  }
  let bestDepth = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    let minA = Infinity;
    let maxA = -Infinity;
    let minB = Infinity;
    let maxB = -Infinity;
    for (const v of va) {
      const d = v.x * axis.x + v.y * axis.y;
      minA = Math.min(minA, d);
      maxA = Math.max(maxA, d);
    }
    for (const v of vb) {
      const d = v.x * axis.x + v.y * axis.y;
      minB = Math.min(minB, d);
      maxB = Math.max(maxB, d);
    }
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return;
    if (overlap < bestDepth) {
      bestDepth = overlap;
      bestAxis = axis;
    }
  }
  // Face the axis from a towards b.
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact points: vertices of each box that lie inside the other, plus the
  // midpoint of the overlap as a fallback.
  const pts = [];
  // Vertices are ordered clockwise on screen (y down), so a point is
  // inside when it lies to the cross-product-positive side of every edge.
  const inside = (p, verts) => {
    for (let i = 0; i < 4; i++) {
      const p0 = verts[i];
      const p1 = verts[(i + 1) % 4];
      const ex = p1.x - p0.x;
      const ey = p1.y - p0.y;
      if ((p.x - p0.x) * -ey + (p.y - p0.y) * ex < -0.5) return false;
    }
    return true;
  };
  for (const v of va) if (inside(v, vb)) pts.push(v);
  for (const v of vb) if (inside(v, va)) pts.push(v);
  if (pts.length === 0) pts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const rest = Math.min(a.rest, b.rest);
  for (const p of pts.slice(0, 2)) {
    out.push({ px: p.x, py: p.y, nx, ny, depth: bestDepth, rest });
  }
}

export function findContacts(a, b) {
  const out = [];
  if (a.shape === 'circle' && b.shape === 'circle') circleCircle(a, b, out);
  else if (a.shape === 'circle') circleBox(a, b, out);
  else if (b.shape === 'circle') circleBox(b, a, out);
  else boxBox(a, b, out);
  // circleBox always returns the normal pointing out of the box, which is
  // the a-to-b direction only when a is the box. When a is the circle the
  // normal must point the other way (from the circle down into the box).
  if (a.shape === 'circle' && b.shape === 'box') {
    for (const c of out) {
      c.nx = -c.nx;
      c.ny = -c.ny;
    }
  }
  for (const c of out) if (c.rest === undefined) c.rest = Math.min(a.rest, b.rest);
  return out;
}

function anchorWorld(body, lx, ly) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

// One positional relaxation pass over pins and springs.
export function solveConstraints(constraints, iterations) {
  for (let it = 0; it < iterations; it++) {
    for (const con of constraints) {
      const a = con.a;
      const b = con.b;
      if (!a || !b || a.dead || b.dead) continue;
      const pa = anchorWorld(a, con.ax, con.ay);
      const pb = anchorWorld(b, con.bx, con.by);
      let dx = pb.x - pa.x;
      let dy = pb.y - pa.y;
      const dist = Math.hypot(dx, dy);
      if (con.type === 'pin') {
        if (dist < 0.01) continue;
        dx /= dist;
        dy /= dist;
        const corr = dist * 0.5;
        const wa = a.invMass;
        const wb = b.invMass;
        const sum = wa + wb;
        if (sum === 0) continue;
        a.x += dx * corr * (wa / sum);
        a.y += dy * corr * (wa / sum);
        b.x -= dx * corr * (wb / sum);
        b.y -= dy * corr * (wb / sum);
      } else {
        // Spring: pull gently toward the rest length, never rigid.
        const stretch = dist - con.rest;
        const k = 0.12 * (con.stiffness ?? 1);
        const fx = (dx / (dist || 1)) * stretch * k;
        const fy = (dy / (dist || 1)) * stretch * k;
        const wa = a.invMass;
        const wb = b.invMass;
        const sum = wa + wb;
        if (sum === 0) continue;
        a.x += fx * (wa / sum);
        a.y += fy * (wa / sum);
        b.x -= fx * (wb / sum);
        b.y -= fy * (wb / sum);
      }
    }
  }
}

export function stepPhysics(bodies, constraints, dt, opts) {
  const gravity = opts.gravity;
  const wind = opts.wind || 0;
  const sub = 3;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const b of bodies) {
      if (b.static || b.dead) continue;
      b.vy += gravity * h;
      b.vx += wind * h * 0.12;
      if (b.motor) b.angVel += b.motorSpeed * 2.2 * h * 60 * 0.016;
      if (b.rocket && b.thrusting && b.thrustTime > 0) {
        b.thrustTime -= h;
        const c = Math.cos(b.angle - Math.PI / 2);
        const sn = Math.sin(b.angle - Math.PI / 2);
        b.vx += c * 900 * h;
        b.vy += sn * 900 * h;
        b.angVel *= 0.98;
      }
      // Light air drag and spin damping keep piles from jittering forever.
      b.vx *= 0.999;
      b.vy *= 0.9995;
      b.angVel *= 0.995;
      if (b.angVel > 14) b.angVel = 14;
      if (b.angVel < -14) b.angVel = -14;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.angVel * h;
      if (b.vx > 900) b.vx = 900;
      if (b.vx < -900) b.vx = -900;
      if (b.vy > 1200) b.vy = 1200;
      if (b.vy < -1200) b.vy = -1200;
    }
    // Gather every contact first, then solve them together several times:
    // a flat box lands on two corners, and the two impulses must balance
    // instead of each spinning the box on its own.
    const contacts = [];
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      if (a.dead) continue;
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (b.dead) continue;
        // Broad phase: bounding circles.
        const ra = a.shape === 'circle' ? a.r : Math.hypot(a.w, a.h) / 2;
        const rb = b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (dx * dx + dy * dy > (ra + rb) * (ra + rb)) continue;
        for (const c of findContacts(a, b)) contacts.push({ a, b, ...c });
      }
    }
    for (let it = 0; it < 4; it++) {
      for (const c of contacts) {
        applyImpulse(c.a, c.b, c.px, c.py, c.nx, c.ny, c.depth, c.rest, it === 0 ? 1 : 0);
      }
    }
    for (const c of contacts) correctPosition(c.a, c.b, c.nx, c.ny, c.depth);
    solveConstraints(constraints, 2);
  }
}
