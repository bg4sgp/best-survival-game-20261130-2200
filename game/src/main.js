// Emberwild — a small survival game. Gather by day, build by dusk, and keep
// your fire lit through the night, when the gloam wolves come out of the trees.
//
// This module owns the game state and the loop: input, movement, gathering,
// crafting and placing, the wolf pack's arrival at dusk, and the title /
// playing / game-over flow. Rendering lives in render.js and hud.js.

import { PLAYER, WORLD } from './config.js';
import { makeRng } from './random.js';
import { generateWorld, nearestNode, strikeNode, updateWorld } from './world.js';
import {
  addItem, clampToWorld, createPlayer, eatBestFood, hasItem, strikePower, updateNeeds, useBandage,
} from './player.js';
import { makeRabbit, makeWolf, nearestCreature, strikeCreature, updateCreatures } from './creatures.js';
import { cookAtFire, craft, placeBuild, recipeById } from './crafting.js';
import { createSky, isNight, updateSky } from './daycycle.js';
import { createInput, endFrame, moveVector, wasPressed } from './input.js';
import { followCamera, makeCamera, drawWorld } from './render.js';
import { drawGameOver, drawHUD, drawTitle } from './hud.js';
import {
  initAudio, setAmbience, sfxBuild, sfxChop, sfxCook, sfxCraft, sfxDawn, sfxEat, sfxHurt,
  sfxMine, sfxPick, sfxSwing, sfxWolf,
} from './audio.js';
import { parseShotParams, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const camera = makeCamera();

let viewW = 0;
let viewH = 0;
let dpr = 1;

function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
}
window.addEventListener('resize', resize);
resize();

function freshState(seed) {
  const rng = makeRng(seed);
  const world = generateWorld(rng);
  const state = {
    rng,
    world,
    player: createPlayer(world.spawn),
    creatures: [],
    builds: [],
    sky: createSky(),
    mode: 'title',
    craftOpen: false,
    placing: null,
    toasts: [],
    banner: null,
    stats: { gathered: 0, built: 0, rabbits: 0, wolves: 0 },
    hudSlots: [],
    craftRows: [],
    time: 0,
    rabbitTimer: 0,
    wolfHowled: false,
  };
  for (let i = 0; i < 9; i++) state.creatures.push(makeRabbit(rng));
  return state;
}

let state = freshState(20261130);
const shotParams = parseShotParams(window.location.search);
let shotSettleSteps = 0;
if (shotParams.shot) {
  state = freshState(shotParams.seed);
  shotSettleSteps = stageShot(state, shotParams.shot, state.rng);
}

function toast(text, x, y) {
  state.toasts.push({ text, x, y, ttl: 1.6 });
}

function banner(text) {
  state.banner = { text, ttl: 3.2 };
}

function mouseWorld() {
  return { x: input.mouseX + camera.x, y: input.mouseY + camera.y };
}

function doStrike() {
  const player = state.player;
  const aim = mouseWorld();
  player.facing = Math.atan2(aim.y - player.y, aim.x - player.x);
  player.swingTimer = 0.28;
  const power = strikePower(player);

  // Creatures first: a rabbit or wolf in reach takes the hit.
  const creature = nearestCreature(state.creatures, player.x, player.y, PLAYER.reach);
  if (creature) {
    const died = strikeCreature(creature, power);
    if (died) {
      addItem(player, 'meatRaw', creature.kind === 'wolf' ? 2 : 1);
      toast(creature.kind === 'wolf' ? '+2 Raw meat' : '+1 Raw meat', creature.x, creature.y - 18);
      if (creature.kind === 'wolf') state.stats.wolves++;
      else state.stats.rabbits++;
      sfxPick();
    } else {
      sfxSwing();
    }
    return;
  }

  const node = nearestNode(state.world, player.x, player.y, PLAYER.reach);
  if (node) {
    const { drops } = strikeNode(state.rng, node, power);
    for (const drop of drops) {
      addItem(player, drop.item, drop.count);
      state.stats.gathered += drop.count;
      toast(`+${drop.count} ${drop.item === 'berry' ? 'Berries' : drop.item[0].toUpperCase() + drop.item.slice(1)}`, node.x, node.y - 26);
    }
    if (node.kind === 'tree') sfxChop();
    else if (node.kind === 'rock') sfxMine();
    else sfxPick();
    return;
  }
  sfxSwing();
}

function handleCraftClick() {
  for (const row of state.craftRows) {
    if (input.mouseX >= row.x && input.mouseX <= row.x + row.w && input.mouseY >= row.y && input.mouseY <= row.y + row.h) {
      const result = craft(state.player, row.recipe);
      if (!result.ok) return;
      if (result.placing) {
        state.placing = { kind: result.placing, recipe: row.recipe, x: 0, y: 0, valid: true };
        state.craftOpen = false;
      } else {
        sfxCraft();
        toast(`${row.recipe.name} crafted`, state.player.x, state.player.y - 34);
      }
      return;
    }
  }
}

function handleInventoryClick() {
  for (const slot of state.hudSlots) {
    if (input.mouseX >= slot.x && input.mouseX <= slot.x + slot.size && input.mouseY >= slot.y && input.mouseY <= slot.y + slot.size) {
      if (slot.item === 'bandage') {
        if (useBandage(state.player)) { sfxEat(); toast('Bandaged', state.player.x, state.player.y - 34); }
      } else if (['berry', 'meatRaw', 'meatCooked'].includes(slot.item)) {
        const eaten = eatBestFood(state.player);
        if (eaten) { sfxEat(); toast('Eaten', state.player.x, state.player.y - 34); }
      }
      return true;
    }
  }
  return false;
}

