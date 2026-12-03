// Screenshot staging behind ?shot=cover|work|night|goal. Each scene builds a real settlement
// with the game's own placement rules, then plays the simulation forward to a fixed moment, so
// every frame is what the game really looks like at that point — same seed, same frame.

import { ARRIVALS, B, DAY_SECONDS } from './config.js';
import { SCREEN_PLAY } from './render.js';

/** The Emberfall settlement: walled hall with beds, kitchen and table; farms, workshop,
 *  solar and lamps outside. Built through placeBuilt so floors and farm soil are real. */
function buildSettlement(world) {
  // Hall walls x14..21, y10..15 with a door on the south wall (door tile gets no wall).
  for (let x = 14; x <= 21; x += 1) {
    world.placeBuilt(B.WALL, x, 10);
    if (x !== 17) world.placeBuilt(B.WALL, x, 15);
  }
  for (let y = 11; y <= 14; y += 1) { world.placeBuilt(B.WALL, 14, y); world.placeBuilt(B.WALL, 21, y); }
  world.placeBuilt(B.DOOR, 17, 15);
  // Interior: three beds, kitchen, table, storage.
  world.placeBuilt(B.BED, 15, 11);
  world.placeBuilt(B.BED, 17, 11);
  world.placeBuilt(B.BED, 19, 11);
  world.placeBuilt(B.KITCHEN, 19, 13);
  world.placeBuilt(B.TABLE, 15, 13);
  world.placeBuilt(B.STORAGE, 15, 14);
  // Outside: farms east, workshop and solar south, lamps on the paths.
  world.placeBuilt(B.FARM, 23, 10);
  world.placeBuilt(B.FARM, 23, 13);
  world.placeBuilt(B.FARM, 23, 16);
  world.placeBuilt(B.WORKSHOP, 14, 17);
  world.placeBuilt(B.SOLAR, 19, 17);
  world.placeBuilt(B.STORAGE, 23, 19);
  world.placeBuilt(B.LAMP, 17, 16);
  world.placeBuilt(B.LAMP, 22, 12);
  world.placeBuilt(B.LAMP, 18, 20);
  // West bunk annex so all six have beds; one more bed mid-build for the cover frame.
  world.placeBuilt(B.BED, 12, 11);
  world.placeBuilt(B.BED, 12, 14);
  const bp = world.placeBlueprint(B.BED, 11, 17, true);
  if (bp) bp.built = 0.45;
  // Stock the colony so the frame reads as a working settlement.
  world.resources = { food: 44, wood: 34, stone: 18, meals: 18, power: 0 };
  world.dropResource('food', 24, 11, 6);
  world.dropResource('wood', 12, 18, 5);
  // Farms at varied growth so rows read green and gold.
  const farms = world.buildings.filter((b) => b.kind === B.FARM);
  if (farms[0]) farms[0].growth = 100;
  if (farms[1]) farms[1].growth = 62;
  if (farms[2]) farms[2].growth = 24;
}

function advanceTo(world, day, hour) {
  const target = (day - 1) * DAY_SECONDS + (hour / 24) * DAY_SECONDS - world.dayStart;
  const delta = target - world.time;
  if (delta > 0) world.runSeconds(delta);
}

export function stageShot(name, world, ui) {
  world.reset();
  buildSettlement(world);
  ui.menuOpen = true;
  ui.paused = false;
  ui.speed = 1;
  ui.selectedKind = null;
  ui.hoverTile = null;
  ui.selectedColonist = 0;

  if (name === 'work') {
    advanceTo(world, 3, 11);
    ui.selectedKind = B.FARM;
    ui.hoverTile = { x: 9, y: 19 };
    const tobin = world.colonists.find((c) => c.name === 'Tobin');
    if (tobin) ui.selectedColonist = tobin.id;
    world.runSeconds(6);
  } else if (name === 'night') {
    advanceTo(world, 4, 20.6);
    world.trader = { x: 33.5, y: 25.5, left: DAY_SECONDS * 0.4 };
    world.say('A shore trader anchors to the south — meals trade for wood.');
    ui.selectedKind = B.LAMP;
    ui.hoverTile = { x: 21, y: 19 };
    world.runSeconds(5);
  } else if (name === 'goal') {
    // Grow the colony: two arrivals, extra beds, deep stores, then run to a winter morning.
    world.placeBuilt(B.BED, 11, 17);
    world.placeBuilt(B.BED, 10, 20);
    world.addColonist(ARRIVALS[0], 33, 25);
    world.addColonist(ARRIVALS[1], 32, 25);
    world.resources = { food: 48, wood: 62, stone: 30, meals: 22, power: 0 };
    advanceTo(world, 24, 9.5);
    world.weather = 'snow';
    world.weatherLeft = DAY_SECONDS * 0.6;
    world.say('Winter grips the shore — stores are deep, lamps lit early.');
    ui.selectedKind = B.WALL;
    ui.hoverTile = { x: 11, y: 10 };
    const mara = world.colonists.find((c) => c.name === 'Mara');
    if (mara) ui.selectedColonist = mara.id;
    world.runSeconds(6);
  } else {
    // cover: a busy day-6 morning, build menu open, construction under way.
    advanceTo(world, 6, 10.2);
    ui.selectedKind = B.KITCHEN;
    ui.hoverTile = { x: 10, y: 20 };
    const mara = world.colonists.find((c) => c.name === 'Mara');
    if (mara) ui.selectedColonist = mara.id;
    world.runSeconds(3);
  }
  return { screen: SCREEN_PLAY };
}
