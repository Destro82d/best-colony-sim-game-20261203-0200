// Keyboard and mouse: build-menu clicks, map placement, colonist selection, speed keys.
// Hit regions mirror render.js exactly (same constants), so what you see is what you click.

import { CATALOG, LEFT_PANEL, MAP_H, MAP_W, MAP_X, MAP_Y, TILE, TOP_BAR } from './config.js';

export function makeInput(canvas, world, ui, hooks) {
  function toGame(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (canvas.width / rect.width),
      y: (ev.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function tileAt(x, y) {
    const tx = Math.floor((x - MAP_X) / TILE);
    const ty = Math.floor((y - MAP_Y) / TILE);
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return null;
    return { x: tx, y: ty };
  }

  canvas.addEventListener('mousemove', (ev) => {
    const p = toGame(ev);
    ui.hoverTile = tileAt(p.x, p.y);
  });

  canvas.addEventListener('click', (ev) => {
    const p = toGame(ev);
    hooks.onAnyClick();
    // Speed buttons.
    const speeds = [0, 1, 2, 3];
    for (let i = 0; i < 4; i += 1) {
      const bx = 1096 + i * 44;
      if (p.x >= bx && p.x <= bx + 38 && p.y >= 12 && p.y <= 44) {
        if (speeds[i] === 0) ui.paused = true;
        else { ui.paused = false; ui.speed = speeds[i]; }
        return;
      }
    }
    // Build menu items.
    if (ui.menuOpen && p.x >= 12 && p.x <= LEFT_PANEL - 6) {
      for (let i = 0; i < CATALOG.length; i += 1) {
        const iy = TOP_BAR + 36 + i * 41;
        if (p.y >= iy && p.y <= iy + 37) {
          ui.selectedKind = ui.selectedKind === CATALOG[i].kind ? null : CATALOG[i].kind;
          return;
        }
      }
    }
    // Map: place a blueprint, or select the nearest colonist.
    const tile = tileAt(p.x, p.y);
    if (tile) {
      if (ui.selectedKind) {
        const placed = world.placeBlueprint(ui.selectedKind, tile.x, tile.y);
        if (placed) hooks.onPlaced();
        return;
      }
      let best = null; let bestD = 1.6;
      for (const c of world.colonists) {
        if (!c.alive) continue;
        const d = Math.hypot(c.x - (tile.x + 0.5), c.y - (tile.y + 0.5));
        if (d < bestD) { bestD = d; best = c; }
      }
      ui.selectedColonist = best ? best.id : 0;
    }
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.key === ' ') { ui.paused = !ui.paused; ev.preventDefault(); }
    else if (ev.key === '1') { ui.paused = false; ui.speed = 1; }
    else if (ev.key === '2') { ui.paused = false; ui.speed = 2; }
    else if (ev.key === '3') { ui.paused = false; ui.speed = 3; }
    else if (ev.key === 'b' || ev.key === 'B') ui.menuOpen = !ui.menuOpen;
    else if (ev.key === 'Escape') { ui.selectedKind = null; ui.selectedColonist = 0; }
    else if (ev.key === 'Enter') hooks.onConfirm();
    else if (ev.key === 'r' || ev.key === 'R') hooks.onRestart();
  });
}
