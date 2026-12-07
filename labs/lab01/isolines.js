import { coefficient } from './coefficients.js';

export const logLimits = Object.freeze([-5, 2]);
export const initialLogRange = Object.freeze([-1, 1]);
export const levels = Object.freeze([
  0.00001, 0.0001, 0.001, 0.01, 0.05, 0.1, 0.25, 0.5,
  1, 2, 4, 6, 8, 10, 12.5, 15, 17.5, 20, 22, 24, 24.5, 24.8,
]);

function locate(fn, level) {
  let [low, high] = logLimits;
  if (fn(low) >= level) return low;
  if (fn(high) <= level) return high;
  for (let i = 0; i < 45; i += 1) {
    const mid = (low + high) / 2;
    if (fn(mid) < level) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

export function traceIsoline(mode, level, steps = 224) {
  const q = coefficient[mode];
  const min = 10 ** logLimits[0], max = 10 ** logLimits[1];
  if (level < q(min, min) || level > q(max, max)) return [];
  // q монотонний за кожною координатою, тому для фіксованого p₁
  // перетин з рівнем єдиний. Бісекція дає точки без читання з растра.
  const xMin = locate(x => q(10 ** x, max), level);
  const xMax = locate(x => q(10 ** x, min), level);
  const at = x => [x, locate(y => q(10 ** x, 10 ** y), level)];
  const vertices = [at(xMin)];
  function addSegment(left, right) {
    const middle = at((left[0] + right[0]) / 2);
    // Подрібнюємо майже вертикальні ділянки біля межі області.
    if (right[0] - left[0] > 1e-11 &&
        (Math.abs(middle[1] - (left[1] + right[1]) / 2) > .00018 ||
          (left[1] - right[1] > .04 && right[0] - left[0] > .001))) {
      addSegment(left, middle);
      addSegment(middle, right);
    } else vertices.push(right);
  }
  for (let i = 1; i <= steps; i += 1) {
    const next = at(xMin + (xMax - xMin) * i / steps);
    addSegment(vertices.at(-1), next);
  }
  return vertices;
}