function spawnWolves() {
  const count = 2 + state.sky.day;
  for (let i = 0; i < count; i++) state.creatures.push(makeWolf(state.rng, state.sky.day));
  banner(`Night ${state.sky.day} — the wolves are coming`);
  sfxWolf();
}

function update(dt) {
  const player = state.player;
  state.time += dt;

  // --- input actions
  if (wasPressed(input, 'c')) state.craftOpen = !state.craftOpen;
  if (wasPressed(input, 'escape')) {
    state.craftOpen = false;
    state.placing = null;
  }
  if (wasPressed(input, 'q')) {
    const eaten = eatBestFood(player);
    if (eaten) { sfxEat(); toast('Eaten', player.x, player.y - 34); }
  }
  if (wasPressed(input, 'e')) {
    if (cookAtFire(player, state.builds)) { sfxCook(); toast('Cooked meat', player.x, player.y - 34); }
  }
  if (wasPressed(input, 'b')) {
    if (useBandage(player)) { sfxEat(); toast('Bandaged', player.x, player.y - 34); }
  }

  if (input.clicked) {
    if (state.craftOpen) handleCraftClick();
    else if (state.placing) {
      const aim = mouseWorld();
      const placed = placeBuild(player, state.builds, state.placing.recipe, aim.x, aim.y);
      if (placed) {
        state.stats.built++;
        sfxBuild();
        toast(`${state.placing.kind === 'campfire' ? 'Campfire' : 'Wall'} built`, aim.x, aim.y - 26);
      }
      state.placing = null;
    } else if (!handleInventoryClick()) {
      doStrike();
    }
  }
  if (state.placing) {
    const aim = mouseWorld();
    state.placing.x = aim.x;
    state.placing.y = aim.y;
    state.placing.valid = aim.x > 30 && aim.x < WORLD.width - 30 && aim.y > 30 && aim.y < WORLD.height - 30;
  }

  // --- movement
  const move = moveVector(input);
  const sprinting = input.keys.has('shift') && (move.x !== 0 || move.y !== 0);
  const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  player.x += move.x * speed * dt;
  player.y += move.y * speed * dt;
  if (move.x !== 0 || move.y !== 0) {
    player.stepPhase += dt * (sprinting ? 1.6 : 1.1);
    if (!input.mouseDown) player.facing = Math.atan2(move.y, move.x);
  }
  clampToWorld(player);
  updateNeeds(player, dt, sprinting);

  // --- world
  updateWorld(state.world, dt);
  const skyEvents = updateSky(state.rng, state.sky, dt);
  if (skyEvents.crossedDusk) spawnWolves();
  if (skyEvents.crossedDawn) {
    banner(`Day ${state.sky.day} — you survived the night`);
    sfxDawn();
  }
  const events = updateCreatures(state.rng, state.creatures, player, state.builds, isNight(state.sky), dt);
  for (const event of events) {
    if (event.type === 'bite') sfxHurt();
  }
  state.creatures = state.creatures.filter((c) => c.alive || c.kind === 'wolf' && false);
  // Keep the rabbit population topped up.
  state.rabbitTimer -= dt;
  const rabbits = state.creatures.filter((c) => c.kind === 'rabbit' && c.alive).length;
  if (rabbits < 8 && state.rabbitTimer <= 0) {
    state.creatures.push(makeRabbit(state.rng));
    state.rabbitTimer = 4;
  }

  // --- toasts & banner
  for (const t of state.toasts) {
    t.ttl -= dt;
    t.y -= dt * 16;
  }
  state.toasts = state.toasts.filter((t) => t.ttl > 0);
  if (state.banner) {
    state.banner.ttl -= dt;
    if (state.banner.ttl <= 0) state.banner = null;
  }

  // --- ambience: fire crackle when close, rain when it pours
  let fireLevel = 0;
  for (const build of state.builds) {
    if (build.kind !== 'campfire') continue;
    const d = Math.hypot(build.x - player.x, build.y - player.y);
    fireLevel = Math.max(fireLevel, Math.max(0, 1 - d / 320));
  }
  setAmbience(fireLevel, state.sky.rainAmount);

  if (!player.alive) state.mode = 'over';
}

function render() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  followCamera(camera, state.player, viewW, viewH);
  drawWorld(ctx, state, camera, state.time);
  if (state.mode === 'title') drawTitle(ctx, state, viewW, viewH);
  else if (state.mode === 'over') drawGameOver(ctx, state, viewW, viewH);
  else drawHUD(ctx, state, viewW, viewH);
}

function beginRun() {
  initAudio();
  if (state.mode === 'over') state = freshState(20261130 + state.sky.day * 7919);
  state.mode = 'playing';
  banner('Day 1 — gather before dark');
}

canvas.addEventListener('mousedown', () => initAudio(), { once: true });

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (shotParams.shot) {
    // Screenshot mode: settle the staged scene, then hold the frame.
    while (shotSettleSteps > 0) {
      update(1 / 30);
      shotSettleSteps--;
    }
    endFrame(input);
    render();
    return;
  }

  if (state.mode === 'title' || state.mode === 'over') {
    if (input.clicked || wasPressed(input, 'enter')) beginRun();
    // Keep the world gently alive behind the title.
    state.time += dt;
    updateWorld(state.world, dt);
    updateCreatures(state.rng, state.creatures, state.player, state.builds, false, dt);
    endFrame(input);
    render();
    return;
  }

  update(dt);
  endFrame(input);
  render();
}
requestAnimationFrame(frame);

// Exposed for local play-testing in the console; harmless in the shipped game.
window.__emberwild = { get state() { return state; } };
