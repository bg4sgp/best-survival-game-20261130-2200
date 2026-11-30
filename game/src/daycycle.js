// The turning sky: time of day, the light it casts, and the weather that rolls
// over the valley. Daylight is for gathering; night belongs to the wolves.

import { DAY } from './config.js';
import { range } from './random.js';

export function createSky() {
  return {
    // 0..1 through the cycle; 0 is dawn. Starts mid-morning of day 1.
    phase: 0.12,
    day: 1,
    weather: 'clear', // 'clear' | 'rain'
    weatherTimer: 90,
    rainAmount: 0, // 0..1, eases in and out
  };
}

// Darkness of the world right now: 0 at noon, 1 in deep night. Smooth ramps at
// dusk and dawn so the light visibly fails before the wolves arrive.
export function darkness(sky) {
  const p = sky.phase;
  const dayEnd = DAY.dayFraction;
  const dusk = 0.06;
  const dawn = 0.05;
  if (p < dayEnd - dusk) return 0;
  if (p < dayEnd) return (p - (dayEnd - dusk)) / dusk;
  if (p < 1 - dawn) return 1;
  return 1 - (p - (1 - dawn)) / dawn;
}

export function isNight(sky) {
  return darkness(sky) > 0.55;
}

export function clockLabel(sky) {
  // Map the cycle onto a 24h clock starting at 06:00.
  const hours = (6 + sky.phase * 24) % 24;
  const h = Math.floor(hours);
  const m = Math.floor((hours - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function phaseName(sky) {
  const d = darkness(sky);
  if (d === 0) return sky.phase < 0.2 ? 'Morning' : 'Day';
  if (d < 1) return sky.phase < DAY.dayFraction ? 'Dusk' : 'Dawn';
  return 'Night';
}

export function updateSky(rng, sky, dt) {
  const before = sky.phase;
  sky.phase += dt / DAY.cycleSeconds;
  if (sky.phase >= 1) {
    sky.phase -= 1;
    sky.day += 1;
  }
  const crossedDusk = before < DAY.dayFraction && sky.phase >= DAY.dayFraction;
  const crossedDawn = sky.phase < before; // wrapped past midnight of the cycle

  sky.weatherTimer -= dt;
  if (sky.weatherTimer <= 0) {
    sky.weather = sky.weather === 'rain' ? 'clear' : rng() < 0.45 ? 'rain' : 'clear';
    sky.weatherTimer = sky.weather === 'rain' ? range(rng, 35, 80) : range(rng, 70, 160);
  }
  const target = sky.weather === 'rain' ? 1 : 0;
  sky.rainAmount += (target - sky.rainAmount) * Math.min(1, dt * 0.5);

  return { crossedDusk, crossedDawn, newDay: crossedDawn };
}
