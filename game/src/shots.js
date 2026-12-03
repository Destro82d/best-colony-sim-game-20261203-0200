// Screenshot staging behind ?shot=cover|work|winter|victory. Each scene builds the
// late-game Emberfall town with the game's own placement rules, plays the simulation
// forward to a fixed moment, then choreographs the cast into the frame — same seed, same
// frame. The four shots form an arc: the Day-24 dusk compound, Day-15 farm work, a
// Day-27 winter evening, and the Day-30 victory screen.

import { ARRIVALS, B, CATALOG_BY_KIND, DAY_SECONDS, G, MAP_W } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const idx = (x, y) => y * MAP_W + x;

/** Place a finished building, first clearing any tree/rock under its footprint — the land
 *  a working colony would have felled and quarried before building there. */
function put(world, kind, x, y) {
  const c = CATALOG_BY_KIND[kind];
  for (let dy = 0; dy < c.h; dy += 1) {
    for (let dx = 0; dx < c.w; dx += 1) {
      const g = world.ground[idx(x + dx, y + dy)];
      if (g === G.TREE || g === G.ROCK) world.ground[idx(x + dx, y + dy)] = G.GRASS;
    }
  }
  return world.placeBuilt(kind, x, y);
}

/** Lay a packed-earth path over grass/dirt tiles in a rectangle. */
function path(world, x0, y0, x1, y1) {
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const g = world.ground[idx(x, y)];
      if (g === G.GRASS || g === G.DIRT) world.ground[idx(x, y)] = G.PATH;
    }
  }
}

/** The Emberfall town: palisade, hall, bunkhouse, farm rows, workshops, solar, storage. */
function buildTown(world) {
  // Palisade: north wall with two gates and one unfinished gap, east wall with a gate,
  // west stubs tying into the bunkhouse. The south shore stays open.
  for (let x = 8; x <= 31; x += 1) {
    if (x === 18 || x === 22) put(world, B.DOOR, x, 8);
    else if (x === 24 || x === 25) continue; // the gap still being built
    else put(world, B.WALL, x, 8);
  }
  put(world, B.WALL, 7, 8); put(world, B.WALL, 7, 9);
  for (let y = 9; y <= 17; y += 1) {
    if (y === 13) put(world, B.DOOR, 32, y);
    else put(world, B.WALL, 32, y);
  }

  // Bunkhouse (west): four beds and a shared table behind its own walls.
  for (let x = 7; x <= 12; x += 1) {
    put(world, B.WALL, x, 10);
    if (x !== 9) put(world, B.WALL, x, 15);
  }
  for (let y = 11; y <= 14; y += 1) { put(world, B.WALL, 7, y); put(world, B.WALL, 12, y); }
  put(world, B.DOOR, 9, 15);
  put(world, B.BED, 8, 11); put(world, B.BED, 11, 11);
  put(world, B.BED, 8, 13); put(world, B.BED, 11, 13);
  put(world, B.TABLE, 9, 12);

  // Hall (centre): four beds, kitchen, table, storage.
  for (let x = 14; x <= 21; x += 1) {
    put(world, B.WALL, x, 10);
    if (x !== 17) put(world, B.WALL, x, 15);
  }
  for (let y = 11; y <= 14; y += 1) { put(world, B.WALL, 14, y); put(world, B.WALL, 21, y); }
  put(world, B.DOOR, 17, 15);
  put(world, B.BED, 15, 11); put(world, B.BED, 16, 11);
  put(world, B.BED, 18, 11); put(world, B.BED, 20, 11);
  put(world, B.KITCHEN, 19, 13);
  put(world, B.TABLE, 15, 13);
  put(world, B.STORAGE, 15, 14); // clear of the door tile (17,14) so the hall stays reachable

  // Farm rows (east): nine plots in three rows with path lanes between them.
  for (const fy of [9, 12, 15]) {
    for (const fx of [23, 26, 29]) put(world, B.FARM, fx, fy);
  }

  // North band: solar array, workshop, storage, lamps inside the palisade.
  put(world, B.SOLAR, 24, 4); put(world, B.SOLAR, 27, 4); put(world, B.SOLAR, 30, 4);
  put(world, B.WORKSHOP, 17, 5);
  put(world, B.STORAGE, 20, 5);
  put(world, B.STORAGE, 28, 7);
  put(world, B.LAMP, 22, 6); put(world, B.LAMP, 31, 6); put(world, B.LAMP, 15, 7);

  // South band: workshops, more solar, a second kitchen, storage yard, lamps.
  put(world, B.WORKSHOP, 11, 17); put(world, B.WORKSHOP, 14, 17);
  put(world, B.SOLAR, 18, 17); put(world, B.SOLAR, 21, 17);
  put(world, B.KITCHEN, 24, 17);
  put(world, B.STORAGE, 11, 20); put(world, B.STORAGE, 14, 20);
  put(world, B.LAMP, 10, 16); put(world, B.LAMP, 17, 16); put(world, B.LAMP, 22, 12);
  put(world, B.LAMP, 31, 12); put(world, B.LAMP, 28, 18); put(world, B.LAMP, 13, 19);

  // Path network: main street, gate roads, farm lanes, yard fronts.
  path(world, 8, 16, 31, 16);
  path(world, 18, 8, 18, 15);
  path(world, 22, 8, 22, 20);
  path(world, 9, 16, 10, 20);
  path(world, 23, 11, 30, 11);
  path(world, 23, 14, 30, 14);
  path(world, 23, 19, 28, 19);
  path(world, 11, 19, 17, 19);
  path(world, 15, 7, 23, 7);

  // Courtyard trees the town kept for shade.
  world.ground[idx(13, 12)] = G.TREE;
  world.ground[idx(13, 18)] = G.TREE;

  // Deep late-game stores.
  world.resources = { food: 170, wood: 230, stone: 95, meals: 34, power: 0 };

  // Eight souls: the starting six plus two who washed ashore during the first weeks.
  world.addColonist(ARRIVALS[0], 33, 25);
  world.addColonist(ARRIVALS[1], 32, 25);
  world.arrivalIndex = 2; // Sella and Bram are already ashore; only Noor could still arrive

  // Stand the cast on open ground in the town they built (the landing spawn tiles are
  // inside the bunkhouse walls now, where no path out exists).
  const stands = {
    Mara: [18, 16], Tobin: [24, 14], Ines: [17, 13], Joss: [12, 19],
    Priya: [17, 7], Odo: [22, 16], Sella: [27, 11], Bram: [16, 20],
  };
  for (const c of world.colonists) {
    const s = stands[c.name];
    if (s) { c.x = s[0] + 0.5; c.y = s[1] + 0.5; c.path = []; c.pathI = 0; c.task = null; }
  }
}

