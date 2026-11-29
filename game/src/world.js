// Tumbleworks world: the bodies, the ground, the presets, the challenges
// and the score. The physics engine moves the bodies; this file decides
// what a build means: how tall it stands, how far it travels, and which of
// the three yard challenges it has finished.
import { createBody, stepPhysics, resetBodyIds } from './physics.js';
import { createRandom } from './random.js';
import { FLAG_X, GAP_X0, GAP_X1, GROUND_Y, HEIGHT_LINE_Y, STEP, VIEW_W } from './config.js';

export const EVENT_BOOM = 'boom';
export const EVENT_THUD = 'thud';
export const EVENT_WIN = 'win';
export const EVENT_PLACE = 'place';
export const EVENT_LAUNCH = 'launch';

export function createWorld(seed) {
  resetBodyIds();
  const world = {
    seed,
    rng: createRandom(seed),
    bodies: [],
    constraints: [],
    particles: [],
    tool: 'plank',
    gravityScale: 1,
    wind: 0,
    paused: false,
    launched: false,
    time: 0,
    score: 0,
    bestHeight: 0,
    bestDistance: 0,
    lost: 0,
    placed: 0,
    challenges: { tower: false, bridge: false, flag: false },
    towerHold: 0,
    banner: '',
    bannerTime: 0,
    shake: 0,
    events: [],
    springPick: null,
    dragBody: null,
    dragOffset: { x: 0, y: 0 },
    ghost: null,
  };
  addGround(world);
  return world;
}

function addGround(world) {
  // Left yard, right yard, and walls that keep the play inside the frame.
  const ground = (x, w) => createBody('steel', x + w / 2, GROUND_Y + 50, { shape: 'box', w, h: 100, static: true });
  world.bodies.push(ground(0, GAP_X0));
  world.bodies.push(ground(GAP_X1, VIEW_W - GAP_X1));
  world.bodies.push(createBody('steel', -30, 360, { shape: 'box', w: 40, h: 720, static: true }));
  world.bodies.push(createBody('steel', VIEW_W + 30, 360, { shape: 'box', w: 40, h: 720, static: true }));
  for (const b of world.bodies) b.kind = 'steel';
}

export function addBody(world, body) {
  world.bodies.push(body);
  world.placed += 1;
  world.events.push(EVENT_PLACE);
  return body;
}

export function clearDynamic(world) {
  world.bodies = world.bodies.filter((b) => b.static);
  world.constraints = [];
  world.particles = [];
  world.springPick = null;
  world.dragBody = null;
  world.score = 0;
  world.bestHeight = 0;
  world.bestDistance = 0;
  world.lost = 0;
  world.placed = 0;
  world.challenges = { tower: false, bridge: false, flag: false };
  world.launched = false;
  setBanner(world, 'Yard cleared — build something new!');
}

export function setBanner(world, text) {
  world.banner = text;
  world.bannerTime = 3.2;
}

function completeChallenge(world, key, text) {
  if (world.challenges[key]) return;
  world.challenges[key] = true;
  setBanner(world, text);
  world.events.push(EVENT_WIN);
}

export function launchRockets(world) {
  let any = false;
  for (const b of world.bodies) {
    if (b.rocket && !b.dead) {
      b.thrusting = true;
      b.thrustTime = 2.6;
      any = true;
    }
  }
  world.launched = true;
  if (any) {
    setBanner(world, 'Rockets away!');
    world.events.push(EVENT_LAUNCH);
  } else {
    setBanner(world, 'No rockets on the yard — place one with tool 6!');
  }
}

export function detonateBombs(world) {
  const bombs = world.bodies.filter((b) => b.bomb && !b.dead);
  if (bombs.length === 0) {
    setBanner(world, 'No bombs on the yard — place one with tool 7!');
    return;
  }
  for (const bomb of bombs) explode(world, bomb);
}

export function explode(world, bomb) {
  bomb.dead = true;
  world.shake = 14;
  world.events.push(EVENT_BOOM);
  const R = 280;
  for (const b of world.bodies) {
    if (b.static || b.dead || b === bomb) continue;
    const dx = b.x - bomb.x;
    const dy = b.y - bomb.y;
    const d = Math.hypot(dx, dy);
    if (d > R || d < 1) continue;
    const power = (1 - d / R) * 950;
    b.vx += (dx / d) * power;
    b.vy += (dy / d) * power - 260;
    b.angVel += world.rng.range(-6, 6);
  }
  for (let i = 0; i < 46; i++) {
    const a = world.rng.range(0, Math.PI * 2);
    const sp = world.rng.range(60, 520);
    world.particles.push({
      x: bomb.x, y: bomb.y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: world.rng.range(0.4, 1.1), max: 1.1,
      size: world.rng.range(3, 9),
      color: world.rng.pick(['#ff9f1c', '#e4572e', '#ffd166', '#5a5a5a']),
    });
  }
}

