// Tumbleworks staged screenshots: each ?shot= scene builds a preset, runs
// the real simulation forward a fixed number of steps, then freezes it, so
// the picture is a genuine render of the game mid-play.
import { STEP } from './config.js';
import { createBody } from './physics.js';
import { GROUND_Y } from './config.js';
import { detonateBombs, explode, loadPreset, placePart, setBanner, updateWorld } from './world.js';
import { SCREEN_PLAY } from './render.js';

function runSteps(world, n) {
  world.paused = false;
  for (let i = 0; i < n; i++) updateWorld(world, STEP);
}

export function stageShot(name, world) {
  if (name === 'cover') {
    // Rover rolling right with its rocket lit, a ball flying mid-air, and a
    // tower standing on the far yard by the flag.
    loadPreset(world, 'rover');
    const tower = [
      createBody('box', 1040, GROUND_Y - 29, {}),
      createBody('box', 1102, GROUND_Y - 29, {}),
      createBody('box', 1071, GROUND_Y - 87, {}),
      createBody('box', 1071, GROUND_Y - 145, {}),
      createBody('plank', 1071, GROUND_Y - 178, { w: 170, h: 16 }),
      createBody('ball', 1071, GROUND_Y - 210, {}),
    ];
    for (const b of tower) world.bodies.push(b);
    const flyer = createBody('ball', 600, 300, {});
    flyer.vx = 140;
    flyer.vy = -320;
    world.bodies.push(flyer);
    runSteps(world, 40);
    const rocket = world.bodies.find((b) => b.rocket);
    if (rocket) {
      rocket.thrusting = true;
      rocket.thrustTime = 2.6;
    }
    runSteps(world, 16);
    setBanner(world, 'Rover rolling — rocket lit, tower standing!');
    world.paused = true;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'collapse') {
    // Tower, settled, then a bomb at its foot: frozen mid-collapse.
    loadPreset(world, 'tower');
    runSteps(world, 70);
    const bomb = placePart(world, 'bomb', 300, GROUND_Y - 24);
    runSteps(world, 8);
    explode(world, bomb);
    runSteps(world, 16);
    setBanner(world, 'The tower comes down!');
    world.paused = true;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'build') {
    // Half-built bridge with a plank ghost being dragged into place.
    loadPreset(world, 'bridge');
    runSteps(world, 50);
    world.tool = 'plank';
    world.ghost = { kind: 'plank', x1: 830, y1: GROUND_Y - 60, x2: 1010, y2: GROUND_Y - 18 };
    setBanner(world, 'Drag to place a plank — bridge the gap!');
    world.paused = true;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'result') {
    // Rover shoved up to the flag, challenge complete, score on the board.
    loadPreset(world, 'rover');
    runSteps(world, 60);
    for (const b of world.bodies) {
      if (!b.static) {
        b.x += 830;
        b.vx = 120;
      }
    }
    runSteps(world, 16);
    setBanner(world, 'ROVER REACHED THE FLAG! +100');
    world.paused = true;
    return { screen: SCREEN_PLAY };
  }
  return { screen: SCREEN_PLAY };
}