function advanceTo(world, day, hour) {
  const target = (day - 1) * DAY_SECONDS + (hour / 24) * DAY_SECONDS - world.dayStart;
  const delta = target - world.time;
  // Coarse steps for the long haul; the final choreography runs at full resolution.
  if (delta > 0) world.runSeconds(delta, 1 / 6);
}

/** Fresh construction + stockpiles at the freeze moment (the long advance consumes both). */
function restock(world) {
  const wallBp = world.placeBlueprint(B.WALL, 24, 8, true);
  if (wallBp) wallBp.built = 0.4;
  const storeBp = world.placeBlueprint(B.STORAGE, 16, 20, true);
  if (storeBp) storeBp.built = 0.55;
  world.dropResource('food', 24, 11, 6);
  world.dropResource('food', 27, 14, 6);
  world.dropResource('wood', 12, 21, 8);
  world.dropResource('wood', 20, 21, 5);
  world.dropResource('stone', 29, 6, 5);
  world.dropResource('food', 20, 6, 5);
  return { wallBp, storeBp };
}

/** Set farm growth to a readable mix so harvest work is under way. */
function stageFarms(world, growth) {
  world.buildings.filter((b) => b.kind === B.FARM)
    .forEach((b, i) => { b.growth = growth[i % growth.length]; });
}

function findBuilding(world, kind, x, y) {
  return world.buildings.find((b) => b.kind === kind && b.x === x && b.y === y);
}

/** Hand each colonist a distinct job for the frame; the sim then executes them for real.
 *  Needs are floored so a critical-needs interrupt does not steal the assigned job
 *  before the frame freezes — the cast has just eaten and rested. */
function choreograph(world, plan) {
  for (const [name, task] of Object.entries(plan)) {
    const c = world.colonists.find((o) => o.name === name && o.alive);
    if (!c) continue;
    c.food = Math.max(c.food, 72);
    c.rest = Math.max(c.rest, 62);
    c.task = task;
    c.path = []; c.pathI = 0; c.workT = 0;
    world.startTask(c);
  }
}

