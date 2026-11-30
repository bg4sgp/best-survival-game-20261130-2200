// Screenshot staging: ?shot=<name>&seed=<n> builds a fixed scene — a camp at
// noon, wolves at the fire's edge, the craft panel open, a rainy hunt — then
// lets the simulation settle for a few seconds and freezes, so the frame the
// camera catches is the same every time.

import { makeRabbit, makeWolf } from './creatures.js';
import { placeBuild } from './crafting.js';
import { recipeById } from './crafting.js';

function give(player, items) {
  for (const [item, n] of Object.entries(items)) player.inventory[item] = n;
}

function buildCamp(state) {
  const p = state.player;
  give(p, { wood: 9, stone: 4, flint: 1, fiber: 3, berry: 4, meatRaw: 1, meatCooked: 2, spear: 1, torch: 1, bandage: 1 });
  const fire = recipeById('campfire');
  const wall = recipeById('wall');
  const saved = { ...p.inventory };
  placeBuild(p, state.builds, fire, p.x + 52, p.y + 34);
  placeBuild(p, state.builds, wall, p.x - 74, p.y - 30);
  placeBuild(p, state.builds, wall, p.x - 74, p.y + 6);
  placeBuild(p, state.builds, wall, p.x + 96, p.y - 44);
  p.inventory = saved; // staging: keep the pack as scripted, not as spent
  state.stats.built = state.builds.length;
}

export function parseShotParams(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') ?? 7) || 7;
  return { shot, seed };
}

// Mutates a fresh state into the named scene. Returns how many fixed steps to
// settle before freezing.
export function stageShot(state, shot, rng) {
  const p = state.player;
  state.mode = 'playing';
  switch (shot) {
    case 'camp': {
      state.sky.phase = 0.3; // late morning
      buildCamp(state);
      p.hunger = 74;
      p.health = 92;
      p.facing = 0.5;
      for (let i = 0; i < 3; i++) {
        const rabbit = makeRabbit(rng);
        rabbit.x = p.x + 140 + i * 46;
        rabbit.y = p.y - 70 + i * 38;
        state.creatures.push(rabbit);
      }
      state.toasts.push({ text: '+2 Wood', x: p.x - 30, y: p.y - 46, ttl: 30 });
      return 40;
    }
    case 'night': {
      state.sky.phase = 0.78; // deep night
      state.sky.day = 2;
      buildCamp(state);
      p.hunger = 61;
      p.health = 84;
      p.facing = -0.6;
      for (let i = 0; i < 3; i++) {
        const wolf = makeWolf(rng, 2);
        const angle = -0.9 + i * 0.75;
        wolf.x = p.x + Math.cos(angle) * 270;
        wolf.y = p.y + Math.sin(angle) * 270;
        state.creatures.push(wolf);
      }
      state.banner = { text: 'Night 2 — the wolves are circling', ttl: 30 };
      return 150;
    }
    case 'craft': {
      state.sky.phase = 0.42; // afternoon
      buildCamp(state);
      give(p, { wood: 7, stone: 5, flint: 2, fiber: 6, berry: 5, meatRaw: 2, meatCooked: 1, spear: 0, torch: 0, bandage: 0 });
      p.hunger = 68;
      state.craftOpen = true;
      return 10;
    }
    case 'rain': {
      state.sky.phase = 0.48; // late afternoon, storm rolling in
      state.sky.weather = 'rain';
      state.sky.rainAmount = 1;
      give(p, { wood: 3, stone: 1, flint: 1, fiber: 2, berry: 1, meatRaw: 0, meatCooked: 0, spear: 1, torch: 0, bandage: 0 });
      p.hunger = 47;
      p.health = 88;
      // Stand the survivor at a tree near the middle of the valley, mid-gather,
      // a rabbit bolting away.
      let tree = null;
      let bestDist = Infinity;
      for (const node of state.world.nodes) {
        if (node.kind !== 'tree') continue;
        const d = Math.hypot(node.x - p.x, node.y - p.y);
        if (d < bestDist) { bestDist = d; tree = node; }
      }
      if (tree) {
        p.x = tree.x - 46;
        p.y = tree.y + 18;
        p.facing = Math.atan2(tree.y - p.y, tree.x - p.x);
        p.swingTimer = 0.18;
        tree.shake = 0.8;
      }
      const rabbit = makeRabbit(rng);
      rabbit.x = p.x + 120;
      rabbit.y = p.y - 40;
      state.creatures.push(rabbit);
      state.toasts.push({ text: '+1 Wood', x: p.x + 10, y: p.y - 40, ttl: 30 });
      return 60;
    }
    default:
      return 0;
  }
}
