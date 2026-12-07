import { geometry } from './model.js';
import { qParallel, qPerpendicular } from './coefficients.js';

export const angles = Object.freeze([0, 10, 20, 30, 40, 50, 60, 70, 80]);
export const positions = Object.freeze([...angles, ...angles.slice(1).map((angle) => -angle)]);

export function sourceValues({ a, b, lampCount, fluxPerLamp } = geometry) {
  const area = a * b;
  const flux = lampCount * fluxPerLamp;
  return { area, flux, exitance: flux / area };
}

export function appendixAt(degrees, setup = geometry) {
  if (!Number.isFinite(degrees) || Math.abs(degrees) > 80) {
    throw new RangeError('Кут має бути від −80° до 80°.');
  }

  const { a, b, h } = setup;
  const { exitance } = sourceValues(setup);
  const alpha = Math.abs(degrees) * Math.PI / 180;
  const hPrime = h * Math.cos(alpha);
  const shift = h * Math.sin(alpha);
  const half = b / 2;
  const d = shift - half;
  const largeWidth = half + shift;
  const smallWidth = Math.abs(d) <= 1e-12 ? 0 : Math.abs(d);
  const operation = smallWidth === 0 ? 'edge' : d > 0 ? 'subtract' : 'add';
  const p1 = a / hPrime, largeP2 = largeWidth / hPrime, smallP2 = smallWidth / hPrime;
  const largeQ = qParallel(p1, largeP2), smallQ = qParallel(p1, smallP2);
  const largeE = exitance * largeQ / 100, smallE = exitance * smallQ / 100;

  return {
    hPrime, shift, half, largeWidth, smallWidth, operation,
    p1, largeP2, smallP2, largeQ, smallQ,
    largeE, smallE,
    parallel: largeE + (operation === 'subtract' ? -smallE : smallE),
  };
}

// Замкнений інтеграл для горизонтального приймача. Покази люксметра
// не є входом: обидва методи незалежно використовують ту саму геометрію.
export function horizontalAt(degrees, setup = geometry) {
  const result = appendixAt(degrees, setup);
  const t = Math.abs(degrees) * Math.PI / 180;
  const { a, b } = setup;
  const { exitance } = sourceValues(setup);
  const { hPrime, shift, parallel, p1, largeP2, smallP2 } = result;
  const lower = -b / 2 - shift;
  const upper = b / 2 - shift;
  const G = w => { const r = Math.hypot(w, hPrime); return Math.atan(a / r) / r; };
  const projected = parallel * Math.cos(t);
  const gLower = G(lower), gUpper = G(upper);
  const correctionFactor = exitance * hPrime * Math.sin(t) / (2 * Math.PI);
  // У допоміжної перпендикулярної площини p₁ лежить уздовж w,
  // p₂ уздовж a. Дотична складова утворюється різницею внесків.
  const largeQPerp = qPerpendicular(largeP2, p1);
  const smallQPerp = qPerpendicular(smallP2, p1);
  const correction = exitance / 100 * Math.sin(t) * (largeQPerp - smallQPerp);
  return { ...result, lower, upper, gLower, gUpper, correctionFactor, largeQPerp, smallQPerp,
    projected, correction, horizontal: projected + correction };
}
export function criticalAngleFor({ b, h } = geometry) {
  const ratio = b / (2 * h);
  return ratio <= Math.sin(80 * Math.PI / 180) ? Math.asin(ratio) * 180 / Math.PI : null;
}
export const criticalAngle = criticalAngleFor();
