// The survivor: position, facing, health and hunger, and the pack they carry.
// Movement is handled in main.js with input; this module owns the needs simulation
// (hunger drains, starvation hurts, a full belly heals) and inventory bookkeeping.

import { ITEMS, PLAYER, WORLD } from './config.js';

export function createPlayer(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    facing: 0,
    radius: PLAYER.radius,
    health: PLAYER.maxHealth,
    hunger: 82,
    inventory: { wood: 0, stone: 0, flint: 0, fiber: 0, berry: 2, meatRaw: 0, meatCooked: 0, spear: 0, torch: 0, bandage: 0 },
    swingTimer: 0,
    hurtTimer: 0,
    stepPhase: 0,
    alive: true,
  };
}

export function hasItem(player, item) {
  return (player.inventory[item] ?? 0) > 0;
}

export function addItem(player, item, count = 1) {
  player.inventory[item] = (player.inventory[item] ?? 0) + count;
}

export function takeItem(player, item, count = 1) {
  if (!hasItem(player, item) || player.inventory[item] < count) return false;
  player.inventory[item] -= count;
  return true;
}

export function canAfford(player, cost) {
  return Object.entries(cost).every(([item, n]) => (player.inventory[item] ?? 0) >= n);
}

export function payCost(player, cost) {
  if (!canAfford(player, cost)) return false;
  for (const [item, n] of Object.entries(cost)) player.inventory[item] -= n;
  return true;
}

// Strike power: bare hands chip slowly, a spear bites deep.
export function strikePower(player) {
  return hasItem(player, 'spear') ? 2 : 1;
}

// Eat the best food in the pack. Returns what was eaten, or null when there is none.
export function eatBestFood(player) {
  const order = ['meatCooked', 'berry', 'meatRaw'];
  for (const item of order) {
    if (hasItem(player, item)) {
      takeItem(player, item, 1);
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + ITEMS[item].food);
      return item;
    }
  }
  return null;
}

export function useBandage(player) {
  if (!hasItem(player, 'bandage') || player.health >= PLAYER.maxHealth) return false;
  takeItem(player, 'bandage', 1);
  player.health = Math.min(PLAYER.maxHealth, player.health + ITEMS.bandage.heal);
  return true;
}

export function hurtPlayer(player, damage) {
  if (!player.alive) return;
  player.health = Math.max(0, player.health - damage);
  player.hurtTimer = 0.35;
  if (player.health <= 0) player.alive = false;
}

// Needs tick: hunger always drains (faster while sprinting), an empty stomach
// starves the body, and a fed survivor slowly mends.
export function updateNeeds(player, dt, sprinting) {
  if (!player.alive) return;
  const drain = sprinting ? PLAYER.sprintHungerPerSecond : PLAYER.hungerPerSecond;
  player.hunger = Math.max(0, player.hunger - drain * dt);
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - PLAYER.starveDamagePerSecond * dt);
    if (player.health <= 0) player.alive = false;
  } else if (player.hunger > PLAYER.regenHungerAbove && player.health < PLAYER.maxHealth) {
    player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.regenPerSecond * dt);
  }
  if (player.swingTimer > 0) player.swingTimer = Math.max(0, player.swingTimer - dt);
  if (player.hurtTimer > 0) player.hurtTimer = Math.max(0, player.hurtTimer - dt);
}

export function clampToWorld(player) {
  player.x = Math.min(WORLD.width - WORLD.margin / 2, Math.max(WORLD.margin / 2, player.x));
  player.y = Math.min(WORLD.height - WORLD.margin / 2, Math.max(WORLD.margin / 2, player.y));
}
