// Emberfall Landing — a colony sim about six castaways building a home on a cold shore.
// Layout constants, the build catalogue, colonist roster and tuning numbers live here so the
// sim, the renderer and the screenshot staging all read the same truth.

export const VIEW = { width: 1280, height: 800 };
export const TOP_BAR = 56;
export const BOTTOM_BAR = 72;
export const LEFT_PANEL = 196;
export const RIGHT_PANEL = 220;

export const TILE = 24;
export const MAP_W = 36;
export const MAP_H = 28;
export const MAP_X = LEFT_PANEL;
export const MAP_Y = TOP_BAR;

/** Fixed simulation step, in game-seconds. One game day is 240 steps-seconds of clock time. */
export const STEP = 1 / 30;
export const DAY_SECONDS = 240;
export const DAYS_PER_SEASON = 8;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const GOAL_DAY = 30;
export const GOAL_POP = 8;

/** Tile kinds on the ground layer. */
export const G = { GRASS: 0, DIRT: 1, SAND: 2, WATER: 3, ROCK: 4, TREE: 5, FLOOR: 6, FARM: 7, PATH: 8 };

/** Building kinds placed on tiles. WALL and DOOR sit on the structure layer. */
export const B = {
  WALL: 'wall', DOOR: 'door', BED: 'bed', KITCHEN: 'kitchen', FARM: 'farm',
  WORKSHOP: 'workshop', STORAGE: 'storage', SOLAR: 'solar', LAMP: 'lamp', TABLE: 'table',
};

/**
 * The build catalogue: cost in resources, build time in game-seconds, footprint in tiles,
 * and the one-line job it does. Order is the build-menu order.
 */
export const CATALOG = [
  { kind: B.WALL, name: 'Wall', icon: '▦', cost: { wood: 2 }, time: 6, w: 1, h: 1, blurb: 'Blocks wind and feet' },
  { kind: B.DOOR, name: 'Door', icon: '▥', cost: { wood: 3 }, time: 8, w: 1, h: 1, blurb: 'A way through a wall' },
  { kind: B.BED, name: 'Bed', icon: '▤', cost: { wood: 6 }, time: 14, w: 1, h: 2, blurb: 'Restores rest + morale' },
  { kind: B.KITCHEN, name: 'Kitchen', icon: '♨', cost: { wood: 10, stone: 6 }, time: 30, w: 2, h: 2, blurb: 'Cooks 2 food → 1 meal' },
  { kind: B.FARM, name: 'Farm plot', icon: '❦', cost: { wood: 2 }, time: 10, w: 2, h: 2, blurb: 'Grows 6 food per harvest' },
  { kind: B.WORKSHOP, name: 'Workshop', icon: '⚒', cost: { wood: 12, stone: 8 }, time: 36, w: 2, h: 2, blurb: 'Research + crafting' },
  { kind: B.STORAGE, name: 'Storage', icon: '▣', cost: { wood: 8 }, time: 16, w: 2, h: 1, blurb: 'Haulers stockpile here' },
  { kind: B.SOLAR, name: 'Solar panel', icon: '☀', cost: { stone: 10 }, time: 24, w: 2, h: 2, blurb: '+30 power by day' },
  { kind: B.LAMP, name: 'Lamp', icon: '✦', cost: { stone: 3 }, time: 8, w: 1, h: 1, blurb: 'Light + morale at night' },
  { kind: B.TABLE, name: 'Table', icon: '⊞', cost: { wood: 5 }, time: 10, w: 2, h: 1, blurb: 'Eat together, +morale' },
];

export const CATALOG_BY_KIND = Object.fromEntries(CATALOG.map((c) => [c.kind, c]));

/** The starting six. Skills are 0..10 and bias who takes which job. */
export const ROSTER = [
  { name: 'Mara', color: '#e4572e', skills: { build: 8, farm: 3, cook: 4, haul: 5, research: 2 } },
  { name: 'Tobin', color: '#2e86ab', skills: { build: 4, farm: 9, cook: 3, haul: 6, research: 2 } },
  { name: 'Ines', color: '#f2a541', skills: { build: 3, farm: 4, cook: 9, haul: 4, research: 5 } },
  { name: 'Joss', color: '#7fb069', skills: { build: 6, farm: 5, cook: 2, haul: 9, research: 3 } },
  { name: 'Priya', color: '#9b5de5', skills: { build: 2, farm: 3, cook: 5, haul: 3, research: 9 } },
  { name: 'Odo', color: '#ef476f', skills: { build: 7, farm: 6, cook: 4, haul: 7, research: 4 } },
];

export const ARRIVALS = [
  { name: 'Sella', color: '#06d6a0', skills: { build: 5, farm: 7, cook: 6, haul: 5, research: 3 } },
  { name: 'Bram', color: '#ffd166', skills: { build: 9, farm: 2, cook: 3, haul: 8, research: 2 } },
  { name: 'Noor', color: '#118ab2', skills: { build: 3, farm: 8, cook: 7, haul: 4, research: 6 } },
];

export const START_RESOURCES = { food: 14, wood: 40, stone: 22, meals: 6, power: 0 };
export const RESOURCE_ICONS = { food: '🍎', wood: '🪵', stone: '🪨', meals: '🍲', power: '⚡' };

export const JOB_LABEL = {
  build: 'Building', farm: 'Farming', cook: 'Cooking', haul: 'Hauling',
  research: 'Research', gather: 'Gathering', eat: 'Eating', sleep: 'Sleeping',
  idle: 'Idle', sick: 'Resting (ill)', wander: 'Wandering',
};
export const JOB_ICON = {
  build: '⚒', farm: '❦', cook: '♨', haul: '▣', research: '⚗',
  gather: '🪓', eat: '🍲', sleep: '☾', idle: '·', sick: '✚', wander: '➤',
};
