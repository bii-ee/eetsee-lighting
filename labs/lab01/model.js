export const geometry = Object.freeze({
  a: 0.60,
  b: 0.60,
  h: 1.66,
  lampCount: 4,
  fluxPerLamp: 1150,
});

export const luminousFlux = geometry.lampCount * geometry.fluxPerLamp;
export const workPlane = Object.freeze({ xMin: -0.875, xMax: 0.875, yMin: -0.455, yMax: 0.895 });

export function workPlaneFor({ a, b } = geometry) {
  const half = Math.max(workPlane.xMax, b / 2 + .24);
  return { xMin: -half, xMax: half, yMin: workPlane.yMin, yMax: Math.max(workPlane.yMax, a + .295) };
}

function tilt(degrees) {
  if (!Number.isFinite(degrees) || Math.abs(degrees) > 80) {
    throw new RangeError('Кут нахилу має бути від −80° до 80°.');
  }
  const alpha = degrees * Math.PI / 180;
  return { sin: Math.sin(alpha), cos: Math.cos(alpha) };
}

// Точка A: (0,0,0). Рівномірна дифузна світна поверхня і горизонтальний приймач.
// Підготовлені координати ділянок можна використовувати для всієї карти.
export function horizontalSampler(degrees, divisions = 256, setup = geometry) {
  const { a, b, h, lampCount, fluxPerLamp } = setup;
  const { sin, cos } = tilt(degrees);
  const du = b / divisions, dv = a / divisions;
  const luminance = lampCount * fluxPerLamp / (Math.PI * a * b);
  const x = new Float64Array(divisions), z = new Float64Array(divisions);
  const y = new Float64Array(divisions), dySquared = new Float64Array(divisions);
  for (let i = 0; i < divisions; i++) {
    const u = (i + 0.5) * du - b / 2;
    x[i] = u * cos;
    z[i] = h - u * sin;
    y[i] = (i + 0.5) * dv;
  }
  return (receiverX = 0, receiverY = 0) => {
    const sourceProjection = h * cos - receiverX * sin;
    if (sourceProjection <= 0) return 0;
    for (let j = 0; j < divisions; j++) {
      const dy = y[j] - receiverY;
      dySquared[j] = dy * dy;
    }
    let sum = 0;
    for (let i = 0; i < divisions; i++) {
      const dx = x[i] - receiverX;
      const zSquared = z[i] * z[i], dxSquared = dx * dx;
      const numerator = sourceProjection * z[i];
      for (let j = 0; j < divisions; j++) {
        const rSquared = dxSquared + dySquared[j] + zSquared;
        sum += numerator / (rSquared * rSquared);
      }
    }
    return luminance * du * dv * sum;
  };
}

export function illuminanceAt(degrees, setup = geometry) {
  return horizontalSampler(degrees, 256, setup)(0, 0);
}

// u поперек осі, v уздовж осі від ближньої кромки.
export function surfacePoint(u, v, degrees, normalOffset = 0, setup = geometry) {
  const alpha = degrees * Math.PI / 180;
  const c = Math.cos(alpha), s = Math.sin(alpha);
  return [u * c + normalOffset * s, v, setup.h - u * s + normalOffset * c];
}
