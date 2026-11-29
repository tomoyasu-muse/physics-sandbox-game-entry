// Tumbleworks — Gravity Yard: every tunable number in one place.
// Canvas is a fixed 1280x720 stage; the world plays in the band between the
// top HUD bar and the bottom build toolbar. One pixel is one world unit.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const HUD_H = 46;
export const TOOLBAR_Y = 648;
export const GROUND_Y = 600;
export const STEP = 1 / 60;
export const BEST_KEY = 'tumbleworks-best-v1';

// Gravity is in px/s^2; the slider in the toolbar scales it from moon to heavy.
export const GRAVITY_BASE = 980;
export const WIND_MAX = 260;

// The gap the bridge challenge must span, and the flag the rover must reach.
export const GAP_X0 = 742;
export const GAP_X1 = 972;
export const FLAG_X = 1120;
export const HEIGHT_LINE_Y = 380;

export const TOOLS = [
  { id: 'plank', label: 'Plank', key: '1', hint: 'drag' },
  { id: 'box', label: 'Box', key: '2', hint: 'drop' },
  { id: 'ball', label: 'Ball', key: '3', hint: 'drop' },
  { id: 'wheel', label: 'Motor wheel', key: '4', hint: 'spins' },
  { id: 'spring', label: 'Spring', key: '5', hint: 'link 2' },
  { id: 'rocket', label: 'Rocket', key: '6', hint: 'Space' },
  { id: 'bomb', label: 'Bomb', key: '7', hint: 'blast' },
  { id: 'grab', label: 'Grab', key: '8', hint: 'drag' },
  { id: 'erase', label: 'Erase', key: '9', hint: 'click' },
];

export const PRESETS = [
  { id: 'tower', label: 'Tower' },
  { id: 'bridge', label: 'Bridge' },
  { id: 'rover', label: 'Rover' },
  { id: 'catapult', label: 'Catapult' },
];

// Material look: colour, edge, density (mass per area) and bounce.
export const MATERIALS = {
  plank: { fill: '#c98f4e', edge: '#8a5a26', density: 0.0016, rest: 0.15 },
  box: { fill: '#e0a458', edge: '#9c6b2f', density: 0.0018, rest: 0.1 },
  ball: { fill: '#e4572e', edge: '#9c2f14', density: 0.0022, rest: 0.45 },
  wheel: { fill: '#3a3f4a', edge: '#171a20', density: 0.0024, rest: 0.2 },
  rocket: { fill: '#e8e8ec', edge: '#8f96a3', density: 0.0014, rest: 0.1 },
  bomb: { fill: '#22242c', edge: '#000000', density: 0.002, rest: 0.1 },
  steel: { fill: '#7d8aa0', edge: '#4a5568', density: 0.003, rest: 0.05 },
};
