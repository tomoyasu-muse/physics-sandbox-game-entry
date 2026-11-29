// Tumbleworks input: mouse and keyboard, mapped into the 1280x720 stage.
// The canvas is stretched to the window, so every pointer event is scaled
// back into stage coordinates before the game sees it.
import { VIEW_H, VIEW_W } from './config.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';

export function createInput(canvas) {
  const input = {
    mouse: { x: 0, y: 0, down: false, pressed: false, released: false },
    wheel: 0,
    keys: new Set(),
    pressedKeys: new Set(),
  };

  function toStage(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    const p = toStage(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.mouse.pressed = true;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toStage(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('pointerup', (event) => {
    const p = toStage(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = false;
    input.mouse.released = true;
  });
  canvas.addEventListener('pointercancel', () => {
    input.mouse.down = false;
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    input.wheel += event.deltaY;
  }, { passive: false });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.keys.add(event.code);
    input.pressedKeys.add(event.code);
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouse.down = false;
  });

  input.endFrame = () => {
    input.mouse.pressed = false;
    input.mouse.released = false;
    input.wheel = 0;
    input.pressedKeys.clear();
  };
  input.wasPressed = (code) => input.pressedKeys.has(code);
  return input;
}
