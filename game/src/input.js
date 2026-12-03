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

  // Camera (render.js draws the map through the same transform): ui.cam centres the view
  // on a tile at a zoom of 1..2.4. Zoom 1 centred is the full-map view.
  function cam() {
    if (!ui.cam) ui.cam = { cx: MAP_W / 2, cy: MAP_H / 2, zoom: 1 };
    return ui.cam;
  }

  function clampCam() {
    const c = cam();
    c.zoom = Math.max(1, Math.min(2.4, c.zoom));
    const halfW = MAP_W / (2 * c.zoom); const halfH = MAP_H / (2 * c.zoom);
    c.cx = Math.max(halfW - 3, Math.min(MAP_W - halfW + 3, c.cx));
    c.cy = Math.max(halfH - 2, Math.min(MAP_H - halfH + 2, c.cy));
  }

  function tileAt(x, y) {
    const c = cam();
    // Invert the render transform: screen point -> map pixel -> tile.
    const wx = MAP_X + c.cx * TILE + (x - (MAP_X + MAP_W * TILE / 2)) / c.zoom;
    const wy = MAP_Y + c.cy * TILE + (y - (MAP_Y + MAP_H * TILE / 2)) / c.zoom;
    const tx = Math.floor((wx - MAP_X) / TILE);
    const ty = Math.floor((wy - MAP_Y) / TILE);
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return null;
    return { x: tx, y: ty };
  }

  canvas.addEventListener('mousemove', (ev) => {
    const p = toGame(ev);
    ui.hoverTile = tileAt(p.x, p.y);
  });

  canvas.addEventListener('wheel', (ev) => {
    const p = toGame(ev);
    if (p.x < MAP_X || p.y < MAP_Y || p.x > MAP_X + MAP_W * TILE || p.y > MAP_Y + MAP_H * TILE) return;
    ev.preventDefault();
    const c = cam();
    const before = tileAt(p.x, p.y);
    c.zoom *= ev.deltaY < 0 ? 1.14 : 1 / 1.14;
    clampCam();
    if (before) {
      // Keep the tile under the cursor under the cursor.
      const wx = MAP_X + c.cx * TILE + (p.x - (MAP_X + MAP_W * TILE / 2)) / c.zoom;
      const wy = MAP_Y + c.cy * TILE + (p.y - (MAP_Y + MAP_H * TILE / 2)) / c.zoom;
      c.cx += ((before.x + 0.5) * TILE + MAP_X - wx) / TILE;
      c.cy += ((before.y + 0.5) * TILE + MAP_Y - wy) / TILE;
      clampCam();
    }
    ui.hoverTile = tileAt(p.x, p.y);
  }, { passive: false });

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
    else if (ev.key === '0') { ui.cam = { cx: MAP_W / 2, cy: MAP_H / 2, zoom: 1 }; }
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(ev.key)) {
      const c = cam();
      const stepTiles = 2 / c.zoom;
      if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') c.cx -= stepTiles;
      if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') c.cx += stepTiles;
      if (ev.key === 'ArrowUp' || ev.key === 'w' || ev.key === 'W') c.cy -= stepTiles;
      if (ev.key === 'ArrowDown' || ev.key === 's' || ev.key === 'S') c.cy += stepTiles;
      clampCam();
      ev.preventDefault();
    }
    else if (ev.key === 'Escape') { ui.selectedKind = null; ui.selectedColonist = 0; }
    else if (ev.key === 'Enter') hooks.onConfirm();
    else if (ev.key === 'r' || ev.key === 'R') hooks.onRestart();
  });
}
