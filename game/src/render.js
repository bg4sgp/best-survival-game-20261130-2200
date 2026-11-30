// Drawing the valley: meadow, trees and rocks, the camp you built, rabbits and
// wolves, the survivor, then the night itself — a darkness layer with firelight
// cut out of it. Everything is flat vector shapes drawn on canvas, no images.

import { PALETTE, WORLD } from './config.js';
import { darkness } from './daycycle.js';
import { nodeIsSpent } from './world.js';

export function makeCamera() {
  return { x: 0, y: 0, w: 0, h: 0 };
}

export function followCamera(cam, player, viewW, viewH) {
  cam.w = viewW;
  cam.h = viewH;
  cam.x = Math.min(Math.max(player.x - viewW / 2, 0), Math.max(0, WORLD.width - viewW));
  cam.y = Math.min(Math.max(player.y - viewH / 2, 0), Math.max(0, WORLD.height - viewH));
}

function circle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx, world, cam, time) {
  ctx.fillStyle = PALETTE.grassDark;
  ctx.fillRect(cam.x, cam.y, cam.w, cam.h);
  for (const patch of world.patches) {
    if (patch.x + patch.r < cam.x || patch.x - patch.r > cam.x + cam.w) continue;
    if (patch.y + patch.r < cam.y || patch.y - patch.r > cam.y + cam.h) continue;
    ctx.globalAlpha = 0.09 + patch.tone * 0.09;
    circle(ctx, patch.x, patch.y, patch.r, patch.tone > 0.5 ? PALETTE.meadowPatch : PALETTE.grassLight);
  }
  ctx.globalAlpha = 1;
  // The valley's edge: a darker treeline rim.
  ctx.strokeStyle = 'rgba(30, 46, 24, 0.55)';
  ctx.lineWidth = 26;
  ctx.strokeRect(13, 13, WORLD.width - 26, WORLD.height - 26);
  void time;
}

