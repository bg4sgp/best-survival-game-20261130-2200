// Crafting and building: turn what you gathered into tools, dressings, and the
// camp that keeps you alive at night. Tools and items go straight into the pack;
// builds (campfire, wall) are placed in the world where you click.

import { RECIPES } from './config.js';
import { addItem, canAfford, payCost } from './player.js';

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) ?? null;
}

// Attempt to craft. For tools/items the result is in the pack immediately; for
// builds the caller enters placing mode and the cost is paid on placement.
export function craft(player, recipe) {
  if (!canAfford(player, recipe.cost)) return { ok: false, reason: 'missing materials' };
  if (recipe.kind === 'build') {
    return { ok: true, placing: recipe.gives, recipe };
  }
  payCost(player, recipe.cost);
  addItem(player, recipe.gives, 1);
  return { ok: true, placing: null, recipe };
}

// Pay for and place a build at a world position. Builds block wolves (walls)
// and push back the dark (campfires).
export function placeBuild(player, builds, recipe, x, y) {
  if (!payCost(player, recipe.cost)) return null;
  const build = {
    kind: recipe.gives,
    x,
    y,
    radius: recipe.gives === 'campfire' ? 20 : 16,
    flamePhase: (x * 0.37 + y * 0.91) % 10,
    placedAt: 0,
  };
  builds.push(build);
  return build;
}

// Cook raw meat at a nearby campfire. Returns true when a piece was cooked.
export function cookAtFire(player, builds) {
  const nearFire = builds.some(
    (b) => b.kind === 'campfire' && Math.hypot(b.x - player.x, b.y - player.y) < 110,
  );
  if (!nearFire) return false;
  if ((player.inventory.meatRaw ?? 0) <= 0) return false;
  player.inventory.meatRaw -= 1;
  addItem(player, 'meatCooked', 1);
  return true;
}
