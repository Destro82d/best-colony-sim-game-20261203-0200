// Emberfall Landing entry point: wires the world, renderer and input into a fixed-step loop.
// ?shot=cover|work|winter|victory stages a deterministic scene for screenshots; ?seed=N reseeds.

import { MAP_H, MAP_W, STEP, VIEW } from './config.js';
import { makeInput } from './input.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, draw } from './render.js';
import { stageShot } from './shots.js';
import { EV, World } from './world.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shot = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const world = new World(seed);
const ui = {
  menuOpen: true, selectedKind: null, selectedColonist: 0,
  hoverTile: null, speed: 1, paused: false,
  cam: { cx: MAP_W / 2, cy: MAP_H / 2, zoom: 1 },
};
let screen = SCREEN_TITLE;
let started = false;

function startGame() {
  world.reset();
  ui.cam = { cx: MAP_W / 2, cy: MAP_H / 2, zoom: 1 };
  screen = SCREEN_PLAY;
  started = true;
}

if (shot) {
  const staged = stageShot(shot, world, ui);
  screen = staged.screen;
  started = true;
  ui.paused = true;
  draw(ctx, world, ui, screen, 3.7);
  window.__shotReady = true;
} else {
  // Title screen over a living settlement backdrop.
  stageShot('cover', world, ui);
  screen = SCREEN_TITLE;
  started = false;
}

makeInput(canvas, world, ui, {
  onAnyClick() {
    if (screen === SCREEN_TITLE) startGame();
  },
  onConfirm() {
    if (screen === SCREEN_TITLE) startGame();
    else if (screen === SCREEN_OVER) startGame();
  },
  onRestart() {
    if (screen === SCREEN_OVER) startGame();
  },
  onPlaced() {
    statusEl.textContent = 'Blueprint placed. A builder will raise it.';
  },
});

let last = performance.now();
let acc = 0;
let elapsed = 0;
function frame(now) {
  const realDt = Math.min(0.1, (now - last) / 1000);
  last = now;
  elapsed += realDt;
  if (started && screen === SCREEN_PLAY && !ui.paused) {
    acc += realDt * ui.speed;
    let guard = 0;
    while (acc >= STEP && guard < 240) {
      const ev = world.step(STEP);
      acc -= STEP;
      guard += 1;
      if (ev !== EV.NONE) { screen = SCREEN_OVER; break; }
    }
    if (guard >= 240) acc = 0;
  } else if (screen === SCREEN_TITLE) {
    // The backdrop colony idles behind the title.
    world.step(STEP);
  }
  draw(ctx, world, ui, screen, shot ? 3.7 : elapsed);
  if (started && screen === SCREEN_PLAY) {
    statusEl.textContent = `Day ${world.day}, ${world.season}. ${world.population} colonists. Food ${Math.floor(world.resources.food)}, meals ${Math.floor(world.resources.meals)}.`;
  }
  if (!shot) requestAnimationFrame(frame);
}
if (!shot) requestAnimationFrame(frame);
