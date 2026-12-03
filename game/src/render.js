// Rendering: top-down settlement with layered depth cues (shadows, roofs, day/night tint,
// weather), colonists with names and job badges, and a dense but legible HUD: resource bar,
// build menu over the map, colonist panel with needs bars, event log and goal tracker.

import {
  B, BOTTOM_BAR, CATALOG, G, GOAL_DAY, GOAL_POP, JOB_ICON, JOB_LABEL, LEFT_PANEL,
  MAP_H, MAP_W, MAP_X, MAP_Y, RESOURCE_ICONS, RIGHT_PANEL, TILE, TOP_BAR, VIEW,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const COL = {
  ink: '#f4ead8', dim: '#cbbfa5', panel: 'rgba(24,20,16,0.92)', panelEdge: '#6b5636',
  accent: '#ffb347', good: '#7fb069', bad: '#ef476f', bar: '#3a2f22',
};

function px(x, y) { return [MAP_X + x * TILE, MAP_Y + y * TILE]; }

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = COL.panel;
  rr(ctx, x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = COL.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
  if (title) {
    ctx.fillStyle = COL.accent;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(title, x + 10, y + 13);
  }
}

function bar(ctx, x, y, w, frac, color) {
  ctx.fillStyle = COL.bar;
  rr(ctx, x, y, w, 5, 2); ctx.fill();
  ctx.fillStyle = color;
  rr(ctx, x, y, Math.max(2, w * Math.max(0, Math.min(1, frac))), 5, 2); ctx.fill();
}

const GRASS = ['#5d8a4a', '#649251', '#578344', '#6b9a57'];
const GRASS_WINTER = ['#b7c9bb', '#aebfb2', '#c2d2c2', '#a4b6a8'];
const SEASON_TINT = { Spring: null, Summer: 'rgba(255,214,120,0.05)', Autumn: 'rgba(230,140,60,0.10)', Winter: 'rgba(200,220,255,0.16)' };

function drawGround(ctx, world) {
  const winter = world.season === 'Winter';
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      const [sx, sy] = px(x, y);
      const g = world.ground[y * MAP_W + x];
      const sh = world.shade[y * MAP_W + x];
      if (g === G.WATER) {
        ctx.fillStyle = winter ? '#6f9db8' : '#2e6f8e';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = winter ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.18)';
        ctx.fillRect(sx + 3 + sh * 12, sy + 6 + sh * 8, 7, 2);
        if (winter) ctx.fillRect(sx + 4 + sh * 8, sy + 15, 10, 1.5);
      } else if (g === G.SAND) {
        ctx.fillStyle = winter ? '#e8e0cc' : sh < 0.5 ? '#d9c08a' : '#e2ca96';
        ctx.fillRect(sx, sy, TILE, TILE);
      } else if (g === G.PATH) {
        // Packed-earth path: pale tan with worn speckles, snow-dusted in winter.
        ctx.fillStyle = winter ? '#ddd2ba' : sh < 0.5 ? '#c9a86f' : '#d2b27c';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = winter ? 'rgba(255,255,255,0.55)' : 'rgba(90,64,32,0.20)';
        ctx.fillRect(sx + 4 + sh * 14, sy + 6 + sh * 10, 3, 2);
        ctx.fillRect(sx + 14 - sh * 8, sy + 16 - sh * 6, 3, 2);
      } else if (g === G.DIRT) {
        ctx.fillStyle = winter ? '#a89880' : sh < 0.5 ? '#8a6b46' : '#94754e';
        ctx.fillRect(sx, sy, TILE, TILE);
      } else if (g === G.FLOOR) {
        ctx.fillStyle = '#b08d5f';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(sx, sy + TILE - 3, TILE, 2);
        ctx.fillRect(sx, sy, 1, TILE);
      } else if (g === G.FARM) {
        ctx.fillStyle = winter ? '#8f7f66' : '#6e4f2e';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(sx, sy + 5, TILE, 2); ctx.fillRect(sx, sy + 13, TILE, 2); ctx.fillRect(sx, sy + 21, TILE, 2);
        if (winter) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(sx, sy + 2, TILE, 2); ctx.fillRect(sx, sy + 17, TILE, 2); }
      } else {
        ctx.fillStyle = (winter ? GRASS_WINTER : GRASS)[Math.floor(sh * 4) % 4];
        ctx.fillRect(sx, sy, TILE, TILE);
        if (sh > 0.86) { ctx.fillStyle = 'rgba(255,255,255,0.20)'; ctx.fillRect(sx + 6, sy + 8, 2, 2); ctx.fillRect(sx + 15, sy + 14, 2, 2); }
      }
      if (g === G.TREE) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.ellipse(sx + 13, sy + 19, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#5d4023';
        ctx.fillRect(sx + 10, sy + 13, 4, 8);
        ctx.fillStyle = winter ? '#2c5a38' : '#2f6b33';
        ctx.beginPath(); ctx.arc(sx + 12, sy + 10, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = winter ? '#3a6e46' : '#3d8543';
        ctx.beginPath(); ctx.arc(sx + 9, sy + 7, 5.5, 0, Math.PI * 2); ctx.fill();
        if (winter) {
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath(); ctx.arc(sx + 10, sy + 5, 3.4, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(sx + 15, sy + 8, 2.4, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (g === G.ROCK) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.ellipse(sx + 13, sy + 19, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#8d9299';
        ctx.beginPath();
        ctx.moveTo(sx + 4, sy + 19); ctx.lineTo(sx + 8, sy + 8); ctx.lineTo(sx + 15, sy + 5); ctx.lineTo(sx + 20, sy + 12); ctx.lineTo(sx + 20, sy + 19);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#a9aeb5';
        ctx.beginPath(); ctx.moveTo(sx + 8, sy + 8); ctx.lineTo(sx + 15, sy + 5); ctx.lineTo(sx + 16, sy + 11); ctx.lineTo(sx + 10, sy + 12); ctx.closePath(); ctx.fill();
        if (winter) {
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.beginPath(); ctx.moveTo(sx + 8, sy + 8); ctx.lineTo(sx + 15, sy + 5); ctx.lineTo(sx + 16, sy + 8); ctx.lineTo(sx + 10, sy + 10); ctx.closePath(); ctx.fill();
        }
      }
    }
  }
  // Farm crop rows by growth.
  for (const b of world.buildings) {
    if (b.kind !== B.FARM || b.built < 1) continue;
    const [sx, sy] = px(b.x, b.y);
    const stage = b.growth >= 100 ? 3 : b.growth > 55 ? 2 : b.growth > 18 ? 1 : 0;
    for (let r = 0; r < 4; r += 1) {
      for (let cIdx = 0; cIdx < 6; cIdx += 1) {
        const cx = sx + 6 + cIdx * 8; const cy = sy + 7 + r * 11;
        if (stage === 0) { ctx.fillStyle = '#7a5c38'; ctx.fillRect(cx, cy, 2, 2); }
        else if (stage === 1) { ctx.strokeStyle = '#5da653'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(cx, cy + 3); ctx.lineTo(cx, cy - 2); ctx.stroke(); }
        else if (stage === 2) { ctx.fillStyle = '#4e9b47'; ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill(); }
        else { ctx.fillStyle = '#e8b93c'; ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(cx - 1, cy - 1, 1.2, 0, Math.PI * 2); ctx.fill(); }
      }
    }
    if (b.growth >= 100) {
      ctx.fillStyle = COL.accent; ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('READY', sx + b.w * TILE / 2, sy - 3);
    }
    // A low post-and-rail fence around the plot, gate gap on the south side.
    const fw = b.w * TILE; const fh = b.h * TILE;
    ctx.strokeStyle = '#8a6b46'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx + 1, sy + 2); ctx.lineTo(sx + fw - 1, sy + 2);
    ctx.moveTo(sx + 1, sy + 2); ctx.lineTo(sx + 1, sy + fh - 2);
    ctx.moveTo(sx + fw - 1, sy + 2); ctx.lineTo(sx + fw - 1, sy + fh - 2);
    ctx.moveTo(sx + 1, sy + fh - 2); ctx.lineTo(sx + fw / 2 - 6, sy + fh - 2);
    ctx.moveTo(sx + fw / 2 + 6, sy + fh - 2); ctx.lineTo(sx + fw - 1, sy + fh - 2);
    ctx.stroke();
    ctx.fillStyle = '#6e5233';
    for (const [fx, fy] of [[1, 1], [fw - 4, 1], [1, fh - 4], [fw - 4, fh - 4], [fw / 2 - 2, 1]]) {
      ctx.fillRect(sx + fx, sy + fy, 3, 3);
    }
    if (winter) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(sx + 1, sy + 1); ctx.lineTo(sx + fw - 1, sy + 1); ctx.stroke();
    }
  }
}

