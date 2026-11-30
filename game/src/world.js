// The valley itself: where the trees, rocks, berry bushes and grass grow, and what
// harvesting each one gives. Built once from a seed; nodes regrow slowly so a long
// run never strips the world bare.

import { WORLD } from './config.js';
import { int, range } from './random.js';

const NODE_KINDS = {
  tree: { hits: 4, radius: 22, yieldItem: 'wood', yieldMin: 2, yieldMax: 3, regrow: 150 },
  rock: { hits: 4, radius: 18, yieldItem: 'stone', yieldMin: 2, yieldMax: 3, regrow: 170 },
  bush: { hits: 1, radius: 16, yieldItem: 'berry', yieldMin: 1, yieldMax: 2, regrow: 55 },
  grass: { hits: 1, radius: 12, yieldItem: 'fiber', yieldMin: 1, yieldMax: 2, regrow: 40 },
};

function scatter(rng, count, kind, avoid) {
  const nodes = [];
  const def = NODE_KINDS[kind];
  let guard = 0;
  while (nodes.length < count && guard < count * 40) {
    guard++;
    const x = range(rng, WORLD.margin, WORLD.width - WORLD.margin);
    const y = range(rng, WORLD.margin, WORLD.height - WORLD.margin);
    if (avoid && Math.hypot(x - avoid.x, y - avoid.y) < 150) continue;
    nodes.push({
      kind,
      x,
      y,
      radius: def.radius,
      hitsLeft: def.hits,
      maxHits: def.hits,
      shake: 0,
      regrowLeft: 0,
      variant: int(rng, 0, 3),
      sway: range(rng, 0, Math.PI * 2),
    });
  }
  return nodes;
}

export function generateWorld(rng) {
  const spawn = { x: WORLD.width / 2, y: WORLD.height / 2 };
  const nodes = [
    ...scatter(rng, 90, 'tree', spawn),
    ...scatter(rng, 42, 'rock', spawn),
    ...scatter(rng, 34, 'bush', null),
    ...scatter(rng, 60, 'grass', null),
  ];
  // A few decorative ground patches so the meadow is not one flat colour.
  const patches = [];
  for (let i = 0; i < 70; i++) {
    patches.push({
      x: range(rng, 0, WORLD.width),
      y: range(rng, 0, WORLD.height),
      r: range(rng, 40, 130),
      tone: rng(),
    });
  }
  return { nodes, patches, spawn };
}

// One strike on a node. Returns the items it dropped (possibly none), and whether
// the node is spent. Rocks sometimes chip off a flint.
export function strikeNode(rng, node, power) {
  const def = NODE_KINDS[node.kind];
  node.shake = 1;
  node.hitsLeft -= power;
  const drops = [];
  if (node.hitsLeft > 0) {
    if (node.kind === 'tree') drops.push({ item: 'wood', count: 1 });
    if (node.kind === 'rock') drops.push({ item: 'stone', count: 1 });
    return { drops, spent: false };
  }
  const count = int(rng, def.yieldMin, def.yieldMax);
  drops.push({ item: def.yieldItem, count });
  if (node.kind === 'rock' && rng() < 0.45) drops.push({ item: 'flint', count: 1 });
  node.regrowLeft = def.regrow;
  return { drops, spent: true };
}

export function updateWorld(world, dt) {
  for (const node of world.nodes) {
    if (node.shake > 0) node.shake = Math.max(0, node.shake - dt * 3.2);
    if (node.regrowLeft > 0) {
      node.regrowLeft -= dt;
      if (node.regrowLeft <= 0) node.hitsLeft = node.maxHits;
    }
  }
}

export function nodeIsSpent(node) {
  return node.regrowLeft > 0;
}

export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const node of world.nodes) {
    if (nodeIsSpent(node)) continue;
    const d = Math.hypot(node.x - x, node.y - y) - node.radius;
    if (d < bestDist) {
      best = node;
      bestDist = d;
    }
  }
  return best;
}