function drawTree(ctx, node, time) {
  const sway = Math.sin(time * 0.9 + node.sway) * 1.6;
  const shakeX = node.shake > 0 ? Math.sin(time * 46) * node.shake * 2.4 : 0;
  const spent = nodeIsSpent(node);
  // Shadow
  ctx.fillStyle = 'rgba(20, 32, 16, 0.28)';
  ctx.beginPath();
  ctx.ellipse(node.x + 6, node.y + 8, 20, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Trunk
  ctx.fillStyle = PALETTE.trunk;
  ctx.fillRect(node.x - 3 + shakeX, node.y - 6, 6, spent ? 8 : 16);
  if (spent) return; // a stump until it regrows
  // Canopy: three overlapping crowns
  const cx = node.x + sway + shakeX;
  const cy = node.y - 20;
  circle(ctx, cx, cy, 19, PALETTE.canopy);
  circle(ctx, cx - 12, cy + 7, 13, PALETTE.canopy);
  circle(ctx, cx + 12, cy + 7, 13, PALETTE.canopy);
  circle(ctx, cx - 4, cy - 6, 11, PALETTE.canopyLight);
}

function drawRock(ctx, node, time) {
  const shakeX = node.shake > 0 ? Math.sin(time * 46) * node.shake * 1.8 : 0;
  const spent = nodeIsSpent(node);
  ctx.fillStyle = 'rgba(20, 32, 16, 0.25)';
  ctx.beginPath();
  ctx.ellipse(node.x + 4, node.y + 7, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const s = spent ? 0.45 : 1;
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  const pts = [[-15, 6], [-11, -6], [-3, -12], [7, -10], [14, -2], [15, 6]];
  pts.forEach(([px, py], i) => {
    const X = node.x + px * s + shakeX;
    const Y = node.y + py * s;
    if (i === 0) ctx.moveTo(X, Y);
    else ctx.lineTo(X, Y);
  });
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.rockDark;
  ctx.beginPath();
  ctx.moveTo(node.x - 3 * s + shakeX, node.y - 12 * s);
  ctx.lineTo(node.x + 7 * s + shakeX, node.y - 10 * s);
  ctx.lineTo(node.x + 4 * s + shakeX, node.y - 2 * s);
  ctx.lineTo(node.x - 6 * s + shakeX, node.y - 3 * s);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, node) {
  const spent = nodeIsSpent(node);
  circle(ctx, node.x, node.y, 13, PALETTE.bush);
  circle(ctx, node.x - 8, node.y + 4, 9, PALETTE.bush);
  circle(ctx, node.x + 8, node.y + 4, 9, PALETTE.bush);
  if (!spent) {
    const berries = [[-6, -4], [3, -7], [7, 1], [-2, 3], [-9, 2]];
    for (const [bx, by] of berries) circle(ctx, node.x + bx, node.y + by, 2.6, PALETTE.berryDot);
  }
}

function drawGrassTuft(ctx, node, time) {
  if (nodeIsSpent(node)) return;
  const sway = Math.sin(time * 1.6 + node.sway) * 2;
  ctx.strokeStyle = PALETTE.canopyLight;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = -2; i <= 2; i++) {
    ctx.moveTo(node.x + i * 3, node.y + 4);
    ctx.quadraticCurveTo(node.x + i * 3 + sway, node.y - 4, node.x + i * 4 + sway, node.y - 9);
  }
  ctx.stroke();
}

function drawCampfire(ctx, build, time) {
  // Stone ring
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    circle(ctx, build.x + Math.cos(a) * 15, build.y + Math.sin(a) * 15, 4.5, PALETTE.rockDark);
  }
  // Logs
  ctx.strokeStyle = PALETTE.trunk;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(build.x - 9, build.y + 5);
  ctx.lineTo(build.x + 9, build.y - 3);
  ctx.moveTo(build.x - 8, build.y - 4);
  ctx.lineTo(build.x + 8, build.y + 5);
  ctx.stroke();
  // Flame: two flickering tongues over the logs
  const flick = Math.sin(time * 9 + build.flamePhase * 7) * 0.16 + Math.sin(time * 23 + build.flamePhase) * 0.08;
  const h = 21 * (1 + flick);
  const lean = Math.sin(time * 5 + build.flamePhase * 3) * 2;
  ctx.fillStyle = PALETTE.fireOuter;
  ctx.beginPath();
  ctx.moveTo(build.x - 7, build.y + 2);
  ctx.quadraticCurveTo(build.x - 6, build.y - h * 0.55, build.x - 3 + lean, build.y - h * 0.82);
  ctx.quadraticCurveTo(build.x - 1, build.y - h * 0.5, build.x + 1 + lean, build.y - h);
  ctx.quadraticCurveTo(build.x + 4, build.y - h * 0.55, build.x + 6, build.y - h * 0.7);
  ctx.quadraticCurveTo(build.x + 7, build.y - h * 0.3, build.x + 7, build.y + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.fireInner;
  ctx.beginPath();
  ctx.moveTo(build.x - 3.5, build.y + 2);
  ctx.quadraticCurveTo(build.x - 2, build.y - h * 0.4, build.x + lean * 0.6, build.y - h * 0.58);
  ctx.quadraticCurveTo(build.x + 2, build.y - h * 0.4, build.x + 3.5, build.y + 2);
  ctx.closePath();
  ctx.fill();
}

function drawWall(ctx, build) {
  ctx.fillStyle = 'rgba(20, 32, 16, 0.25)';
  ctx.beginPath();
  ctx.ellipse(build.x + 3, build.y + 10, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Three upright logs lashed together
  for (let i = -1; i <= 1; i++) {
    const x = build.x + i * 9;
    ctx.fillStyle = PALETTE.trunk;
    ctx.fillRect(x - 4, build.y - 18, 8, 26);
    ctx.fillStyle = '#7d5836';
    ctx.fillRect(x - 4, build.y - 18, 3, 26);
  }
  ctx.fillStyle = '#5a3d22';
  ctx.fillRect(build.x - 15, build.y - 8, 30, 3);
}

function drawRabbit(ctx, rabbit) {
  const hop = Math.abs(Math.sin(rabbit.hopPhase)) * 3;
  const y = rabbit.y - hop;
  ctx.fillStyle = 'rgba(20, 32, 16, 0.22)';
  ctx.beginPath();
  ctx.ellipse(rabbit.x, rabbit.y + 5, 8, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(rabbit.x, y);
  ctx.rotate(rabbit.facing);
  // Ears
  ctx.fillStyle = PALETTE.rabbitFur;
  ctx.beginPath();
  ctx.ellipse(4, -3, 6, 2.2, -0.5, 0, Math.PI * 2);
  ctx.ellipse(4, 3, 6, 2.2, 0.5, 0, Math.PI * 2);
  ctx.fill();
  // Body and head
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  circle(ctx, 7, 0, 4, PALETTE.rabbitFur);
  circle(ctx, 8.5, -1.2, 0.9, '#2b2b2b');
  ctx.restore();
}

function drawWolf(ctx, wolf, time) {
  ctx.fillStyle = 'rgba(10, 12, 18, 0.35)';
  ctx.beginPath();
  ctx.ellipse(wolf.x + 3, wolf.y + 8, 17, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(wolf.x, wolf.y);
  ctx.rotate(wolf.facing);
  const stride = Math.sin(time * 10 + wolf.x * 0.05) * 2;
  // Legs
  ctx.fillStyle = '#1d2027';
  ctx.fillRect(-9, -7 + stride * 0.4, 4, 7);
  ctx.fillRect(-9, 2 - stride * 0.4, 4, 7);
  ctx.fillRect(7, -7 - stride * 0.4, 4, 7);
  ctx.fillRect(7, 2 + stride * 0.4, 4, 7);
  // Tail
  ctx.strokeStyle = PALETTE.wolfFur;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-13, 0);
  ctx.quadraticCurveTo(-20, -3, -24, 2);
  ctx.stroke();
  // Body
  ctx.fillStyle = PALETTE.wolfFur;
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head with ears and glowing eyes
  circle(ctx, 15, 0, 6.5, PALETTE.wolfFur);
  ctx.beginPath();
  ctx.moveTo(12, -5);
  ctx.lineTo(10, -11);
  ctx.lineTo(16, -7);
  ctx.moveTo(12, 5);
  ctx.lineTo(10, 11);
  ctx.lineTo(16, 7);
  ctx.fill();
  // Snout
  ctx.beginPath();
  ctx.ellipse(21, 0, 4.5, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  circle(ctx, 17, -2.6, 1.4, PALETTE.wolfEye);
  circle(ctx, 17, 2.6, 1.4, PALETTE.wolfEye);
  ctx.restore();
}

function drawPlayer(ctx, player, time) {
  const bob = Math.sin(player.stepPhase * 6) * 1.4;
  const hurt = player.hurtTimer > 0;
  ctx.fillStyle = 'rgba(20, 32, 16, 0.3)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 11, 11, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(player.x, player.y + bob * 0.4);
  // Cloak
  ctx.fillStyle = hurt ? '#e06a4a' : PALETTE.playerCloak;
  ctx.beginPath();
  ctx.ellipse(0, 2, 11, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Hood and face
  circle(ctx, 0, -7, 7.5, PALETTE.playerHood);
  circle(ctx, Math.cos(player.facing) * 1.5, -6 + Math.sin(player.facing) * 1.5, 4.6, PALETTE.skin);
  // Tool in hand, swinging toward the aim
  const swing = player.swingTimer > 0 ? Math.sin((0.28 - player.swingTimer) / 0.28 * Math.PI) * 0.9 : 0;
  const angle = player.facing + swing - 0.3;
  const hx = Math.cos(angle) * 12;
  const hy = Math.sin(angle) * 12;
  ctx.strokeStyle = PALETTE.trunk;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx * 0.4, hy * 0.4 + 2);
  ctx.lineTo(hx * 1.7, hy * 1.7 + 2);
  ctx.stroke();
  if ((player.inventory.spear ?? 0) > 0) {
    ctx.fillStyle = PALETTE.rock;
    const tipX = hx * 1.7;
    const tipY = hy * 1.7 + 2;
    ctx.beginPath();
    ctx.moveTo(tipX + Math.cos(angle) * 7, tipY + Math.sin(angle) * 7);
    ctx.lineTo(tipX + Math.cos(angle + 2.4) * 4, tipY + Math.sin(angle + 2.4) * 4);
    ctx.lineTo(tipX + Math.cos(angle - 2.4) * 4, tipY + Math.sin(angle - 2.4) * 4);
    ctx.closePath();
    ctx.fill();
  }
  if ((player.inventory.torch ?? 0) > 0) {
    const tx = -Math.cos(player.facing) * 10;
    const ty = -Math.sin(player.facing) * 10 + 2;
    ctx.strokeStyle = PALETTE.trunk;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tx * 0.4, ty * 0.4);
    ctx.lineTo(tx, ty - 6);
    ctx.stroke();
    const flick = Math.sin(time * 11) * 1.5;
    circle(ctx, tx, ty - 9 + flick * 0.3, 4.6, PALETTE.fireOuter);
    circle(ctx, tx, ty - 10 + flick * 0.3, 2.6, PALETTE.fireInner);
  }
  ctx.restore();
}

function drawPlacingGhost(ctx, kind, x, y, valid) {
  ctx.globalAlpha = 0.55;
  if (kind === 'campfire') drawCampfire(ctx, { x, y, flamePhase: 1 }, 0);
  else drawWall(ctx, { x, y });
  ctx.globalAlpha = 1;
  ctx.strokeStyle = valid ? '#b8e986' : '#e06a4a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, kind === 'campfire' ? 22 : 18, 0, Math.PI * 2);
  ctx.stroke();
}

// Light sources for the darkness layer: campfires burn wide, a torch travels,
// and the survivor always sees a little around their own feet.
function lightSources(state) {
  const lights = [];
  for (const build of state.builds) {
    if (build.kind === 'campfire') lights.push({ x: build.x, y: build.y, r: 250 });
  }
  const p = state.player;
  if ((p.inventory.torch ?? 0) > 0) lights.push({ x: p.x, y: p.y, r: 175 });
  lights.push({ x: p.x, y: p.y, r: 84 });
  return lights;
}

const nightCanvas = document.createElement('canvas');

function drawDarkness(ctx, state, cam, time) {
  const dark = darkness(state.sky);
  if (dark <= 0.01) return;
  nightCanvas.width = cam.w;
  nightCanvas.height = cam.h;
  const nctx = nightCanvas.getContext('2d');
  nctx.clearRect(0, 0, cam.w, cam.h);
  nctx.fillStyle = `rgba(8, 10, 26, ${(0.84 * dark).toFixed(3)})`;
  nctx.fillRect(0, 0, cam.w, cam.h);
  nctx.globalCompositeOperation = 'destination-out';
  for (const light of lightSources(state)) {
    const lx = light.x - cam.x;
    const ly = light.y - cam.y;
    const flicker = 1 + Math.sin(time * 7 + light.x * 0.1) * 0.03;
    const grad = nctx.createRadialGradient(lx, ly, 0, lx, ly, light.r * flicker);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.85)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    nctx.fillStyle = grad;
    nctx.beginPath();
    nctx.arc(lx, ly, light.r * flicker, 0, Math.PI * 2);
    nctx.fill();
  }
  nctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(nightCanvas, cam.x, cam.y);
  // Warm tint inside the firelight
  ctx.globalCompositeOperation = 'overlay';
  for (const light of lightSources(state)) {
    const grad = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, light.r);
    grad.addColorStop(0, `rgba(255, 170, 60, ${0.35 * dark})`);
    grad.addColorStop(1, 'rgba(255, 170, 60, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(light.x, light.y, light.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawRain(ctx, state, cam, time) {
  const amount = state.sky.rainAmount;
  if (amount < 0.05) return;
  ctx.fillStyle = `rgba(40, 52, 66, ${(0.22 * amount).toFixed(3)})`;
  ctx.fillRect(cam.x, cam.y, cam.w, cam.h);
  ctx.strokeStyle = `rgba(190, 210, 230, ${(0.5 * amount).toFixed(3)})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  const drops = Math.floor(90 * amount);
  for (let i = 0; i < drops; i++) {
    const seedX = (i * 137.5 + Math.floor(time * 2) * 61) % (cam.w + 40);
    const seedY = (i * 89.3 + time * 620) % (cam.h + 30);
    const x = cam.x + seedX - 20;
    const y = cam.y + seedY - 15;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y + 11);
  }
  ctx.stroke();
}

export function drawWorld(ctx, state, cam, time) {
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, state.world, cam, time);

  // Draw in painter's order by y so things overlap naturally.
  const drawables = [];
  for (const node of state.world.nodes) {
    if (node.x < cam.x - 60 || node.x > cam.x + cam.w + 60 || node.y < cam.y - 60 || node.y > cam.y + cam.h + 60) continue;
    drawables.push({ y: node.y, draw: () => {
      if (node.kind === 'tree') drawTree(ctx, node, time);
      else if (node.kind === 'rock') drawRock(ctx, node, time);
      else if (node.kind === 'bush') drawBush(ctx, node);
      else drawGrassTuft(ctx, node, time);
    } });
  }
  for (const build of state.builds) {
    drawables.push({ y: build.y, draw: () => {
      if (build.kind === 'campfire') drawCampfire(ctx, build, time);
      else drawWall(ctx, build);
    } });
  }
  for (const c of state.creatures) {
    if (!c.alive) continue;
    drawables.push({ y: c.y, draw: () => {
      if (c.kind === 'rabbit') drawRabbit(ctx, c);
      else drawWolf(ctx, c, time);
    } });
  }
  drawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, state.player, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // Floating pickup text
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  for (const toast of state.toasts) {
    ctx.globalAlpha = Math.min(1, toast.ttl);
    ctx.fillStyle = '#ffe9a8';
    ctx.strokeStyle = 'rgba(20, 26, 16, 0.8)';
    ctx.lineWidth = 3;
    ctx.strokeText(toast.text, toast.x, toast.y);
    ctx.fillText(toast.text, toast.x, toast.y);
  }
  ctx.globalAlpha = 1;

  if (state.placing) {
    drawPlacingGhost(ctx, state.placing.kind, state.placing.x, state.placing.y, state.placing.valid);
  }

  drawDarkness(ctx, state, cam, time);
  drawRain(ctx, state, cam, time);
  ctx.restore();
}
