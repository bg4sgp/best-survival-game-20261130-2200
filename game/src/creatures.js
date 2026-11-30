// The valley's creatures. Rabbits graze and bolt from danger — meat, if you can
// catch one. Gloam wolves come out at night: they circle the edge of firelight,
// and if you are caught in the dark they close in and bite.

import { RABBIT, WOLF, WORLD } from './config.js';
import { int, range } from './random.js';
import { hurtPlayer } from './player.js';

export function makeRabbit(rng) {
  return {
    kind: 'rabbit',
    x: range(rng, WORLD.margin, WORLD.width - WORLD.margin),
    y: range(rng, WORLD.margin, WORLD.height - WORLD.margin),
    vx: 0,
    vy: 0,
    facing: range(rng, 0, Math.PI * 2),
    health: RABBIT.health,
    radius: RABBIT.radius,
    hopPhase: range(rng, 0, 10),
    wanderTimer: range(rng, 0.5, 2),
    alive: true,
  };
}

export function makeWolf(rng, day) {
  // Wolves enter from the treeline at the valley's edge.
  const edge = int(rng, 0, 3);
  const along = rng();
  const pos = [
    { x: along * WORLD.width, y: WORLD.margin },
    { x: along * WORLD.width, y: WORLD.height - WORLD.margin },
    { x: WORLD.margin, y: along * WORLD.height },
    { x: WORLD.width - WORLD.margin, y: along * WORLD.height },
  ][edge];
  return {
    kind: 'wolf',
    x: pos.x,
    y: pos.y,
    vx: 0,
    vy: 0,
    facing: 0,
    health: WOLF.health + Math.floor(day / 3),
    radius: WOLF.radius,
    biteTimer: 0,
    lungeTimer: 0,
    circleDir: rng() < 0.5 ? 1 : -1,
    alive: true,
  };
}

function moveToward(c, tx, ty, speed, dt) {
  const dx = tx - c.x;
  const dy = ty - c.y;
  const dist = Math.hypot(dx, dy) || 1;
  c.vx = (dx / dist) * speed;
  c.vy = (dy / dist) * speed;
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  c.facing = Math.atan2(dy, dx);
  return dist;
}

function updateRabbit(rng, rabbit, player, dt) {
  rabbit.hopPhase += dt * 7;
  const distToPlayer = Math.hypot(player.x - rabbit.x, player.y - rabbit.y);
  if (distToPlayer < 130) {
    // Bolt directly away from the survivor, with a zigzag.
    const away = Math.atan2(rabbit.y - player.y, rabbit.x - player.x) + Math.sin(rabbit.hopPhase * 1.7) * 0.45;
    rabbit.vx = Math.cos(away) * RABBIT.speed;
    rabbit.vy = Math.sin(away) * RABBIT.speed;
    rabbit.facing = away;
    rabbit.wanderTimer = 0.4;
  } else {
    rabbit.wanderTimer -= dt;
    if (rabbit.wanderTimer <= 0) {
      rabbit.wanderTimer = range(rng, 1, 3.2);
      rabbit.facing = range(rng, 0, Math.PI * 2);
      const hopping = rng() < 0.55;
      rabbit.vx = hopping ? Math.cos(rabbit.facing) * RABBIT.speed * 0.35 : 0;
      rabbit.vy = hopping ? Math.sin(rabbit.facing) * RABBIT.speed * 0.35 : 0;
    }
  }
  rabbit.x += rabbit.vx * dt;
  rabbit.y += rabbit.vy * dt;
  rabbit.x = Math.min(WORLD.width - 30, Math.max(30, rabbit.x));
  rabbit.y = Math.min(WORLD.height - 30, Math.max(30, rabbit.y));
}

// How lit is the survivor right now? Campfires and a carried torch push the
// wolves back; open darkness invites them in.
export function playerLightRadius(player, builds) {
  let radius = 46; // the faint glow every survivor carries
  if ((player.inventory.torch ?? 0) > 0) radius = Math.max(radius, 150);
  for (const build of builds) {
    if (build.kind !== 'campfire') continue;
    const d = Math.hypot(build.x - player.x, build.y - player.y);
    if (d < 240) radius = Math.max(radius, 240 - d * 0.25);
  }
  return radius;
}

function updateWolf(rng, wolf, player, builds, isNight, dt, events) {
  if (wolf.biteTimer > 0) wolf.biteTimer -= dt;
  if (wolf.lungeTimer > 0) wolf.lungeTimer -= dt;
  const distToPlayer = Math.hypot(player.x - wolf.x, player.y - wolf.y);
  const light = playerLightRadius(player, builds);
  const safeDist = Math.max(WOLF.lightFearRadius, light + 40);

  if (!isNight) {
    // Dawn: slink back to the treeline and vanish.
    const tx = wolf.x < WORLD.width / 2 ? 0 : WORLD.width;
    moveToward(wolf, tx, wolf.y, WOLF.speed * 0.8, dt);
    if (wolf.x <= 4 || wolf.x >= WORLD.width - 4) wolf.alive = false;
    return;
  }

  if (distToPlayer > safeDist) {
    // Close in through the dark.
    moveToward(wolf, player.x, player.y, WOLF.speed, dt);
  } else if (distToPlayer < light + 10 && light > 90) {
    // Firelight: circle at its edge, waiting for the flame to die.
    const angle = Math.atan2(wolf.y - player.y, wolf.x - player.x) + wolf.circleDir * dt * 0.55;
    const ringX = player.x + Math.cos(angle) * safeDist;
    const ringY = player.y + Math.sin(angle) * safeDist;
    moveToward(wolf, ringX, ringY, WOLF.speed * 0.72, dt);
    if (rng() < dt * 0.08) wolf.circleDir *= -1;
  } else {
    // The survivor is in the dark: lunge and bite.
    if (wolf.lungeTimer <= 0) wolf.lungeTimer = range(rng, 0.7, 1.6);
    moveToward(wolf, player.x, player.y, WOLF.speed * 1.12, dt);
    if (distToPlayer < wolf.radius + player.radius + 6 && wolf.biteTimer <= 0) {
      wolf.biteTimer = WOLF.biteCooldown;
      hurtPlayer(player, WOLF.biteDamage);
      events.push({ type: 'bite', x: player.x, y: player.y });
    }
  }
  // Walls are solid to wolves.
  for (const build of builds) {
    if (build.kind !== 'wall') continue;
    const d = Math.hypot(wolf.x - build.x, wolf.y - build.y);
    const min = wolf.radius + 16;
    if (d > 0 && d < min) {
      wolf.x = build.x + ((wolf.x - build.x) / d) * min;
      wolf.y = build.y + ((wolf.y - build.y) / d) * min;
    }
  }
}

export function updateCreatures(rng, creatures, player, builds, isNight, dt) {
  const events = [];
  for (const c of creatures) {
    if (!c.alive) continue;
    if (c.kind === 'rabbit') updateRabbit(rng, c, player, dt);
    else if (c.kind === 'wolf') updateWolf(rng, c, player, builds, isNight, dt, events);
  }
  return events;
}

// Strike a creature. Returns true when it died (the caller awards the meat).
export function strikeCreature(creature, power) {
  creature.health -= power;
  if (creature.health <= 0) {
    creature.alive = false;
    return true;
  }
  return false;
}

export function nearestCreature(creatures, x, y, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const c of creatures) {
    if (!c.alive) continue;
    const d = Math.hypot(c.x - x, c.y - y) - c.radius;
    if (d < bestDist) {
      best = c;
      bestDist = d;
    }
  }
  return best;
}