export function stageShot(name, world, ui) {
  world.reset();
  buildTown(world);
  ui.menuOpen = true;
  ui.paused = false;
  ui.speed = 1;
  ui.selectedKind = null;
  ui.hoverTile = null;
  ui.selectedColonist = 0;
  ui.cam = { cx: 18.4, cy: 12.8, zoom: 1.78 };

  if (name === 'work') {
    // Day 15, summer morning in the farm rows, close in: harvest, tend, haul, cook.
    advanceTo(world, 15, 10.6);
    stageFarms(world, [100, 78, 45, 100, 62, 30, 88, 100, 55]);
    const { storeBp } = restock(world);
    choreograph(world, {
      Tobin: { type: 'harvest', b: findBuilding(world, B.FARM, 23, 9) },
      Sella: { type: 'tend', b: findBuilding(world, B.FARM, 26, 12) },
      Odo: { type: 'harvest', b: findBuilding(world, B.FARM, 29, 15) },
      Joss: { type: 'haul' },
      Bram: { type: 'haul' },
      Ines: { type: 'cook', b: findBuilding(world, B.KITCHEN, 24, 17) },
      Mara: { type: 'build', b: storeBp },
      Priya: { type: 'research', b: findBuilding(world, B.WORKSHOP, 17, 5) },
    });
    ui.cam = { cx: 26.5, cy: 13, zoom: 2.2 };
    ui.selectedKind = B.FARM;
    ui.hoverTile = { x: 29, y: 18 };
    const tobin = world.colonists.find((c) => c.name === 'Tobin');
    if (tobin) ui.selectedColonist = tobin.id;
    world.runSeconds(9);
  } else if (name === 'winter') {
    // Day 27, winter dusk: snow on roofs and fields, windows and lamps warm against it.
    advanceTo(world, 27, 16.8);
    stageFarms(world, [100, 45, 20, 65, 30, 15, 55, 80, 25]);
    const { wallBp, storeBp } = restock(world);
    world.weather = 'snow';
    world.weatherLeft = DAY_SECONDS * 0.6;
    world.say('Winter grips the shore — stores are deep, lamps lit early.');
    choreograph(world, {
      Mara: { type: 'build', b: storeBp },
      Tobin: { type: 'harvest', b: findBuilding(world, B.FARM, 23, 12) },
      Ines: { type: 'cook', b: findBuilding(world, B.KITCHEN, 19, 13) },
      Priya: { type: 'research', b: findBuilding(world, B.WORKSHOP, 14, 17) },
      Joss: { type: 'haul' },
      Sella: { type: 'tend', b: findBuilding(world, B.FARM, 26, 15) },
      Odo: { type: 'haul' },
      Bram: { type: 'build', b: wallBp },
    });
    ui.selectedKind = B.LAMP;
    ui.hoverTile = { x: 20, y: 16 };
    const mara = world.colonists.find((c) => c.name === 'Mara');
    if (mara) ui.selectedColonist = mara.id;
    world.runSeconds(6);
  } else if (name === 'victory') {
    // Day 30 survived: run past the goal line into the victory screen over the town.
    advanceTo(world, 30, 18);
    restock(world);
    world.runSeconds(6);
    advanceTo(world, 31, 8.5); // the win fires at midnight; hold the frame at dawn instead
    world.time = 30 * DAY_SECONDS + (8.5 / 24) * DAY_SECONDS - world.dayStart;
    world.weather = 'snow';
    world.weatherLeft = DAY_SECONDS * 0.6;
    world.resources.power = world.powerNow();
    // Spread the cast around the town they saved so the victory text stays clear.
    const stands = {
      Mara: [18, 16], Tobin: [24, 14], Ines: [20, 14], Joss: [12, 19],
      Priya: [17, 7], Odo: [22, 16], Sella: [27, 11], Bram: [16, 20],
    };
    for (const c of world.colonists) {
      c.job = 'idle'; c.sick = 0; c.path = []; c.pathI = 0;
      const s = stands[c.name];
      if (s) { c.x = s[0] + 0.5; c.y = s[1] + 0.5; }
    }
    const mara = world.colonists.find((c) => c.name === 'Mara');
    if (mara) ui.selectedColonist = mara.id;
    return { screen: SCREEN_OVER };
  } else {
    // Cover: day 24 at golden hour — the whole compound working, lamps warming up.
    advanceTo(world, 24, 17.9);
    stageFarms(world, [100, 78, 45, 100, 62, 30, 88, 100, 55]);
    const { wallBp } = restock(world);
    choreograph(world, {
      Mara: { type: 'build', b: wallBp },
      Tobin: { type: 'harvest', b: findBuilding(world, B.FARM, 23, 12) },
      Ines: { type: 'cook', b: findBuilding(world, B.KITCHEN, 19, 13) },
      Joss: { type: 'haul' },
      Priya: { type: 'research', b: findBuilding(world, B.WORKSHOP, 11, 17) },
      Odo: { type: 'tend', b: findBuilding(world, B.FARM, 26, 9) },
      Sella: { type: 'harvest', b: findBuilding(world, B.FARM, 26, 15) },
      Bram: { type: 'haul' },
    });
    ui.selectedKind = B.KITCHEN;
    ui.hoverTile = { x: 26, y: 19 };
    const mara = world.colonists.find((c) => c.name === 'Mara');
    if (mara) ui.selectedColonist = mara.id;
    world.runSeconds(9.5);
  }
  return { screen: SCREEN_PLAY };
}
