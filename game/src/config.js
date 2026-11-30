// Emberwild's tuning constants: world size, the day/night rhythm, item definitions,
// crafting recipes, and the palette the renderer and HUD share.

export const WORLD = {
  width: 2600,
  height: 1800,
  margin: 60,
};

export const DAY = {
  // One full cycle in seconds: a long working day, then the dangerous night.
  cycleSeconds: 420,
  // Fraction of the cycle that is daylight (0..1). Dusk and dawn blend around it.
  dayFraction: 0.58,
};

export const PLAYER = {
  radius: 14,
  walkSpeed: 168,
  sprintSpeed: 258,
  reach: 96,
  maxHealth: 100,
  maxHunger: 100,
  hungerPerSecond: 0.32,
  sprintHungerPerSecond: 0.85,
  starveDamagePerSecond: 1.6,
  regenPerSecond: 0.9,
  regenHungerAbove: 55,
};

export const ITEMS = {
  wood: { name: 'Wood', color: '#a9713d', icon: 'log' },
  stone: { name: 'Stone', color: '#9aa3a8', icon: 'rock' },
  flint: { name: 'Flint', color: '#d8d3c3', icon: 'shard' },
  fiber: { name: 'Fiber', color: '#7fae56', icon: 'tuft' },
  berry: { name: 'Berries', color: '#c94f6d', icon: 'berry', food: 14 },
  meatRaw: { name: 'Raw meat', color: '#b5544a', icon: 'meat', food: 8, risky: true },
  meatCooked: { name: 'Cooked meat', color: '#8a5a33', icon: 'meat', food: 38 },
  spear: { name: 'Spear', color: '#d9c9a3', icon: 'spear', tool: true },
  torch: { name: 'Torch', color: '#f2a541', icon: 'torch', tool: true },
  bandage: { name: 'Bandage', color: '#e8e2d0', icon: 'bandage', heal: 30 },
};

export const RECIPES = [
  {
    id: 'spear',
    name: 'Flint Spear',
    blurb: 'Gather faster. Hunt rabbits. Face the wolves.',
    cost: { wood: 2, flint: 1 },
    kind: 'tool',
    gives: 'spear',
  },
  {
    id: 'torch',
    name: 'Torch',
    blurb: 'Carry your own light into the dark.',
    cost: { wood: 1, fiber: 2 },
    kind: 'tool',
    gives: 'torch',
  },
  {
    id: 'bandage',
    name: 'Bandage',
    blurb: 'Bind a wound. Restores health when used.',
    cost: { fiber: 3 },
    kind: 'item',
    gives: 'bandage',
  },
  {
    id: 'campfire',
    name: 'Campfire',
    blurb: 'Light that holds the wolves back. Cook meat here.',
    cost: { wood: 3, stone: 2 },
    kind: 'build',
    gives: 'campfire',
  },
  {
    id: 'wall',
    name: 'Palisade Wall',
    blurb: 'A stout wooden wall. Wolves cannot pass.',
    cost: { wood: 4 },
    kind: 'build',
    gives: 'wall',
  },
];

export const WOLF = {
  radius: 16,
  speed: 196,
  health: 3,
  biteDamage: 9,
  biteCooldown: 1.1,
  lightFearRadius: 210,
};

export const RABBIT = {
  radius: 9,
  speed: 150,
  health: 1,
};

export const PALETTE = {
  grassLight: '#6f9e4f',
  grassDark: '#59853f',
  meadowPatch: '#7fb25e',
  dirt: '#8a6f4d',
  trunk: '#6b4a2c',
  canopy: '#3f7031',
  canopyLight: '#548c40',
  rock: '#8d979e',
  rockDark: '#6e777d',
  bush: '#4c7a3a',
  berryDot: '#c94f6d',
  playerCloak: '#b5522f',
  playerHood: '#8f3d22',
  skin: '#e8b98a',
  wolfFur: '#2b2f38',
  wolfEye: '#ffb03a',
  rabbitFur: '#d9d4c7',
  fireOuter: '#f28c28',
  fireInner: '#ffd23f',
  hudPanel: 'rgba(24, 30, 22, 0.82)',
  hudEdge: '#c9b98a',
  hudText: '#efe6cf',
  health: '#d64541',
  hunger: '#f2a541',
};
