// The heads-up display, drawn in the same flat, earthy style as the world:
// health and hunger bars, the day clock, the pack's inventory slots, the craft
// panel, and the title / game-over screens.

import { ITEMS, PALETTE, PLAYER, RECIPES } from './config.js';
import { clockLabel, darkness, phaseName } from './daycycle.js';
import { canAfford } from './player.js';

const SLOT_ORDER = ['wood', 'stone', 'flint', 'fiber', 'berry', 'meatRaw', 'meatCooked', 'spear', 'torch', 'bandage'];

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(10, 14, 10, 0.75)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  const fw = Math.max(h, w * Math.max(0, Math.min(1, frac)));
  ctx.beginPath();
  ctx.roundRect(x, y, fw, h, h / 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + h - 4);
}

// Small vector icons, one per item kind, drawn inside a slot at (x, y).
export function drawItemIcon(ctx, item, x, y, size = 18) {
  const def = ITEMS[item];
  const s = size / 18;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = def.color;
  ctx.strokeStyle = def.color;
  switch (def.icon) {
    case 'log':
      ctx.fillRect(-7, -3, 14, 6);
      ctx.fillStyle = '#c99a63';
      ctx.beginPath(); ctx.arc(7, 0, 3, 0, Math.PI * 2); ctx.fill();
      break;
    case 'rock':
      ctx.beginPath();
      ctx.moveTo(-7, 5); ctx.lineTo(-4, -4); ctx.lineTo(2, -7); ctx.lineTo(7, -1); ctx.lineTo(6, 5);
      ctx.closePath(); ctx.fill();
      break;
    case 'shard':
      ctx.beginPath();
      ctx.moveTo(0, -8); ctx.lineTo(5, 2); ctx.lineTo(1, 7); ctx.lineTo(-5, 3);
      ctx.closePath(); ctx.fill();
      break;
    case 'tuft':
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = -2; i <= 2; i++) {
        ctx.moveTo(i * 2.5, 7);
        ctx.quadraticCurveTo(i * 2.5, -2, i * 3.5, -7);
      }
      ctx.stroke();
      break;
    case 'berry':
      for (const [bx, by] of [[-3, 2], [3, 1], [0, -3], [4, 4], [-4, -2]]) {
        ctx.beginPath(); ctx.arc(bx, by, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#4c7a3a';
      ctx.fillRect(-1, -8, 2, 4);
      break;
    case 'meat':
      ctx.beginPath();
      ctx.ellipse(-1, 0, 7, 5, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8e2d0';
      ctx.fillRect(4, 2, 5, 2.5);
      ctx.beginPath(); ctx.arc(9, 3, 2, 0, Math.PI * 2); ctx.fill();
      break;
    case 'spear':
      ctx.strokeStyle = '#8a6f4d';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-6, 7); ctx.lineTo(4, -4); ctx.stroke();
      ctx.fillStyle = '#c8ccd0';
      ctx.beginPath();
      ctx.moveTo(8, -8); ctx.lineTo(2, -5); ctx.lineTo(5, -1);
      ctx.closePath(); ctx.fill();
      break;
    case 'torch':
      ctx.strokeStyle = '#8a6f4d';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -2); ctx.stroke();
      ctx.fillStyle = '#f28c28';
      ctx.beginPath(); ctx.arc(0, -5, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.arc(0, -6, 2, 0, Math.PI * 2); ctx.fill();
      break;
    case 'bandage':
      ctx.fillStyle = '#e8e2d0';
      ctx.beginPath(); ctx.roundRect(-7, -3, 14, 6, 3); ctx.fill();
      ctx.fillStyle = '#c94f6d';
      ctx.fillRect(-1, -2, 2, 4);
      ctx.fillRect(-2, -1, 4, 2);
      break;
    default:
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawInventory(ctx, state, viewW, viewH) {
  const slot = 46;
  const gap = 6;
  const totalW = SLOT_ORDER.length * slot + (SLOT_ORDER.length - 1) * gap;
  const x0 = (viewW - totalW) / 2;
  const y0 = viewH - slot - 34;
  SLOT_ORDER.forEach((item, i) => {
    const x = x0 + i * (slot + gap);
    const count = state.player.inventory[item] ?? 0;
    panel(ctx, x, y0, slot, slot);
    ctx.globalAlpha = count > 0 ? 1 : 0.32;
    drawItemIcon(ctx, item, x + slot / 2, y0 + slot / 2 - 3, 22);
    ctx.globalAlpha = 1;
    if (count > 0) {
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = 'bold 12px Georgia, serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(count), x + slot - 5, y0 + slot - 5);
    }
  });
  // Keep the layout reachable for click-to-eat hit testing in main.js.
  state.hudSlots = SLOT_ORDER.map((item, i) => ({ item, x: x0 + i * (slot + gap), y: y0, size: slot }));
}

function drawClock(ctx, state, viewW) {
  const w = 196;
  const x = viewW - w - 14;
  const y = 12;
  panel(ctx, x, y, w, 58);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Day ${state.sky.day} · ${clockLabel(state.sky)}`, x + 12, y + 24);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = darkness(state.sky) > 0.5 ? '#b9c4e8' : '#f2c14e';
  const weather = state.sky.weather === 'rain' ? ' · Rain' : '';
  ctx.fillText(`${phaseName(state.sky)}${weather}`, x + 12, y + 45);
  // Sun/moon dial
  const cx = x + w - 26;
  const cy = y + 29;
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.stroke();
  const ang = state.sky.phase * Math.PI * 2 - Math.PI / 2;
  const isDay = darkness(state.sky) < 0.5;
  ctx.fillStyle = isDay ? '#ffd23f' : '#dfe6f5';
  ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * 10, cy + Math.sin(ang) * 10, 4.5, 0, Math.PI * 2); ctx.fill();
}

export function drawCraftPanel(ctx, state, viewW, viewH) {
  const w = 340;
  const rowH = 62;
  const h = 46 + RECIPES.length * rowH + 12;
  const x = (viewW - w) / 2;
  const y = (viewH - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 18px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Craft & Build', x + 16, y + 30);
  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = '#c9b98a';
  ctx.textAlign = 'right';
  ctx.fillText('C to close', x + w - 16, y + 30);

  state.craftRows = [];
  RECIPES.forEach((recipe, i) => {
    const ry = y + 46 + i * rowH;
    const afford = canAfford(state.player, recipe.cost);
    ctx.fillStyle = afford ? 'rgba(84, 110, 62, 0.5)' : 'rgba(40, 44, 38, 0.5)';
    ctx.beginPath();
    ctx.roundRect(x + 10, ry, w - 20, rowH - 8, 6);
    ctx.fill();
    // Icon of the result (builds get a simple glyph)
    if (ITEMS[recipe.gives]) {
      drawItemIcon(ctx, recipe.gives, x + 34, ry + (rowH - 8) / 2, 26);
    } else {
      ctx.fillStyle = recipe.gives === 'campfire' ? '#f28c28' : '#a9713d';
      ctx.font = 'bold 20px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(recipe.gives === 'campfire' ? '♨' : '▦', x + 34, ry + (rowH - 8) / 2 + 7);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = afford ? PALETTE.hudText : '#9a937e';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(recipe.name, x + 58, ry + 22);
    ctx.font = '11.5px Georgia, serif';
    ctx.fillStyle = afford ? '#d8cfb4' : '#8a846e';
    ctx.fillText(recipe.blurb, x + 58, ry + 39);
    // Cost chips on the right
    let cx = x + w - 24;
    ctx.font = 'bold 12px Georgia, serif';
    for (const [item, n] of Object.entries(recipe.cost).reverse()) {
      const have = state.player.inventory[item] ?? 0;
      ctx.fillStyle = have >= n ? '#b8e986' : '#e06a4a';
      ctx.textAlign = 'right';
      ctx.fillText(`${have}/${n}`, cx, ry + 24);
      drawItemIcon(ctx, item, cx - 34, ry + 18, 14);
      cx -= 62;
    }
    state.craftRows.push({ recipe, x: x + 10, y: ry, w: w - 20, h: rowH - 8 });
  });
}

export function drawHUD(ctx, state, viewW, viewH) {
  // Health and hunger, top-left
  panel(ctx, 12, 12, 238, 66);
  bar(ctx, 24, 24, 214, 16, state.player.health / PLAYER.maxHealth, PALETTE.health, `Health ${Math.ceil(state.player.health)}`);
  bar(ctx, 24, 48, 214, 16, state.player.hunger / PLAYER.maxHunger, PALETTE.hunger, `Hunger ${Math.ceil(state.player.hunger)}`);

  drawClock(ctx, state, viewW);
  drawInventory(ctx, state, viewW, viewH);

  if (state.craftOpen) drawCraftPanel(ctx, state, viewW, viewH);

  if (state.placing) {
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.strokeStyle = PALETTE.hudEdge;
    ctx.beginPath();
    ctx.roundRect(viewW / 2 - 170, 86, 340, 30, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Click to place the ${state.placing.kind} · Esc to cancel`, viewW / 2, 106);
  }

  if (state.banner) {
    ctx.globalAlpha = Math.min(1, state.banner.ttl);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 30px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(16, 20, 15, 0.8)';
    ctx.lineWidth = 5;
    ctx.strokeText(state.banner.text, viewW / 2, 150);
    ctx.fillText(state.banner.text, viewW / 2, 150);
    ctx.globalAlpha = 1;
  }
}

export function drawTitle(ctx, state, viewW, viewH) {
  ctx.fillStyle = 'rgba(10, 14, 10, 0.45)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.strokeStyle = 'rgba(16, 20, 15, 0.85)';
  ctx.lineWidth = 8;
  ctx.strokeText('EMBERWILD', viewW / 2, viewH / 2 - 90);
  ctx.fillText('EMBERWILD', viewW / 2, viewH / 2 - 90);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText('Gather by day. Build by dusk. Survive the gloam.', viewW / 2, viewH / 2 - 52);
  ctx.font = '16px Georgia, serif';
  const lines = [
    'Chop wood, mine stone, pick berries. Craft a spear and a torch.',
    'Build a campfire before dark — its light holds the wolves back.',
    'Hunt rabbits, cook meat, keep your belly full and your fire lit.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, viewW / 2, viewH / 2 - 8 + i * 24));
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Click or press Enter to begin', viewW / 2, viewH / 2 + 96);
  void state;
}

export function drawGameOver(ctx, state, viewW, viewH) {
  ctx.fillStyle = 'rgba(8, 8, 14, 0.72)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e06a4a';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('The gloam takes you', viewW / 2, viewH / 2 - 70);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '19px Georgia, serif';
  const s = state.stats;
  ctx.fillText(`You survived ${state.sky.day} day${state.sky.day === 1 ? '' : 's'}`, viewW / 2, viewH / 2 - 30);
  ctx.font = '15px Georgia, serif';
  ctx.fillText(`Gathered ${s.gathered} · Built ${s.built} · Rabbits hunted ${s.rabbits} · Wolves slain ${s.wolves}`, viewW / 2, viewH / 2 + 2);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText('Click or press Enter to try again', viewW / 2, viewH / 2 + 56);
}
