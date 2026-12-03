// The colony simulation: terrain, buildings, colonists with needs and jobs, production
// chains (farm -> kitchen -> meals), power, seasons, events, and the 30-day goal.
// Everything runs on a fixed step from a seeded generator, so a seed replays exactly.

import {
  ARRIVALS, B, CATALOG_BY_KIND, DAY_SECONDS, DAYS_PER_SEASON, G, GOAL_DAY, GOAL_POP,
  MAP_H, MAP_W, ROSTER, SEASONS, START_RESOURCES,
} from './config.js';
import { makeRng, rngInt, rngPick, rngRange, tileHash } from './random.js';

export const EV = { NONE: 0, OVER: 1, WIN: 2 };

const idx = (x, y) => y * MAP_W + x;
const inMap = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;

let nextId = 1;

export class World {
  constructor(seed = 7) {
    this.seed = seed;
    this.reset();
  }

  reset() {
    nextId = 1;
    this.rng = makeRng(this.seed);
    this.time = 0; // game-seconds since landing; day 1 starts at 07:00
    this.dayStart = 7 * 3600 / (24 * 3600 / DAY_SECONDS); // 07:00 expressed in day-seconds
    this.resources = { ...START_RESOURCES };
    this.research = 0;
    this.ground = new Uint8Array(MAP_W * MAP_H);
    this.shade = new Float32Array(MAP_W * MAP_H);
    this.buildings = []; // {id, kind, x, y, w, h, built 0..1, growth, stock}
    this.blueprints = []; // buildings with built < 1 live here too (same objects, in buildings)
    this.drops = []; // {id, kind: 'food'|'wood'|'stone', x, y, amount}
    this.colonists = [];
    this.log = [];
    this.alerts = [];
    this.weather = 'clear'; // clear | rain | snow
    this.weatherLeft = 0;
    this.trader = null; // {x, y, left}
    this.over = false;
    this.won = false;
    this.stats = { mealsCooked: 0, harvests: 0, built: 0, researchDone: 0 };
    this.nextEventDay = 2;
    this.arrivalIndex = 0;
    this.generateTerrain();
    for (const person of ROSTER) this.addColonist(person, 11 + rngInt(this.rng, 3), 12 + rngInt(this.rng, 3));
    this.say('Day 1: six castaways make landfall at Emberfall.');
    this.say('Goal: survive 30 days and grow to 8 souls.');
  }

