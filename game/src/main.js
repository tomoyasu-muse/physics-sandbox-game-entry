// Tumbleworks boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// Screens: title, play, paused. ?shot=cover|collapse|build|result (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { GROUND_Y, STEP, TOOLBAR_Y } from './config.js';
import { createRandom } from './random.js';
import { clearDynamic, createWorld, detonateBombs, eraseAt, launchRockets, loadPreset, placePart, springClick, updateWorld, bodyAt } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, hitToolbar, hitHud, toolbarLayout } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();
window.__tumbleworks = { world, seed, get screen() { return screen; } };

let screen = SCREEN_TITLE;
let best = 0;
try {
  best = Number.parseInt(window.localStorage.getItem('tumbleworks-best-v1') ?? '0', 10) || 0;
} catch {
  best = 0;
}

function saveBest() {
  if (world.score <= best) return;
  best = world.score;
  try {
    window.localStorage.setItem('tumbleworks-best-v1', String(best));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  screen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(world, screen, { x: 900, y: 560 }, false, status);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();
  let plankStart = null;
  let sliderDrag = null;
  let grabBody = null;

  function toolbarAction(hit, mouse) {
    if (!hit) return false;
    if (hit.kind === 'tool') {
      world.tool = hit.id;
      world.springPick = null;
      world.ghost = null;
      return true;
    }
    if (hit.kind === 'preset') {
      loadPreset(world, hit.id);
      return true;
    }
    if (hit.kind === 'slider') {
      sliderDrag = hit.id;
      applySlider(hit.id, hit.frac);
      return true;
    }
    if (hit.kind === 'button' && hit.id === 'launch') {
      launchRockets(world);
      return true;
    }
    return hit.kind === 'none';
  }

  function applySlider(id, frac) {
    if (id === 'gravity') world.gravityScale = 0.3 + frac * 1.3;
    else world.wind = Math.round((frac * 2 - 1) * 260);
  }

  function playAreaDown(mouse) {
    audio.unlock();
    if (world.tool === 'plank') {
      plankStart = { x: mouse.x, y: mouse.y };
      world.ghost = { kind: 'plank', x1: mouse.x, y1: mouse.y, x2: mouse.x, y2: mouse.y };
      return;
    }
    if (world.tool === 'grab') {
      const b = bodyAt(world, mouse.x, mouse.y);
      if (b) {
        grabBody = b;
        b.vx = 0;
        b.vy = 0;
        b.angVel = 0;
      }
      return;
    }
    if (world.tool === 'erase') {
      eraseAt(world, mouse.x, mouse.y);
      return;
    }
    if (world.tool === 'spring') {
      springClick(world, mouse.x, mouse.y);
      return;
    }
    placePart(world, world.tool, mouse.x, mouse.y);
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const mouse = input.mouse;

    // Keyboard shortcuts.
    const toolKeys = { Digit1: 'plank', Digit2: 'box', Digit3: 'ball', Digit4: 'wheel', Digit5: 'spring', Digit6: 'rocket', Digit7: 'bomb', Digit8: 'grab', Digit9: 'erase' };
    for (const [code, tool] of Object.entries(toolKeys)) {
      if (input.wasPressed(code)) {
        world.tool = tool;
        world.springPick = null;
        world.ghost = null;
      }
    }
    if (input.wasPressed('Space')) launchRockets(world);
    if (input.wasPressed('KeyP')) {
      if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (input.wasPressed('KeyB')) detonateBombs(world);
    if (input.wasPressed('KeyR')) clearDynamic(world);
    if (input.wasPressed('KeyM')) audio.toggleMute();
    if (input.wasPressed('Escape')) {
      if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      else if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
    }

    if (screen === SCREEN_TITLE) {
      if (input.mouse.pressed || input.wasPressed('Space') || input.wasPressed('Enter')) {
        audio.unlock();
        screen = SCREEN_PLAY;
      }
    } else if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      // HUD buttons first.
      if (input.mouse.pressed) {
        const hud = hitHud(mouse.x, mouse.y);
        if (hud === 'pause') screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
        else if (hud === 'clear') clearDynamic(world);
        else if (hud === 'bombs') detonateBombs(world);
        else if (hud === 'mute') audio.toggleMute();
        else if (mouse.y >= TOOLBAR_Y) toolbarAction(hitToolbar(mouse.x, mouse.y), mouse);
        else if (screen === SCREEN_PLAY) playAreaDown(mouse);
      }
      // Slider drag continues while the mouse is held.
      if (sliderDrag && mouse.down) {
        const lay = toolbarLayout();
        const s = lay[sliderDrag];
        applySlider(sliderDrag, Math.max(0, Math.min(1, (mouse.x - s.x) / s.w)));
      }
      if (!mouse.down) sliderDrag = null;
      // Plank drag preview and placement.
      if (plankStart) {
        if (mouse.down && mouse.y < TOOLBAR_Y) {
          world.ghost = { kind: 'plank', x1: plankStart.x, y1: plankStart.y, x2: mouse.x, y2: mouse.y };
        } else {
          const len = Math.hypot(mouse.x - plankStart.x, mouse.y - plankStart.y);
          if (len >= 30 && mouse.y < TOOLBAR_Y) {
            const ang = Math.atan2(mouse.y - plankStart.y, mouse.x - plankStart.x);
            placePart(world, 'plank', (plankStart.x + mouse.x) / 2, (plankStart.y + mouse.y) / 2, { len: Math.min(320, len), angle: ang });
          }
          plankStart = null;
          world.ghost = null;
        }
      }
      // Grabbed body follows the mouse.
      if (grabBody) {
        if (mouse.down && world.tool === 'grab') {
          grabBody.vx = (mouse.x - grabBody.x) * 12;
          grabBody.vy = (mouse.y - grabBody.y) * 12;
          grabBody.angVel *= 0.8;
        } else {
          grabBody = null;
        }
      }
      // Mouse wheel nudges gravity.
      if (input.wheel !== 0) {
        world.gravityScale = Math.max(0.3, Math.min(1.6, world.gravityScale - Math.sign(input.wheel) * 0.05));
      }
      if (screen === SCREEN_PLAY) {
        accumulator += elapsed;
        while (accumulator >= STEP) {
          updateWorld(world, STEP);
          accumulator -= STEP;
        }
      }
    }

    // Drain and play sound events.
    if (world.events.length > 0) {
      audio.playEvents(world.events);
      world.events.length = 0;
    }
    saveBest();
    renderer.draw(world, screen, mouse, audio.muted, status);
    input.endFrame();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