export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.static || b.dead) continue;
    if (b.shape === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b;
    } else {
      const c = Math.cos(-b.angle);
      const s = Math.sin(-b.angle);
      const dx = x - b.x;
      const dy = y - b.y;
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      if (Math.abs(lx) <= b.w / 2 + 4 && Math.abs(ly) <= b.h / 2 + 4) return b;
    }
  }
  return null;
}

export function eraseAt(world, x, y) {
  const b = bodyAt(world, x, y);
  if (!b) return false;
  b.dead = true;
  world.constraints = world.constraints.filter((c) => c.a !== b && c.b !== b);
  spawnDust(world, b.x, b.y, 10, '#b9c4cc');
  return true;
}

export function spawnDust(world, x, y, n, color) {
  for (let i = 0; i < n; i++) {
    world.particles.push({
      x, y,
      vx: world.rng.range(-90, 90), vy: world.rng.range(-140, -10),
      life: world.rng.range(0.3, 0.8), max: 0.8,
      size: world.rng.range(2, 5),
      color: color || '#cbb98f',
    });
  }
}

// Place one part for a click tool. Planks are drag-sized by the caller.
export function placePart(world, tool, x, y, extra = {}) {
  let body = null;
  if (tool === 'box') body = createBody('box', x, y, { w: 58, h: 58 });
  else if (tool === 'ball') body = createBody('ball', x, y, {});
  else if (tool === 'wheel') body = createBody('wheel', x, y, {});
  else if (tool === 'rocket') body = createBody('rocket', x, y, { w: 34, h: 62, angle: extra.angle ?? 0 });
  else if (tool === 'bomb') body = createBody('bomb', x, y, {});
  else if (tool === 'plank') {
    const len = extra.len ?? 150;
    const angle = extra.angle ?? 0;
    body = createBody('plank', x, y, { w: len, h: 16, angle });
  }
  if (!body) return null;
  addBody(world, body);
  spawnDust(world, x, y, 6, '#d8c9a3');
  return body;
}

// Spring tool: two clicks on two different parts link them with a spring.
export function springClick(world, x, y) {
  const b = bodyAt(world, x, y);
  if (!b) return;
  if (!world.springPick) {
    world.springPick = b;
    setBanner(world, 'Spring anchored — now click a second part.');
    return;
  }
  if (world.springPick === b) {
    world.springPick = null;
    return;
  }
  const a = world.springPick;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  world.constraints.push({
    type: 'spring', a, b, ax: 0, ay: 0, bx: 0, by: 0,
    rest: Math.max(50, Math.hypot(dx, dy)), stiffness: 1,
  });
  world.springPick = null;
  world.events.push(EVENT_PLACE);
  setBanner(world, 'Spring linked! It stretches and snaps back.');
}

// --- Presets: one-click starting builds for each challenge. ---

export function loadPreset(world, id) {
  clearDynamic(world);
  world.paused = false;
  if (id === 'tower') {
    const base = 300;
    for (let i = 0; i < 3; i++) addBody(world, createBody('box', base + i * 62, GROUND_Y - 29, {}));
    for (let i = 0; i < 2; i++) addBody(world, createBody('box', base + 31 + i * 62, GROUND_Y - 87, {}));
    addBody(world, createBody('box', base + 62, GROUND_Y - 145, {}));
    addBody(world, createBody('plank', base + 62, GROUND_Y - 178, { w: 210, h: 16 }));
    addBody(world, createBody('ball', base + 62, GROUND_Y - 210, {}));
    setBanner(world, 'Tower preset — add planks, then test it with a bomb!');
  } else if (id === 'bridge') {
    // Two long planks overlapping mid-gap: each end rests on a yard or on
    // the other plank, so the span holds while a ball rolls across it.
    addBody(world, createBody('plank', 720, GROUND_Y - 8, { w: 280, h: 16 }));
    addBody(world, createBody('plank', 920, GROUND_Y - 24, { w: 280, h: 16 }));
    addBody(world, createBody('ball', 640, GROUND_Y - 120, {}));
    addBody(world, createBody('box', 660, GROUND_Y - 29, {}));
    setBanner(world, 'Bridge preset — finish the span, then roll the ball across!');
  } else if (id === 'rover') {
    const chassis = addBody(world, createBody('steel', 260, GROUND_Y - 78, { w: 130, h: 40 }));
    const w1 = addBody(world, createBody('wheel', 215, GROUND_Y - 30, {}));
    const w2 = addBody(world, createBody('wheel', 305, GROUND_Y - 30, {}));
    for (const w of [w1, w2]) {
      world.constraints.push({ type: 'pin', a: chassis, b: w, ax: w.x - chassis.x, ay: w.y - chassis.y, bx: 0, by: 0 });
    }
    addBody(world, createBody('rocket', 260, GROUND_Y - 130, { w: 34, h: 62 }));
    addBody(world, createBody('box', 260, GROUND_Y - 178, { w: 40, h: 40 }));
    setBanner(world, 'Rover preset — motor wheels drive right. Reach the flag!');
  } else if (id === 'catapult') {
    const fulcrum = addBody(world, createBody('box', 300, GROUND_Y - 30, { w: 60, h: 60 }));
    const arm = addBody(world, createBody('plank', 300, GROUND_Y - 90, { w: 300, h: 16, angle: -0.12 }));
    world.constraints.push({ type: 'pin', a: fulcrum, b: arm, ax: 0, ay: -30, bx: 0, by: 0 });
    addBody(world, createBody('ball', 430, GROUND_Y - 130, {}));
    const weight = addBody(world, createBody('steel', 175, GROUND_Y - 260, { w: 56, h: 56 }));
    weight.vy = 0;
    setBanner(world, 'Catapult preset — the steel block drops and flings the ball!');
  }
}

