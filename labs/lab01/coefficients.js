// Безрозмірні коефіцієнти q, виражені у відсотках. E = M · q / 100.
const percent = 50 / Math.PI;

export function qParallel(p1, p2) {
  const r1 = Math.hypot(1, p1);
  const r2 = Math.hypot(1, p2);
  return percent * (p1 / r1 * Math.atan(p2 / r1) + p2 / r2 * Math.atan(p1 / r2));
}

export function qPerpendicular(p1, p2) {
  const r = Math.hypot(1, p1), scaled = p2 / r;
  // 1 − 1/r без віднімання близьких чисел. Різниця арктангенсів
  // обчислюється як арктангенс різниці аргументів, поділеної на 1 + їх добуток.
  const gap = (p1 / r) * (p1 / (r + 1));
  const difference = p2 > 1
    ? Math.atan2(gap, 1 / p2 + scaled)
    : Math.atan2(p2 * gap, 1 + p2 * scaled);
  return percent * (difference + gap * Math.atan(scaled));
}

export const coefficient = Object.freeze({ parallel: qParallel, perpendicular: qPerpendicular });
