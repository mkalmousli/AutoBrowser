// Mouse paths: curved, eased, slightly shaky, sometimes overshooting before correcting.
import { between, chance } from "./timing.js";

function curve(from, to, duration) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.round(Math.min(Math.max(duration / 14, 6), 60));
  const side = between(-0.3, 0.3) * distance;
  const angle = Math.atan2(to.y - from.y, to.x - from.x) + Math.PI / 2;
  const bend = (t, strength) => ({
    x: from.x + (to.x - from.x) * t + Math.cos(angle) * side * strength,
    y: from.y + (to.y - from.y) * t + Math.sin(angle) * side * strength,
  });
  const c1 = bend(0.3, 1);
  const c2 = bend(0.75, between(0.2, 0.8));
  return Array.from({ length: steps }, (_, index) => {
    const raw = (index + 1) / steps;
    // Minimum-jerk profile: how hands accelerate and settle.
    const t = raw ** 3 * (10 - 15 * raw + 6 * raw * raw);
    const u = 1 - t;
    const shake = index === steps - 1 ? 0 : 1.2;
    const axis = (k) =>
      u ** 3 * from[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t ** 3 * to[k] +
      between(-shake, shake);
    return { x: axis("x"), y: axis("y"), ms: (duration / steps) * between(0.7, 1.35) };
  });
}

// Fitts's law: farther or smaller targets take longer.
const travelTime = (distance, size) =>
  (110 + 150 * Math.log2(distance / Math.max(size, 12) + 1)) * between(0.8, 1.3);

export function mousePath(from, to, size = 40) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const duration = travelTime(distance, size);
  if (distance < 250 || !chance(0.35)) return curve(from, to, duration);
  const past = between(1.02, 1.08);
  const over = { x: from.x + (to.x - from.x) * past, y: from.y + (to.y - from.y) * past };
  const [first, back] = [curve(from, over, duration), curve(over, to, between(120, 260))];
  back[0].ms += between(60, 160); // noticing the miss
  return [...first, ...back];
}

// A spot near the middle of an element rather than the exact center.
export const spotIn = ({ x, y, width, height }) => ({
  x: x + width * between(0.25, 0.75),
  y: y + height * between(0.3, 0.7),
});