export function updateWorld(world, dt) {
  if (world.bannerTime > 0) world.bannerTime -= dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 30);
  if (!world.paused) {
    world.time += dt;
    stepPhysics(world.bodies, world.constraints, dt, {
      gravity: 980 * world.gravityScale,
      wind: world.wind,
    });
    // Rocket flames.
    for (const b of world.bodies) {
      if (b.rocket && b.thrusting && b.thrustTime > 0 && !b.dead) {
        const c = Math.cos(b.angle - Math.PI / 2);
        const s = Math.sin(b.angle - Math.PI / 2);
        const bx = b.x - c * 34;
        const by = b.y - s * 34;
        world.particles.push({
          x: bx + world.rng.range(-6, 6), y: by + world.rng.range(-6, 6),
          vx: -c * 160 + world.rng.range(-40, 40), vy: -s * 160 + world.rng.range(-40, 40),
          life: world.rng.range(0.2, 0.5), max: 0.5,
          size: world.rng.range(3, 7),
          color: world.rng.pick(['#ff9f1c', '#ffd166', '#e4572e']),
        });
      }
      if (b.rocket && b.thrustTime <= 0) b.thrusting = false;
    }
    // Impact dust for hard landings.
    for (const b of world.bodies) {
      if (b.dead || b.static) continue;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > 620 && world.rng.next() < 0.12) {
        spawnDust(world, b.x, b.y + (b.shape === 'circle' ? b.r : b.h / 2), 3, '#cbb98f');
      }
    }
    // Bodies that fell into the gap are lost.
    for (const b of world.bodies) {
      if (!b.static && !b.dead && b.y > 780) {
        b.dead = true;
        world.lost += 1;
      }
    }
    world.bodies = world.bodies.filter((b) => !b.dead || b.static);
    world.constraints = world.constraints.filter((c) => !c.a.dead && !c.b.dead);
    // Best height: highest dynamic body top, measured up from the ground.
    let top = GROUND_Y;
    let far = 0;
    let standing = 0;
    for (const b of world.bodies) {
      if (b.static || b.dead) continue;
      const half = b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
      top = Math.min(top, b.y - half);
      far = Math.max(far, b.x);
      if (Math.hypot(b.vx, b.vy) < 12) standing += 1;
    }
    const height = Math.max(0, Math.round(GROUND_Y - top));
    if (height > world.bestHeight) world.bestHeight = height;
    const dist = Math.max(0, Math.round(far - 120));
    if (dist > world.bestDistance) world.bestDistance = dist;
    const done = Object.values(world.challenges).filter(Boolean).length;
    world.score = Math.round(world.bestHeight / 4) + Math.round(world.bestDistance / 10) + done * 100;
    world.standing = standing;
    // Challenges.
    // Tower counts only when something stands (nearly at rest) above the
    // line for half a second — a part merely placed or falling past it
    // does not count.
    if (!world.challenges.tower) {
      let standing = false;
      for (const b of world.bodies) {
        if (b.static || b.dead) continue;
        const half = b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
        const speed = Math.hypot(b.vx, b.vy);
        if (b.y - half < HEIGHT_LINE_Y && speed < 40) {
          standing = true;
          break;
        }
      }
      world.towerHold = standing ? world.towerHold + dt : 0;
      if (world.towerHold >= 0.5) {
        completeChallenge(world, 'tower', 'TOWER TOPS THE RED LINE! +100');
      }
    }
    for (const b of world.bodies) {
      if (b.static || b.dead) continue;
      if (b.x < GAP_X0) b.crossedLeft = true;
      if (!world.challenges.bridge && b.crossedLeft && b.x > GAP_X1 && b.y < GROUND_Y - 4) {
        completeChallenge(world, 'bridge', 'BRIDGE CROSSED! +100');
      }
      if (!world.challenges.flag && b.x > FLAG_X && b.y < GROUND_Y - 4) {
        completeChallenge(world, 'flag', 'ROVER REACHED THE FLAG! +100');
      }
    }
  }
  // Particles always animate, even while paused.
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 300 * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}