  // ---------- terrain ----------
  generateTerrain() {
    const rng = this.rng;
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) {
        const h = tileHash(x, y, this.seed);
        this.shade[idx(x, y)] = h;
        this.ground[idx(x, y)] = h < 0.12 ? G.DIRT : G.GRASS;
      }
    }
    // A pond in the south-east and a sand shore along the south edge.
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) {
        const dx = x - 29; const dy = y - 22;
        if (dx * dx / 14 + dy * dy / 7 < 1) this.ground[idx(x, y)] = G.WATER;
        else if (y >= MAP_H - 2) this.ground[idx(x, y)] = G.SAND;
        else if (dx * dx / 22 + dy * dy / 11 < 1) this.ground[idx(x, y)] = G.SAND;
      }
    }
    // Forest west, rocks north-east, scattered singles elsewhere; keep the landing clearing open.
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) {
        const g = this.ground[idx(x, y)];
        if (g === G.WATER || g === G.SAND) continue;
        const clearing = x >= 13 && x <= 24 && y >= 9 && y <= 19;
        if (clearing) continue;
        const h = tileHash(x * 3 + 40, y * 5 + 9, this.seed);
        if (x < 9 && h < 0.55) this.ground[idx(x, y)] = G.TREE;
        else if (x > 26 && y < 8 && h < 0.4) this.ground[idx(x, y)] = G.ROCK;
        else if (h < 0.05) this.ground[idx(x, y)] = G.TREE;
        else if (h > 0.97) this.ground[idx(x, y)] = G.ROCK;
      }
    }
    void rng;
  }

  // ---------- queries ----------
  get day() { return Math.floor((this.time + this.dayStart) / DAY_SECONDS) + 1; }
  get dayFrac() { return ((this.time + this.dayStart) % DAY_SECONDS) / DAY_SECONDS; } // 0=midnight
  get hour() { return this.dayFrac * 24; }
  get season() { return SEASONS[Math.floor((this.day - 1) / DAYS_PER_SEASON) % 4]; }
  get isNight() { const h = this.hour; return h < 6 || h >= 19; }
  get population() { return this.colonists.filter((c) => c.alive).length; }

  buildingAt(x, y) {
    for (const b of this.buildings) {
      if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return b;
    }
    return null;
  }

  passable(x, y) {
    if (!inMap(x, y)) return false;
    const g = this.ground[idx(x, y)];
    if (g === G.WATER || g === G.ROCK || g === G.TREE) return false;
    const b = this.buildingAt(x, y);
    if (!b) return true;
    if (b.built < 1) return true; // blueprints can be walked over
    return b.kind === B.DOOR || b.kind === B.FARM || b.kind === B.LAMP;
  }

  /** A* over the tile grid. Returns a list of {x,y} waypoints (tile centres), or null.
   *  When the target tile is furniture or sealed off, nearby passable tiles are tried in
   *  distance order until one is reachable (a bed's only reachable side may be two tiles away). */
  findPath(sx, sy, tx, ty) {
    if (!inMap(tx, ty)) return null;
    const candidates = [];
    for (let dy = -3; dy <= 3; dy += 1) {
      for (let dx = -3; dx <= 3; dx += 1) {
        const nx = tx + dx; const ny = ty + dy;
        if (nx === sx && ny === sy && !(tx === sx && ty === sy)) continue; // never path to oneself
        if (this.passable(nx, ny)) {
          // Prefer tiles closest to the target itself, then closest to the walker.
          candidates.push({ x: nx, y: ny, d: Math.max(Math.abs(dx), Math.abs(dy)) * 10 + Math.abs(nx - sx) + Math.abs(ny - sy) });
        }
      }
    }
    candidates.sort((a, b) => a.d - b.d);
    for (const cand of candidates) {
      const path = this.astar(sx, sy, cand.x, cand.y);
      if (path) return path;
    }
    return null;
  }

  astar(sx, sy, tx, ty) {
    const open = [{ x: sx, y: sy, g: 0, f: 0, parent: null }];
    const seen = new Map([[idx(sx, sy), open[0]]]);
    const closed = new Set();
    const h = (x, y) => Math.abs(x - tx) + Math.abs(y - ty);
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i += 1) if (open[i].f < open[bi].f) bi = i;
      const cur = open.splice(bi, 1)[0];
      if (cur.x === tx && cur.y === ty) {
        const path = [];
        let n = cur;
        while (n) { path.unshift({ x: n.x, y: n.y }); n = n.parent; }
        return path;
      }
      closed.add(idx(cur.x, cur.y));
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.x + dx; const ny = cur.y + dy;
        if (!this.passable(nx, ny) || closed.has(idx(nx, ny))) continue;
        const g = cur.g + 1;
        const prev = seen.get(idx(nx, ny));
        if (prev && prev.g <= g) continue;
        const node = { x: nx, y: ny, g, f: g + h(nx, ny), parent: cur };
        seen.set(idx(nx, ny), node);
        open.push(node);
      }
    }
    return null;
  }

  // ---------- construction ----------
  canAfford(kind) {
    const c = CATALOG_BY_KIND[kind];
    return Object.entries(c.cost).every(([r, n]) => this.resources[r] >= n);
  }

  canPlace(kind, x, y) {
    const c = CATALOG_BY_KIND[kind];
    for (let dy = 0; dy < c.h; dy += 1) {
      for (let dx = 0; dx < c.w; dx += 1) {
        const tx = x + dx; const ty = y + dy;
        if (!inMap(tx, ty)) return false;
        const g = this.ground[idx(tx, ty)];
        if (g === G.WATER || g === G.ROCK || g === G.TREE) return false;
        if (this.buildingAt(tx, ty)) return false;
      }
    }
    return true;
  }

  placeBlueprint(kind, x, y, free = false) {
    const c = CATALOG_BY_KIND[kind];
    if (!this.canPlace(kind, x, y)) return null;
    if (!free) {
      if (!this.canAfford(kind)) return null;
      for (const [r, n] of Object.entries(c.cost)) this.resources[r] -= n;
    }
    const b = {
      id: nextId++, kind, x, y, w: c.w, h: c.h, built: 0, growth: 0, stock: 0, work: 0,
    };
    this.buildings.push(b);
    return b;
  }

  /** Instant-build for staging scenes: places and completes a building without cost. */
  placeBuilt(kind, x, y) {
    const b = this.placeBlueprint(kind, x, y, true);
    if (b) { b.built = 1; this.finishBuilding(b); }
    return b;
  }

  finishBuilding(b) {
    if (b.kind === B.FARM) {
      for (let dy = 0; dy < b.h; dy += 1) {
        for (let dx = 0; dx < b.w; dx += 1) this.ground[idx(b.x + dx, b.y + dy)] = G.FARM;
      }
    }
    if (b.kind === B.WALL || b.kind === B.DOOR || b.kind === B.BED || b.kind === B.KITCHEN
      || b.kind === B.WORKSHOP || b.kind === B.STORAGE || b.kind === B.TABLE) {
      for (let dy = 0; dy < b.h; dy += 1) {
        for (let dx = 0; dx < b.w; dx += 1) {
          if (this.ground[idx(b.x + dx, b.y + dy)] !== G.FARM) this.ground[idx(b.x + dx, b.y + dy)] = G.FLOOR;
        }
      }
    }
    this.stats.built += 1;
  }

  addColonist(person, x, y) {
    const c = {
      id: nextId++, name: person.name, color: person.color, skills: person.skills,
      x: x + 0.5, y: y + 0.5, tx: x, ty: y, path: [], pathI: 0,
      job: 'idle', task: null, workT: 0, carry: null, carryN: 0,
      food: rngRange(this.rng, 65, 85), rest: rngRange(this.rng, 70, 90),
      morale: rngRange(this.rng, 60, 80), health: 100, alive: true, sick: 0,
      bedId: 0, phase: rngRange(this.rng, 0, Math.PI * 2), facing: 1,
    };
    this.colonists.push(c);
    return c;
  }

  say(text) {
    this.log.unshift({ day: this.day, text });
    if (this.log.length > 40) this.log.length = 40;
  }

  alert(text, kind = 'info') {
    this.alerts.unshift({ text, kind, t: this.time });
    if (this.alerts.length > 6) this.alerts.length = 6;
    this.say(text);
  }

  // ---------- tasks ----------
  /** Build the colonist's next task from colony state. Priority: needs, then colony work. */
  chooseTask(c) {
    const R = this.resources;
    if (c.sick > 0) return { type: 'sick' };
    if (c.food < 38 && R.meals > 0) return { type: 'eat' };
    if (c.rest < 18 || (this.isNight && c.rest < 55)) {
      const bed = this.freeBed(c);
      if (bed) return { type: 'sleep', bed };
      if (c.rest < 10) return { type: 'sleep', bed: null };
    }
    // Colony work, scored by urgency and the colonist's skill.
    const options = [];
    for (const b of this.buildings) {
      if (b.built < 1) options.push({ type: 'build', b, score: 60 + c.skills.build * 3 });
    }
    for (const b of this.buildings) {
      if (b.kind === B.FARM && b.built >= 1) {
        if (b.growth >= 100) options.push({ type: 'harvest', b, score: 64 + c.skills.farm * 3 });
        else if (b.growth < 70) options.push({ type: 'tend', b, score: 44 + c.skills.farm * 2 });
      }
      if (b.kind === B.KITCHEN && b.built >= 1 && R.food >= 2 && R.meals < 20) {
        options.push({ type: 'cook', b, score: 54 + c.skills.cook * 3 + (R.meals < 8 ? 30 : 0) });
      }
      if (b.kind === B.WORKSHOP && b.built >= 1 && this.powerNow() > 0) {
        // Research competes with tend/haul for a skilled researcher's time; at the old
        // weight it never won a single shift in a 30-day colony.
        options.push({ type: 'research', b, score: 38 + c.skills.research * 3 });
      }
    }
    if (this.drops.length && this.buildings.some((b) => b.kind === B.STORAGE && b.built >= 1)) {
      options.push({ type: 'haul', score: 47 + c.skills.haul * 3 });
    }
    if (R.wood < 26) options.push({ type: 'gather', res: 'wood', score: 42 + c.skills.haul * 2 });
    if (R.stone < 14) options.push({ type: 'gather', res: 'stone', score: 40 + c.skills.haul * 2 });
    if (R.food < 8 && !this.buildings.some((b) => b.kind === B.FARM && b.built >= 1)) {
      options.push({ type: 'gather', res: 'food', score: 38 + c.skills.farm * 2 });
    }
    if (!options.length) return { type: 'wander' };
    options.sort((a, b2) => b2.score - a.score);
    return options[0];
  }

  freeBed(c) {
    if (c.bedId) {
      const mine = this.buildings.find((b) => b.id === c.bedId && b.built >= 1);
      if (mine) return mine;
    }
    const taken = new Set(this.colonists.filter((o) => o !== c && o.bedId).map((o) => o.bedId));
    const bed = this.buildings.find((b) => b.kind === B.BED && b.built >= 1 && !taken.has(b.id));
    if (bed) c.bedId = bed.id;
    return bed || null;
  }

  powerNow() {
    let gen = 0; let use = 0;
    const daylight = this.hour >= 6 && this.hour < 19 && this.weather !== 'rain';
    for (const b of this.buildings) {
      if (b.built < 1) continue;
      if (b.kind === B.SOLAR) gen += daylight ? 30 : 0;
      if (b.kind === B.LAMP) use += this.isNight ? 4 : 0;
      if (b.kind === B.WORKSHOP) use += 6;
      if (b.kind === B.KITCHEN) use += 3;
    }
    return gen - use;
  }

  /** Send a colonist to a tile; returns true when a path exists. */
  goTo(c, tx, ty) {
    const path = this.findPath(Math.floor(c.x), Math.floor(c.y), tx, ty);
    if (!path || !path.length) { c.pathFail = true; return false; }
    c.pathFail = false;
    c.path = path; c.pathI = path.length > 1 ? 1 : 0;
    return true;
  }

  atTile(c, tx, ty) {
    return Math.abs(c.x - (tx + 0.5)) < 0.6 && Math.abs(c.y - (ty + 0.5)) < 0.6;
  }

  nearBuilding(c, b) {
    return c.x >= b.x - 1.6 && c.x <= b.x + b.w + 0.6 && c.y >= b.y - 1.6 && c.y <= b.y + b.h + 0.6;
  }

  dropResource(kind, x, y, amount) {
    const existing = this.drops.find((d) => d.kind === kind && d.x === x && d.y === y);
    if (existing) existing.amount += amount;
    else this.drops.push({ id: nextId++, kind, x, y, amount });
  }

  // ---------- main step ----------
  step(dt) {
    if (this.over) return this.won ? EV.WIN : EV.OVER;
    const prevDay = this.day;
    this.time += dt;
    if (this.day !== prevDay) this.onNewDay();
    this.stepWeather(dt);
    this.stepFarms(dt);
    this.stepTrader(dt);
    for (const c of this.colonists) if (c.alive) this.stepColonist(c, dt);
    this.resources.power = this.powerNow();
    // Goal checks.
    if (this.day > GOAL_DAY) {
      this.over = true;
      this.won = this.population >= GOAL_POP;
      this.alert(this.won
        ? `Day 30 reached with ${this.population} souls — Emberfall endures!`
        : `Day 30 reached, but only ${this.population} souls remain.`, this.won ? 'good' : 'bad');
      return this.won ? EV.WIN : EV.OVER;
    }
    if (this.population === 0) {
      this.over = true; this.won = false;
      this.alert('The last colonist has fallen. Emberfall is silent.', 'bad');
      return EV.OVER;
    }
    return EV.NONE;
  }

  onNewDay() {
    const d = this.day;
    if (d > 1 && (d - 1) % DAYS_PER_SEASON === 0) this.say(`${this.season} begins.`);
    // Weather roll for the day.
    const roll = this.rng();
    if (this.season === 'Winter' && roll < 0.35) { this.weather = 'snow'; this.weatherLeft = DAY_SECONDS * 0.7; }
    else if (roll < 0.28) { this.weather = 'rain'; this.weatherLeft = DAY_SECONDS * rngRange(this.rng, 0.3, 0.8); this.say('Rain sweeps the shore — farms drink deep.'); }
    else this.weather = 'clear';
    // Events.
    if (d >= this.nextEventDay) {
      this.nextEventDay = d + 2 + rngInt(this.rng, 3);
      const ev = rngPick(this.rng, ['trader', 'illness', 'arrival', 'cache', 'trader']);
      if (ev === 'trader') {
        this.trader = { x: 33.5, y: 25.5, left: DAY_SECONDS * 0.55 };
        this.alert('A shore trader anchors to the south — meals trade for wood.', 'good');
      } else if (ev === 'illness') {
        const alive = this.colonists.filter((c) => c.alive);
        const victim = rngPick(this.rng, alive);
        victim.sick = DAY_SECONDS * rngRange(this.rng, 0.6, 1.2);
        this.alert(`${victim.name} has taken ill and must rest.`, 'bad');
      } else if (ev === 'arrival') {
        const beds = this.buildings.filter((b) => b.kind === B.BED && b.built >= 1).length;
        if (this.arrivalIndex < ARRIVALS.length && beds > this.population && this.resources.meals >= 5) {
          const person = ARRIVALS[this.arrivalIndex++];
          this.addColonist(person, 33, 25);
          this.alert(`${person.name} washes ashore and joins Emberfall!`, 'good');
        } else {
          this.say('A distant sail passes. No one lands today.');
        }
      } else if (ev === 'cache') {
        this.dropResource('food', 14 + rngInt(this.rng, 6), 20 + rngInt(this.rng, 4), 8);
        this.alert('A supply cache washes up on the sand.', 'good');
      }
    }
    if (this.resources.meals <= 2 && this.population > 0) this.alert('Meals are running low!', 'bad');
  }

  stepWeather(dt) {
    if (this.weatherLeft > 0) {
      this.weatherLeft -= dt;
      if (this.weatherLeft <= 0) this.weather = 'clear';
    }
  }

  stepFarms(dt) {
    const seasonMul = { Spring: 1.15, Summer: 1.3, Autumn: 0.8, Winter: 0.25 }[this.season];
    const rainMul = this.weather === 'rain' ? 1.6 : 1;
    for (const b of this.buildings) {
      if (b.kind === B.FARM && b.built >= 1 && b.growth < 100) {
        b.growth = Math.min(100, b.growth + dt * (100 / (DAY_SECONDS * 0.8)) * seasonMul * rainMul);
      }
    }
  }

  stepTrader(dt) {
    if (!this.trader) return;
    this.trader.left -= dt;
    if (this.trader.left <= 0) { this.trader = null; this.say('The trader sails with the tide.'); return; }
    // Auto-trade while the trader waits: 2 meals -> 7 wood, keeping a reserve, at most
    // one trade per visit-quarter so the log stays readable.
    this.trader.cool = (this.trader.cool || 0) - dt;
    if (this.resources.meals >= 10 && this.trader.cool <= 0) {
      this.resources.meals -= 2;
      this.resources.wood += 7;
      this.say('Traded 2 meals for 7 wood.');
      this.trader.cool = DAY_SECONDS * 0.25;
    }
  }

  stepColonist(c, dt) {
    // Needs decay.
    c.food = Math.max(0, c.food - dt * (100 / (DAY_SECONDS * 0.8)));
    c.rest = Math.max(0, c.rest - dt * (100 / (DAY_SECONDS * 0.8)));
    const comfort = (c.bedId ? 4 : -3) + (this.resources.meals > 3 ? 3 : -4)
      + (this.buildings.some((b) => b.kind === B.TABLE && b.built >= 1) ? 2 : 0);
    c.morale = Math.max(0, Math.min(100, c.morale + dt * comfort * 0.06));
    if (c.food <= 0) c.health -= dt * 0.6;
    else if (c.health < 100 && c.sick <= 0) c.health = Math.min(100, c.health + dt * 0.8);
    if (c.sick > 0) { c.sick -= dt; c.health = Math.max(20, c.health - dt * 0.2); }
    if (c.health <= 0) {
      c.alive = false; c.job = 'idle';
      this.alert(`${c.name} has died.`, 'bad');
      return;
    }
    // Movement along path.
    if (c.path && c.pathI < c.path.length) {
      const wp = c.path[c.pathI];
      const dx = wp.x + 0.5 - c.x; const dy = wp.y + 0.5 - c.y;
      const dist = Math.hypot(dx, dy);
      const speed = (c.sick > 0 ? 1.1 : 2.3) * dt;
      if (dist < 0.08) c.pathI += 1;
      else {
        c.x += (dx / dist) * Math.min(speed, dist);
        c.y += (dy / dist) * Math.min(speed, dist);
        c.facing = dx < 0 ? -1 : 1;
        c.phase += dt * 10;
      }
      return; // still travelling; work resumes on arrival
    }
    // Critical needs interrupt colony work so no one starves mid-task.
    if (c.task && c.task.type !== 'eat' && c.task.type !== 'sleep' && c.task.type !== 'sick') {
      if ((c.food < 16 && this.resources.meals > 0) || c.rest < 7) c.task = null;
    }
    // Arrived or idle: work the current task, or pick a new one.
    if (!c.task) { c.task = this.chooseTask(c); c.workT = 0; this.startTask(c); return; }
    this.workTask(c, dt);
  }

  startTask(c) {
    const t = c.task;
    c.job = t.type === 'sick' ? 'sick' : t.type;
    if (t.type === 'build' || t.type === 'harvest' || t.type === 'tend' || t.type === 'cook' || t.type === 'research') {
      this.goTo(c, t.b.x, t.b.y);
    } else if (t.type === 'sleep') {
      if (t.bed) this.goTo(c, t.bed.x, t.bed.y + 1);
    } else if (t.type === 'eat') {
      const table = this.buildings.find((b) => b.kind === B.TABLE && b.built >= 1);
      const store = this.buildings.find((b) => b.kind === B.STORAGE && b.built >= 1);
      const dest = table || store;
      if (dest) this.goTo(c, dest.x, dest.y);
    } else if (t.type === 'haul') {
      // Each hauler takes the drop nearest to them so the colony spreads over the map.
      let drop = null; let bestD = 1e9;
      for (const d of this.drops) {
        const dist = Math.abs(d.x + 0.5 - c.x) + Math.abs(d.y + 0.5 - c.y);
        if (dist < bestD) { bestD = dist; drop = d; }
      }
      if (drop) { t.drop = drop; this.goTo(c, drop.x, drop.y); }
    } else if (t.type === 'gather') {
      const spot = this.findGatherSpot(t.res);
      if (spot) { t.spot = spot; this.goTo(c, spot.x, spot.y); }
      else c.task = null;
    } else if (t.type === 'wander') {
      this.goTo(c, 12 + rngInt(this.rng, 14), 8 + rngInt(this.rng, 12));
    }
  }

  findGatherSpot(res) {
    const want = res === 'wood' ? G.TREE : res === 'stone' ? G.ROCK : G.TREE;
    let best = null; let bestD = 1e9;
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) {
        if (this.ground[idx(x, y)] !== want) continue;
        const d = Math.abs(x - 18) + Math.abs(y - 14);
        if (d < bestD) { bestD = d; best = { x, y }; }
      }
    }
    return best;
  }

  workTask(c, dt) {
    // An unreachable target drops the task instead of looping forever.
    if (c.pathFail) { c.pathFail = false; c.task = null; c.job = 'idle'; return; }
    const t = c.task;
    const skillMul = 0.7 + ((c.skills[t.type] || 5) / 10) * 0.6;
    switch (t.type) {
      case 'sick': {
        if (c.sick <= 0) { c.task = null; c.job = 'idle'; }
        break;
      }
      case 'eat': {
        c.workT += dt;
        if (c.workT > 4) {
          if (this.resources.meals > 0) {
            this.resources.meals -= 1;
            c.food = Math.min(100, c.food + 72);
            c.morale = Math.min(100, c.morale + 6);
          }
          c.task = null; c.job = 'idle';
        }
        break;
      }
      case 'sleep': {
        c.rest = Math.min(100, c.rest + dt * (100 / (DAY_SECONDS * 0.28)));
        if (c.rest >= 96 || (!this.isNight && c.rest > 70)) { c.task = null; c.job = 'idle'; }
        break;
      }
      case 'build': {
        const b = t.b;
        if (!this.nearBuilding(c, b)) { this.goTo(c, b.x, b.y); break; }
        b.built += dt * skillMul / CATALOG_BY_KIND[b.kind].time;
        if (b.built >= 1) {
          b.built = 1;
          this.finishBuilding(b);
          this.say(`${c.name} finished the ${CATALOG_BY_KIND[b.kind].name.toLowerCase()}.`);
          c.task = null; c.job = 'idle';
        }
        break;
      }
      case 'tend': {
        const b = t.b;
        if (!this.nearBuilding(c, b)) { this.goTo(c, b.x, b.y); break; }
        b.growth = Math.min(100, b.growth + dt * 0.55 * skillMul);
        c.workT += dt;
        if (c.workT > 10 || b.growth >= 100) { c.task = null; c.job = 'idle'; }
        break;
      }
      case 'harvest': {
        const b = t.b;
        if (!this.nearBuilding(c, b)) { this.goTo(c, b.x, b.y); break; }
        c.workT += dt * skillMul;
        if (c.workT > 5) {
          b.growth = 0;
          this.dropResource('food', b.x, b.y, 6);
          this.stats.harvests += 1;
          c.task = null; c.job = 'idle';
        }
        break;
      }
      case 'cook': {
        const b = t.b;
        if (!this.nearBuilding(c, b)) { this.goTo(c, b.x, b.y); break; }
        c.workT += dt * skillMul;
        if (c.workT > 5) {
          if (this.resources.food >= 2) {
            this.resources.food -= 2;
            this.resources.meals += 1;
            this.stats.mealsCooked += 1;
          }
          c.task = null; c.job = 'idle';
        }
        break;
      }
      case 'research': {
        const b = t.b;
        if (!this.nearBuilding(c, b)) { this.goTo(c, b.x, b.y); break; }
        c.workT += dt * skillMul;
        if (c.workT > 9) {
          this.research += 1;
          this.stats.researchDone += 1;
          if (this.research % 10 === 0) this.say(`Research milestone: ${this.research} insights charted.`);
          c.task = null; c.job = 'idle';
        }
        break;
      }
      case 'haul': {
        if (!c.carry) {
          const drop = t.drop && this.drops.includes(t.drop) ? t.drop : this.drops[0];
          if (!drop) { c.task = null; c.job = 'idle'; break; }
          t.drop = drop;
          if (!this.atTile(c, drop.x, drop.y)) { this.goTo(c, drop.x, drop.y); break; }
          c.carry = drop.kind;
          c.carryN = Math.min(drop.amount, 8);
          drop.amount -= c.carryN;
          if (drop.amount <= 0) this.drops.splice(this.drops.indexOf(drop), 1);
          const store = this.buildings.find((b) => b.kind === B.STORAGE && b.built >= 1);
          if (store) this.goTo(c, store.x, store.y);
        } else {
          const store = this.buildings.find((b) => b.kind === B.STORAGE && b.built >= 1);
          if (store && !this.nearBuilding(c, store)) { this.goTo(c, store.x, store.y); break; }
          const cap = c.carry === 'food' ? 300 : 600;
          this.resources[c.carry] = Math.min(cap, this.resources[c.carry] + c.carryN);
          c.carry = null; c.carryN = 0;
          c.task = null; c.job = 'idle';
        }
        break;
      }
      case 'gather': {
        const spot = t.spot;
        if (!spot) { c.task = null; break; }
        if (!this.atTile(c, spot.x, spot.y) && !this.nearTile(c, spot)) { this.goTo(c, spot.x, spot.y); break; }
        c.workT += dt * skillMul;
        if (c.workT > 6) {
          const g = this.ground[idx(spot.x, spot.y)];
          if (g === G.TREE) { this.ground[idx(spot.x, spot.y)] = G.GRASS; this.dropResource('wood', spot.x, spot.y, 5); }
          else if (g === G.ROCK) { this.ground[idx(spot.x, spot.y)] = G.DIRT; this.dropResource('stone', spot.x, spot.y, 4); }
          c.task = null; c.job = 'idle';
        }
        break;
      }
      case 'wander': {
        c.workT += dt;
        if (c.workT > 3) { c.task = null; c.job = 'idle'; }
        break;
      }
      default: c.task = null;
    }
  }

  nearTile(c, spot) {
    return Math.abs(c.x - (spot.x + 0.5)) < 1.6 && Math.abs(c.y - (spot.y + 0.5)) < 1.6;
  }

  /** Headless advance used by screenshot staging: run whole game-seconds of sim. */
  runSeconds(seconds, dt = 1 / 30) {
    const steps = Math.round(seconds / dt);
    for (let i = 0; i < steps; i += 1) {
      if (this.step(dt) !== EV.NONE) break;
    }
  }
}