function drawBuilding(ctx, world, b, t) {
  const [sx, sy] = px(b.x, b.y);
  const w = b.w * TILE; const h = b.h * TILE;
  if (b.built < 1) {
    // Blueprint: dashed outline, scaffold, progress bar.
    ctx.strokeStyle = 'rgba(255,230,160,0.9)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
    ctx.strokeRect(sx + 1, sy + 1, w - 2, h - 2);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,230,160,0.12)';
    ctx.fillRect(sx + 1, sy + 1, w - 2, (h - 2) * b.built);
    bar(ctx, sx + 2, sy + h - 7, w - 4, b.built, COL.accent);
    ctx.fillStyle = '#ffe6a0'; ctx.font = '9px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('building…', sx + w / 2, sy + h / 2);
    return;
  }
  // Drop shadow for depth.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  rr(ctx, sx + 3, sy + 4, w, h, 3); ctx.fill();
  const winter = world.season === 'Winter';
  switch (b.kind) {
    case B.WALL: {
      ctx.fillStyle = '#9a7b52'; rr(ctx, sx + 1, sy + 1, w - 2, h - 2, 2); ctx.fill();
      ctx.fillStyle = '#b08d5f'; rr(ctx, sx + 1, sy + 1, w - 2, 8, 2); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(sx + 1, sy + 14, w - 2, 2);
      break;
    }
    case B.DOOR: {
      ctx.fillStyle = '#7a5c38'; rr(ctx, sx + 3, sy + 1, w - 6, h - 2, 2); ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(sx + w - 7, sy + h / 2, 2, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case B.BED: {
      ctx.fillStyle = '#6b4a2b'; rr(ctx, sx + 2, sy + 2, w - 4, h - 4, 3); ctx.fill();
      ctx.fillStyle = '#c94f4f'; rr(ctx, sx + 3, sy + 12, w - 6, h - 15, 3); ctx.fill();
      ctx.fillStyle = '#f4ead8'; rr(ctx, sx + 4, sy + 3, w - 8, 8, 2); ctx.fill();
      break;
    }
    case B.KITCHEN: {
      ctx.fillStyle = '#5d5348'; rr(ctx, sx + 2, sy + 2, w - 4, h - 4, 3); ctx.fill();
      // Roof band + ridge so the kitchen reads as a roofed building from above.
      ctx.fillStyle = '#4a4238'; rr(ctx, sx + 2, sy + 2, w - 4, 9, 3); ctx.fill();
      ctx.fillStyle = '#7d7264'; ctx.fillRect(sx + 4, sy + 5, w - 8, 2);
      ctx.fillStyle = '#3c362f'; ctx.beginPath(); ctx.arc(sx + 14, sy + 14, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3c362f'; ctx.beginPath(); ctx.arc(sx + w - 14, sy + 14, 7, 0, Math.PI * 2); ctx.fill();
      const flick = 0.6 + 0.4 * Math.sin(t * 9 + b.id);
      ctx.fillStyle = `rgba(255,140,40,${0.75 * flick})`;
      ctx.beginPath(); ctx.arc(sx + 14, sy + 14, 3.4 * flick + 1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a6b46'; rr(ctx, sx + 4, sy + h - 14, w - 8, 10, 2); ctx.fill();
      ctx.fillStyle = '#d9c08a'; ctx.font = '9px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('KITCHEN', sx + w / 2, sy + h - 9);
      break;
    }
    case B.WORKSHOP: {
      ctx.fillStyle = '#6e5a44'; rr(ctx, sx + 2, sy + 2, w - 4, h - 4, 3); ctx.fill();
      // Roof band + ridge, matching the kitchen's roofed read.
      ctx.fillStyle = '#59452f'; rr(ctx, sx + 2, sy + 2, w - 4, 9, 3); ctx.fill();
      ctx.fillStyle = '#93765a'; ctx.fillRect(sx + 4, sy + 5, w - 8, 2);
      ctx.fillStyle = '#4a3b2a'; rr(ctx, sx + 5, sy + 6, w - 10, 12, 2); ctx.fill();
      ctx.fillStyle = '#cfd8dc'; ctx.font = '11px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('⚒ ⚗', sx + w / 2, sy + 13);
      ctx.fillStyle = '#8a6b46'; rr(ctx, sx + 5, sy + h - 16, w - 10, 11, 2); ctx.fill();
      ctx.fillStyle = '#d9c08a'; ctx.font = '9px system-ui';
      ctx.fillText('WORKSHOP', sx + w / 2, sy + h - 10);
      break;
    }
    case B.STORAGE: {
      ctx.fillStyle = '#7a5c38'; rr(ctx, sx + 2, sy + 3, w - 4, h - 6, 3); ctx.fill();
      ctx.strokeStyle = '#5d4023'; ctx.lineWidth = 2;
      ctx.strokeRect(sx + 4, sy + 5, 16, 14); ctx.strokeRect(sx + 24, sy + 5, 16, 14);
      ctx.beginPath(); ctx.moveTo(sx + 4, sy + 5); ctx.lineTo(sx + 20, sy + 19); ctx.moveTo(sx + 20, sy + 5); ctx.lineTo(sx + 4, sy + 19); ctx.stroke();
      break;
    }
    case B.SOLAR: {
      ctx.fillStyle = '#274b73'; rr(ctx, sx + 3, sy + 5, w - 6, h - 12, 2); ctx.fill();
      ctx.strokeStyle = '#7fb2e5'; ctx.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) { ctx.beginPath(); ctx.moveTo(sx + 3 + i * (w - 6) / 4, sy + 5); ctx.lineTo(sx + 3 + i * (w - 6) / 4, sy + h - 7); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(sx + 3, sy + h / 2); ctx.lineTo(sx + w - 3, sy + h / 2); ctx.stroke();
      ctx.fillStyle = '#ffd166'; ctx.font = '10px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(world.isNight ? '☾' : '☀', sx + w / 2, sy + h - 2);
      break;
    }
    case B.LAMP: {
      ctx.fillStyle = '#4a3b2a'; ctx.fillRect(sx + 10, sy + 8, 4, 12);
      const glow = world.isNight ? 0.85 : 0.25;
      const grad = ctx.createRadialGradient(sx + 12, sy + 8, 1, sx + 12, sy + 8, 26);
      grad.addColorStop(0, `rgba(255,205,90,${glow})`);
      grad.addColorStop(1, 'rgba(255,205,90,0)');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(sx + 12, sy + 8, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(sx + 12, sy + 8, 3.4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case B.TABLE: {
      ctx.fillStyle = '#8a6b46'; rr(ctx, sx + 3, sy + 6, w - 6, h - 12, 3); ctx.fill();
      ctx.fillStyle = '#f4ead8';
      ctx.beginPath(); ctx.arc(sx + 12, sy + 12, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sx + w - 12, sy + 12, 3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    default: break;
  }
  // Snow settles on outdoor structures in winter.
  if (winter && [B.KITCHEN, B.WORKSHOP, B.STORAGE, B.SOLAR, B.WALL].includes(b.kind)) {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    rr(ctx, sx + 2, sy + 1, w - 4, b.kind === B.WALL ? 4 : 6, 2); ctx.fill();
  }
  if (winter && b.kind === B.LAMP) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(sx + 12, sy + 4, 3, 0, Math.PI * 2); ctx.fill();
  }
}

/**
 * Roofed houses: any room fully enclosed by walls and doors gets a cutaway roof — a
 * shingled eaves band over its walls, gable ends, a chimney with smoke, and warm windows
 * after dusk — while the interior stays visible so the colony's life shows through.
 * Interiors are found by flooding in from the map edge; tiles the flood cannot reach
 * (walls and doors block it) are indoors.
 */
function houseRects(world) {
  const blocked = new Uint8Array(MAP_W * MAP_H);
  for (const b of world.buildings) {
    if (b.built < 1 || (b.kind !== B.WALL && b.kind !== B.DOOR)) continue;
    blocked[b.y * MAP_W + b.x] = 1;
  }
  const outside = new Uint8Array(MAP_W * MAP_H);
  const stack = [];
  for (let x = 0; x < MAP_W; x += 1) { stack.push([x, 0], [x, MAP_H - 1]); }
  for (let y = 0; y < MAP_H; y += 1) { stack.push([0, y], [MAP_W - 1, y]); }
  while (stack.length) {
    const [x, y] = stack.pop();
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) continue;
    const i = y * MAP_W + x;
    if (outside[i] || blocked[i]) continue;
    outside[i] = 1;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  const seen = new Uint8Array(MAP_W * MAP_H);
  const rects = [];
  for (let y = 0; y < MAP_H; y += 1) {
    for (let x = 0; x < MAP_W; x += 1) {
      const i = y * MAP_W + x;
      if (outside[i] || blocked[i] || seen[i]) continue;
      // One enclosed interior: flood it and take its bounding box.
      let minX = x; let maxX = x; let minY = y; let maxY = y; let count = 0;
      const region = [[x, y]];
      seen[i] = 1;
      while (region.length) {
        const [rx, ry] = region.pop();
        count += 1;
        minX = Math.min(minX, rx); maxX = Math.max(maxX, rx);
        minY = Math.min(minY, ry); maxY = Math.max(maxY, ry);
        for (const [nx, ny] of [[rx + 1, ry], [rx - 1, ry], [rx, ry + 1], [rx, ry - 1]]) {
          if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
          const ni = ny * MAP_W + nx;
          if (outside[ni] || blocked[ni] || seen[ni]) continue;
          seen[ni] = 1;
          region.push([nx, ny]);
        }
      }
      if (count >= 6) {
        rects.push({ x: minX - 1, y: minY - 1, w: maxX - minX + 3, h: maxY - minY + 3 });
      }
    }
  }
  return rects;
}

function drawHouses(ctx, world, t) {
  const winter = world.season === 'Winter';
  const lit = world.hour >= 17.5 || world.hour < 6.5;
  for (const r of houseRects(world)) {
    const [sx, sy] = px(r.x, r.y);
    const w = r.w * TILE; const h = r.h * TILE;
    const band = 11;
    // Warm interior glow after dusk, under the roof band.
    if (lit) {
      ctx.fillStyle = 'rgba(255,190,90,0.10)';
      ctx.fillRect(sx + band, sy + band, w - band * 2, h - band * 2);
    }
    // Shingled eaves band over the walls.
    ctx.fillStyle = '#9c4a2f';
    ctx.fillRect(sx, sy, w, band);
    ctx.fillRect(sx, sy + h - band, w, band);
    ctx.fillRect(sx, sy + band, band, h - band * 2);
    ctx.fillRect(sx + w - band, sy + band, band, h - band * 2);
    // Shingle ticks + ridge highlight on the inner edge.
    ctx.strokeStyle = 'rgba(60,26,14,0.55)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let tx = sx + 6; tx < sx + w - 4; tx += 9) {
      ctx.moveTo(tx, sy + 2); ctx.lineTo(tx, sy + band - 2);
      ctx.moveTo(tx, sy + h - band + 2); ctx.lineTo(tx, sy + h - 2);
    }
    for (let ty = sy + band + 4; ty < sy + h - band - 2; ty += 9) {
      ctx.moveTo(sx + 2, ty); ctx.lineTo(sx + band - 2, ty);
      ctx.moveTo(sx + w - band + 2, ty); ctx.lineTo(sx + w - 2, ty);
    }
    ctx.stroke();
    ctx.strokeStyle = '#c47b52'; ctx.lineWidth = 2;
    ctx.strokeRect(sx + band - 1, sy + band - 1, w - band * 2 + 2, h - band * 2 + 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.30)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(sx, sy, w, h);
    // Gable triangles on the west and east ends.
    ctx.fillStyle = '#b45a38';
    for (const gx of [sx + band / 2, sx + w - band / 2]) {
      ctx.beginPath();
      ctx.moveTo(gx - 7, sy + h / 2 + 8); ctx.lineTo(gx + 7, sy + h / 2 + 8); ctx.lineTo(gx, sy + h / 2 - 7);
      ctx.closePath(); ctx.fill();
    }
    // Chimney with a smoke wisp at the north-west corner.
    const chx = sx + band + 6; const chy = sy + 4;
    ctx.fillStyle = '#7d7468'; ctx.fillRect(chx, chy, 9, 9);
    ctx.fillStyle = '#5d564c'; ctx.fillRect(chx + 1.5, chy + 1.5, 6, 6);
    if (winter) { ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fillRect(chx - 0.5, chy - 1.5, 10, 3); }
    for (let i = 0; i < 3; i += 1) {
      const ph = (((t * 0.35 + i / 3) % 1) + 1) % 1; // t can be a hair negative on frame one
      ctx.fillStyle = `rgba(230,228,224,${(0.5 * (1 - ph)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(chx + 4.5 + Math.sin((t + i * 2) * 1.7) * 2.5 * ph, chy - 3 - ph * 16, 2.5 + ph * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Snow on the roof band in winter.
    if (winter) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(sx, sy, w, 5);
      ctx.fillRect(sx, sy + h - 5, w, 5);
      ctx.fillRect(sx, sy + band, 5, h - band * 2);
      ctx.fillRect(sx + w - 5, sy + band, 5, h - band * 2);
    }
    // Warm windows on the south wall after dusk (never on the door tile).
    if (lit) {
      for (let tx = r.x + 1; tx < r.x + r.w - 1; tx += 2) {
        const door = world.buildingAt(tx, r.y + r.h - 1);
        if (door && door.kind === B.DOOR) continue;
        const [wx, wy] = px(tx, r.y + r.h - 1);
        const grad = ctx.createRadialGradient(wx + 12, wy + 12, 1, wx + 12, wy + 12, 20);
        grad.addColorStop(0, 'rgba(255,205,90,0.45)');
        grad.addColorStop(1, 'rgba(255,205,90,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(wx + 12, wy + 12, 20, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd98a';
        ctx.fillRect(wx + 7.5, wy + 7.5, 9, 9);
        ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 1;
        ctx.strokeRect(wx + 7.5, wy + 7.5, 9, 9);
        ctx.beginPath(); ctx.moveTo(wx + 12, wy + 7.5); ctx.lineTo(wx + 12, wy + 16.5); ctx.stroke();
      }
    }
  }
}

function drawColonist(ctx, c, t, selected) {
  const [sx, sy] = px(c.x - 0.5, c.y - 0.5);
  // Small per-colonist offset so a crowd on one tile still reads as separate people.
  const jx = ((c.id * 7) % 5 - 2) * 2.2;
  const jy = ((c.id * 3) % 3 - 1) * 2;
  const cx = sx + 12 + jx; const cy = sy + 12 + jy;
  const walking = c.path && c.pathI < c.path.length;
  const bob = walking ? Math.abs(Math.sin(c.phase)) * 2 : Math.sin(t * 2 + c.id) * 0.5;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 9, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
  if (selected) {
    ctx.strokeStyle = COL.accent; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy + 1, 12, 0, Math.PI * 2); ctx.stroke();
  }
  // Body and head.
  ctx.fillStyle = c.color;
  rr(ctx, cx - 5.5, cy - 2 - bob, 11, 11, 3); ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(cx, cy - 6.5 - bob, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(60,40,20,0.85)';
  ctx.beginPath(); ctx.arc(cx, cy - 8.5 - bob, 4.6, Math.PI, Math.PI * 2); ctx.fill();
  // Carried item.
  if (c.carry) {
    ctx.fillStyle = c.carry === 'food' ? '#e4572e' : c.carry === 'wood' ? '#8a6b46' : '#a9aeb5';
    ctx.beginPath(); ctx.arc(cx + 7 * c.facing, cy - 1 - bob, 3, 0, Math.PI * 2); ctx.fill();
  }
  // Job badge + name.
  ctx.font = '9px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const label = `${JOB_ICON[c.job] || '·'} ${c.name}`;
  const tw = ctx.measureText(label).width + 8;
  ctx.fillStyle = 'rgba(20,16,12,0.78)';
  rr(ctx, cx - tw / 2, cy - 24 - bob, tw, 11, 3); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(label, cx, cy - 18 - bob);
  // Sleep / sick markers.
  if (c.job === 'sleep') { ctx.fillStyle = '#a8c8ff'; ctx.font = '10px system-ui'; ctx.fillText('z z', cx + 9, cy - 14); }
  if (c.sick > 0) { ctx.fillStyle = COL.bad; ctx.font = 'bold 10px system-ui'; ctx.fillText('✚', cx + 9, cy - 14); }
  // Tiny needs pips when selected or critical.
  if (selected || c.food < 25 || c.rest < 20) {
    bar(ctx, cx - 9, cy + 13, 18, c.food / 100, c.food < 25 ? COL.bad : COL.good);
    bar(ctx, cx - 9, cy + 19, 18, c.rest / 100, c.rest < 20 ? COL.bad : '#7fb2e5');
  }
}

function drawDrops(ctx, world) {
  for (const d of world.drops) {
    const [sx, sy] = px(d.x, d.y);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(sx + 12, sy + 17, 7, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = d.kind === 'food' ? '#e4572e' : d.kind === 'wood' ? '#8a6b46' : '#a9aeb5';
    ctx.beginPath(); ctx.arc(sx + 9, sy + 13, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 15, sy + 14, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 8px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(d.amount > 99 ? '99+' : String(d.amount), sx + 12, sy + 7);
  }
}

function drawTrader(ctx, world, t) {
  if (!world.trader) return;
  const [sx, sy] = px(world.trader.x - 0.5, world.trader.y - 0.5);
  const bob = Math.sin(t * 1.6) * 1.5;
  ctx.fillStyle = '#6e4f2e';
  ctx.beginPath(); ctx.moveTo(sx - 16, sy + 14 + bob); ctx.lineTo(sx + 16, sy + 14 + bob); ctx.lineTo(sx + 10, sy + 22 + bob); ctx.lineTo(sx - 10, sy + 22 + bob); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#f4ead8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(sx, sy + 14 + bob); ctx.lineTo(sx, sy - 8 + bob); ctx.stroke();
  ctx.fillStyle = '#f4ead8';
  ctx.beginPath(); ctx.moveTo(sx, sy - 8 + bob); ctx.lineTo(sx + 12, sy + 8 + bob); ctx.lineTo(sx, sy + 8 + bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('TRADER', sx, sy - 14 + bob);
}

function drawWeather(ctx, world, t) {
  if (world.weather === 'clear') return;
  ctx.save();
  ctx.beginPath(); ctx.rect(MAP_X, MAP_Y, MAP_W * TILE, MAP_H * TILE); ctx.clip();
  if (world.weather === 'rain') {
    ctx.strokeStyle = 'rgba(170,200,255,0.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 130; i += 1) {
      const x = MAP_X + ((i * 67 + t * 260) % (MAP_W * TILE));
      const y = MAP_Y + ((i * 41 + t * 520) % (MAP_H * TILE));
      ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 9);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(70,90,130,0.10)';
    ctx.fillRect(MAP_X, MAP_Y, MAP_W * TILE, MAP_H * TILE);
  } else if (world.weather === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 110; i += 1) {
      const x = MAP_X + ((i * 53 + Math.sin(t + i) * 8 + MAP_W * TILE) % (MAP_W * TILE));
      const y = MAP_Y + ((i * 37 + t * 60) % (MAP_H * TILE));
      ctx.beginPath(); ctx.arc(x, y, 1.7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(220,232,255,0.12)';
    ctx.fillRect(MAP_X, MAP_Y, MAP_W * TILE, MAP_H * TILE);
  }
  ctx.restore();
}

function drawNightTint(ctx, world) {
  const h = world.hour;
  // Golden hour: a warm wash at dawn and dusk so the town glows before the lamps take over.
  let warm = 0;
  if (h >= 16.5 && h < 19.5) warm = 0.16 * (1 - Math.abs(h - 18.2) / 1.7);
  else if (h >= 5.5 && h < 7.5) warm = 0.09 * (1 - Math.abs(h - 6.5));
  if (warm > 0.01) {
    ctx.fillStyle = `rgba(255,166,66,${warm.toFixed(3)})`;
    ctx.fillRect(MAP_X, MAP_Y, MAP_W * TILE, MAP_H * TILE);
  }
  let a = 0;
  if (h < 5 || h >= 20) a = 0.42;
  else if (h < 7) a = 0.42 * (7 - h) / 2;
  else if (h >= 18) a = 0.42 * (h - 18) / 2;
  if (a <= 0 && warm <= 0.01) return;
  if (a > 0) {
    ctx.fillStyle = `rgba(16,22,54,${a})`;
    ctx.fillRect(MAP_X, MAP_Y, MAP_W * TILE, MAP_H * TILE);
  }
  // Lamp glows punch back through the dusk and dark.
  const glowA = Math.max(a > 0 ? 0.30 : 0, warm * 1.4);
  if (glowA <= 0.02) return;
  for (const b of world.buildings) {
    if (b.kind !== B.LAMP || b.built < 1) continue;
    const [sx, sy] = px(b.x, b.y);
    const grad = ctx.createRadialGradient(sx + 12, sy + 8, 2, sx + 12, sy + 8, 52);
    grad.addColorStop(0, `rgba(255,205,90,${glowA.toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255,205,90,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(sx + 12, sy + 8, 52, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTopBar(ctx, world, ui) {
  ctx.fillStyle = COL.panel;
  ctx.fillRect(0, 0, VIEW.width, TOP_BAR);
  ctx.strokeStyle = COL.panelEdge; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, TOP_BAR); ctx.lineTo(VIEW.width, TOP_BAR); ctx.stroke();
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillStyle = COL.accent; ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('EMBERFALL LANDING', 12, 18);
  ctx.fillStyle = COL.dim; ctx.font = '11px system-ui';
  ctx.fillText('a colony sim', 12, 38);
  const hh = Math.floor(world.hour); const mm = Math.floor((world.hour - hh) * 60);
  ctx.fillStyle = COL.ink; ctx.font = 'bold 15px system-ui';
  ctx.fillText(`Day ${world.day} · ${world.season}`, 196, 18);
  ctx.fillStyle = COL.dim; ctx.font = '11px system-ui';
  ctx.fillText(`${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}${world.isNight ? ' 🌙' : ' ☀'} ${world.weather}`, 196, 38);
  // Resources.
  let rx = 340;
  for (const [res, icon] of Object.entries(RESOURCE_ICONS)) {
    const val = res === 'power' ? world.resources.power : Math.floor(world.resources[res]);
    ctx.fillStyle = res === 'power' && val < 0 ? COL.bad : COL.ink;
    ctx.font = 'bold 14px system-ui';
    ctx.fillText(`${icon} ${val}`, rx, 18);
    ctx.fillStyle = COL.dim; ctx.font = '10px system-ui';
    ctx.fillText(res === 'power' ? 'power net' : res, rx, 38);
    rx += res === 'power' ? 86 : 74;
  }
  ctx.fillStyle = COL.ink; ctx.font = 'bold 14px system-ui';
  ctx.fillText(`👥 ${world.population}`, rx + 4, 18);
  ctx.fillStyle = COL.dim; ctx.font = '10px system-ui';
  ctx.fillText('souls', rx + 4, 38);
  // Goal tracker.
  const gx = 830;
  ctx.fillStyle = COL.ink; ctx.font = 'bold 12px system-ui';
  ctx.fillText(`GOAL: Day ${GOAL_DAY} · ${GOAL_POP} souls`, gx, 15);
  bar(ctx, gx, 26, 180, world.day / GOAL_DAY, COL.accent);
  bar(ctx, gx, 36, 180, world.population / GOAL_POP, COL.good);
  ctx.fillStyle = COL.dim; ctx.font = '10px system-ui';
  ctx.fillText(`day ${Math.min(world.day, GOAL_DAY)}/${GOAL_DAY}`, gx + 186, 29);
  ctx.fillText(`pop ${world.population}/${GOAL_POP}`, gx + 186, 39);
  // Speed controls.
  const speeds = [['❚❚', 0], ['▶', 1], ['▶▶', 2], ['▶▶▶', 3]];
  speeds.forEach(([label, v], i) => {
    const bx = 1096 + i * 44;
    const active = (ui.paused && v === 0) || (!ui.paused && ui.speed === v);
    ctx.fillStyle = active ? COL.accent : '#2c241a';
    rr(ctx, bx, 12, 38, 32, 6); ctx.fill();
    ctx.fillStyle = active ? '#241a0c' : COL.ink;
    ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(label, bx + 19, 29);
    ctx.textAlign = 'left';
  });
}

function drawBuildMenu(ctx, world, ui) {
  const x = 6; const y = TOP_BAR + 6; const w = LEFT_PANEL - 12;
  panel(ctx, x, y, w, 452, ui.menuOpen ? 'BUILD  (B)' : 'BUILD — press B');
  if (!ui.menuOpen) {
    ctx.fillStyle = COL.dim; ctx.font = '11px system-ui';
    ctx.fillText('Menu closed.', x + 10, y + 44);
    ctx.fillText('Press B to build.', x + 10, y + 62);
    return;
  }
  CATALOG.forEach((item, i) => {
    const iy = y + 30 + i * 41;
    const afford = world.canAfford(item.kind);
    const selected = ui.selectedKind === item.kind;
    ctx.fillStyle = selected ? '#4a3a20' : '#241d14';
    rr(ctx, x + 6, iy, w - 12, 37, 6); ctx.fill();
    if (selected) { ctx.strokeStyle = COL.accent; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.fillStyle = afford ? COL.ink : '#8a7a5f';
    ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(`${item.icon} ${item.name}`, x + 12, iy + 12);
    const cost = Object.entries(item.cost).map(([r, n]) => `${RESOURCE_ICONS[r]}${n}`).join(' ');
    ctx.font = '10px system-ui'; ctx.fillStyle = afford ? COL.dim : COL.bad;
    ctx.fillText(cost, x + 12, iy + 26);
    ctx.fillStyle = '#a08b64'; ctx.font = '9px system-ui';
    ctx.fillText(item.blurb, x + 76, iy + 26);
  });
  ctx.fillStyle = COL.dim; ctx.font = '10px system-ui';
  ctx.fillText(ui.selectedKind ? 'Click the map to place. Esc cancels.' : 'Pick a structure, then click the map.', x + 10, y + 444);
}

function drawRightPanel(ctx, world, ui) {
  const x = VIEW.width - RIGHT_PANEL + 6; const w = RIGHT_PANEL - 12;
  panel(ctx, x, TOP_BAR + 6, w, 300, 'COLONISTS');
  world.colonists.slice(0, 9).forEach((c, i) => {
    const cy = TOP_BAR + 34 + i * 30;
    if (ui.selectedColonist === c.id) {
      ctx.fillStyle = '#4a3a20'; rr(ctx, x + 4, cy - 3, w - 8, 27, 5); ctx.fill();
    }
    ctx.fillStyle = c.alive ? c.color : '#555';
    ctx.beginPath(); ctx.arc(x + 14, cy + 8, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COL.ink; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(c.alive ? c.name : `${c.name} †`, x + 25, cy + 4);
    ctx.fillStyle = COL.dim; ctx.font = '9px system-ui';
    ctx.fillText(c.alive ? `${JOB_ICON[c.job] || ''} ${JOB_LABEL[c.job] || c.job}` : 'dead', x + 25, cy + 15);
    if (c.alive) {
      bar(ctx, x + 92, cy + 1, 34, c.food / 100, c.food < 25 ? COL.bad : COL.good);
      bar(ctx, x + 92, cy + 8, 34, c.rest / 100, c.rest < 20 ? COL.bad : '#7fb2e5');
      bar(ctx, x + 92, cy + 15, 34, c.morale / 100, '#ffb347');
      ctx.fillStyle = COL.dim; ctx.font = '8px system-ui';
      ctx.fillText('food', x + 130, cy + 4);
      ctx.fillText('rest', x + 130, cy + 11);
      ctx.fillText('mood', x + 130, cy + 18);
    }
  });
  // Alerts + log.
  const ly = TOP_BAR + 314;
  panel(ctx, x, ly, w, 200, 'EVENTS');
  ctx.font = '10px system-ui';
  world.log.slice(0, 8).forEach((entry, i) => {
    const ey = ly + 32 + i * 18;
    ctx.fillStyle = COL.accent; ctx.font = 'bold 9px system-ui';
    ctx.fillText(`D${entry.day}`, x + 8, ey);
    ctx.fillStyle = COL.ink; ctx.font = '10px system-ui';
    const text = entry.text.length > 30 ? `${entry.text.slice(0, 29)}…` : entry.text;
    ctx.fillText(text, x + 30, ey);
  });
  const counts = {};
  for (const b of world.buildings) if (b.built >= 1) counts[b.kind] = (counts[b.kind] || 0) + 1;
  ctx.fillStyle = COL.dim; ctx.font = '9px system-ui';
  const builtText = `Built: ${Object.entries(counts).map(([k, n]) => `${k}×${n}`).join(' ') || 'nothing yet'}`;
  // Wrap by words into up to three lines so nothing clips mid-word at the panel edge.
  const lines = [];
  let line = '';
  for (const word of builtText.split(' ')) {
    if (line && ctx.measureText(`${line} ${word}`).width > w - 16) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, x + 8, ly + 172 + i * 10));
}

function drawBottomBar(ctx, world, ui) {
  const y = VIEW.height - BOTTOM_BAR;
  ctx.fillStyle = COL.panel;
  ctx.fillRect(0, y, VIEW.width, BOTTOM_BAR);
  ctx.strokeStyle = COL.panelEdge; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VIEW.width, y); ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const sel = world.colonists.find((c) => c.id === ui.selectedColonist);
  if (sel && sel.alive) {
    ctx.fillStyle = COL.ink; ctx.font = 'bold 13px system-ui';
    ctx.fillText(`${sel.name} — ${JOB_LABEL[sel.job] || sel.job}`, 12, y + 16);
    ctx.fillStyle = COL.dim; ctx.font = '11px system-ui';
    const sk = sel.skills;
    ctx.fillText(`build ${sk.build} · farm ${sk.farm} · cook ${sk.cook} · haul ${sk.haul} · research ${sk.research}${sel.carry ? ` · carrying ${sel.carryN} ${sel.carry}` : ''}`, 12, y + 36);
    bar(ctx, 12, y + 48, 120, sel.food / 100, COL.good);
    bar(ctx, 140, y + 48, 120, sel.rest / 100, '#7fb2e5');
    bar(ctx, 268, y + 48, 120, sel.morale / 100, COL.accent);
    ctx.fillStyle = COL.dim; ctx.font = '9px system-ui';
    ctx.fillText('food', 12, y + 62); ctx.fillText('rest', 140, y + 62); ctx.fillText('morale', 268, y + 62);
  } else {
    ctx.fillStyle = COL.ink; ctx.font = 'bold 13px system-ui';
    ctx.fillText('Click a colonist to inspect · B build menu · Space pause · 1/2/3 speed · wheel zoom · WASD pan', 12, y + 18);
    ctx.fillStyle = COL.dim; ctx.font = '11px system-ui';
    ctx.fillText('Keep meals stocked, beds built and farms harvested. Survive 30 days with 8 souls.', 12, y + 40);
  }
  // Colony summary right side.
  ctx.textAlign = 'right';
  ctx.fillStyle = COL.ink; ctx.font = 'bold 12px system-ui';
  ctx.fillText(`Meals cooked ${world.stats.mealsCooked} · Harvests ${world.stats.harvests} · Research ${world.research}`, VIEW.width - 12, y + 18);
  ctx.fillStyle = COL.dim; ctx.font = '11px system-ui';
  const alert = world.alerts[0];
  ctx.fillText(alert ? alert.text : 'The colony hums along.', VIEW.width - 12, y + 40);
  ctx.textAlign = 'left';
}

function drawPlacementGhost(ctx, world, ui) {
  if (!ui.selectedKind || !ui.hoverTile) return;
  const item = CATALOG.find((c) => c.kind === ui.selectedKind);
  if (!item) return;
  const { x, y } = ui.hoverTile;
  const ok = world.canPlace(item.kind, x, y) && world.canAfford(item.kind);
  const [sx, sy] = px(x, y);
  ctx.fillStyle = ok ? 'rgba(127,176,105,0.45)' : 'rgba(239,71,111,0.45)';
  ctx.fillRect(sx, sy, item.w * TILE, item.h * TILE);
  ctx.strokeStyle = ok ? COL.good : COL.bad; ctx.lineWidth = 2;
  ctx.strokeRect(sx, sy, item.w * TILE, item.h * TILE);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(item.name, sx + item.w * TILE / 2, sy - 6);
}

function drawOverlay(ctx, world, screen) {
  ctx.fillStyle = 'rgba(10,8,6,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (screen === SCREEN_TITLE) {
    ctx.fillStyle = COL.accent; ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText('EMBERFALL LANDING', VIEW.width / 2, 250);
    ctx.fillStyle = COL.ink; ctx.font = '16px system-ui';
    ctx.fillText('Six castaways. One cold shore. Thirty days to build a home.', VIEW.width / 2, 292);
    ctx.font = '13px system-ui'; ctx.fillStyle = COL.dim;
    ctx.fillText('Build rooms and farms, keep everyone fed and rested, grow to 8 souls.', VIEW.width / 2, 330);
    ctx.fillStyle = COL.accent; ctx.font = 'bold 15px system-ui';
    ctx.fillText('Press Enter or click to land', VIEW.width / 2, 386);
    ctx.font = '12px system-ui'; ctx.fillStyle = COL.dim;
    ctx.fillText('Mouse wheel zooms · WASD or arrows pan · 0 resets the view', VIEW.width / 2, 414);
  } else {
    ctx.fillStyle = world.won ? COL.good : COL.bad;
    ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText(world.won ? 'EMBERFALL ENDURES' : 'THE COLONY FALLS', VIEW.width / 2, 260);
    ctx.fillStyle = COL.ink; ctx.font = '15px system-ui';
    ctx.fillText(world.won
      ? `Day 30 reached with ${world.population} souls. The shore is home now.`
      : `The colony lasted ${world.day} days.`, VIEW.width / 2, 300);
    ctx.font = '13px system-ui'; ctx.fillStyle = COL.dim;
    ctx.fillText(`Meals cooked ${world.stats.mealsCooked} · Harvests ${world.stats.harvests} · Buildings ${world.stats.built} · Research ${world.research}`, VIEW.width / 2, 332);
    ctx.fillText(`Souls ${world.population} · Meals in store ${Math.floor(world.resources.meals)} · Food ${Math.floor(world.resources.food)} · Wood ${Math.floor(world.resources.wood)}`, VIEW.width / 2, 354);
    ctx.fillStyle = COL.accent; ctx.font = 'bold 14px system-ui';
    ctx.fillText('Press R to try again', VIEW.width / 2, 376);
  }
  ctx.textAlign = 'left';
}

export function draw(ctx, world, ui, screen, t) {
  ctx.fillStyle = '#14100c';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Camera: ui.cam {cx, cy, zoom} centres the view on a tile and scales the map inside its
  // frame. Zoom 1 centred on the map is the classic full-map view; the wheel zooms toward
  // the cursor and WASD/arrows pan (input.js keeps the hit maths in step with this).
  const cam = ui.cam || { cx: MAP_W / 2, cy: MAP_H / 2, zoom: 1 };
  ctx.save();
  ctx.beginPath(); ctx.rect(MAP_X, MAP_Y, MAP_W * TILE, MAP_H * TILE); ctx.clip();
  ctx.translate(MAP_X + MAP_W * TILE / 2, MAP_Y + MAP_H * TILE / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-(MAP_X + cam.cx * TILE), -(MAP_Y + cam.cy * TILE));
  drawGround(ctx, world);
  // Buildings sorted by y for a hint of depth.
  const sorted = [...world.buildings].sort((a, b) => a.y - b.y);
  for (const b of sorted) if (b.kind !== B.FARM) drawBuilding(ctx, world, b, t);
  drawHouses(ctx, world, t);
  drawDrops(ctx, world);
  drawTrader(ctx, world, t);
  const people = world.colonists.filter((c) => c.alive).sort((a, b) => a.y - b.y);
  for (const c of people) drawColonist(ctx, c, t, ui.selectedColonist === c.id);
  drawPlacementGhost(ctx, world, ui);
  const tint = SEASON_TINT[world.season];
  if (tint) { ctx.fillStyle = tint; ctx.fillRect(MAP_X, MAP_Y, MAP_W * TILE, MAP_H * TILE); }
  drawNightTint(ctx, world);
  drawWeather(ctx, world, t);
  ctx.restore();
  // Map frame.
  ctx.strokeStyle = COL.panelEdge; ctx.lineWidth = 2;
  ctx.strokeRect(MAP_X, MAP_Y, MAP_W * TILE, MAP_H * TILE);
  drawTopBar(ctx, world, ui);
  drawBuildMenu(ctx, world, ui);
  drawRightPanel(ctx, world, ui);
  drawBottomBar(ctx, world, ui);
  if (screen === SCREEN_TITLE || screen === SCREEN_OVER) drawOverlay(ctx, world, screen);
}
