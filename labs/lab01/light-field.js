import { geometry, horizontalSampler, workPlaneFor } from './model.js';

export const fieldWidth = 41;
export const fieldHeight = 33;
const colorSteps = 600;
export const fieldColors = ['#243653', '#285585', '#387fa6', '#75b6bc', '#d6dfa9', '#ffe3a0'];
const palette = new Uint8Array((colorSteps + 1) * 3);
const stops = fieldColors.map(hex => [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16)));
for (let e = 0; e <= colorSteps; e++) {
  const p = e * (stops.length - 1) / colorSteps;
  const k = Math.min(stops.length - 2, Math.floor(p));
  for (let c = 0; c < 3; c++) palette[3 * e + c] = Math.round(stops[k][c] + (p - k) * (stops[k + 1][c] - stops[k][c]));
}

const cache = new WeakMap();
function fieldState(setup) {
  if (!cache.has(setup)) cache.set(setup,{
    grid: new Map(),
    pixels: new Uint8ClampedArray(fieldWidth * fieldHeight * 4).fill(255),
    lastAngle: NaN,
    lastImageAngle: NaN,
  });
  return cache.get(setup);
}

// Значення растра в люксах; межі камери відповідають плану SVG.
export function fieldAtStep(degrees, setup = geometry) {
  if (!Number.isInteger(degrees / 10) || degrees < 0 || degrees > 80) throw new RangeError('Очікується кут від 0° до 80° з кроком 10°');
  const { grid } = fieldState(setup);
  if (grid.has(degrees)) return grid.get(degrees);
  const sample = horizontalSampler(degrees, 40, setup);
  const { xMin, xMax, yMin, yMax } = workPlaneFor(setup);
  const values = new Float32Array(fieldWidth * fieldHeight);
  for (let j = 0; j < fieldHeight; j++) {
    const y = yMin + (yMax - yMin) * j / (fieldHeight - 1);
    for (let i = 0; i < fieldWidth; i++) {
      const x = xMin + (xMax - xMin) * i / (fieldWidth - 1);
      values[j * fieldWidth + i] = sample(x, y);
    }
  }
  grid.set(degrees, values);
  return values;
}

// Спільна шкала освітленості для всіх кутів і ракурсів установки.
export function fieldScale(setup = geometry) {
  const state = fieldState(setup);
  if (state.scale !== undefined) return state.scale;
  let peak = 0;
  for (let angle = 0; angle <= 80; angle += 10) peak = Math.max(peak, ...fieldAtStep(angle,setup));
  const step = peak > 0 ? 10 ** Math.floor(Math.log10(peak)) : 1;
  state.scale = Math.max(step, Math.ceil(peak / step) * step);
  return state.scale;
}

export function fieldPixels(angle, setup = geometry) {
  const state = fieldState(setup);
  const { pixels } = state;
  if (angle === state.lastAngle) return pixels;
  const scale = fieldScale(setup);
  const magnitude = Math.abs(angle);
  const lower = Math.floor(magnitude / 10) * 10;
  const base = fieldAtStep(lower,setup);
  const fraction = (magnitude - lower) / 10;
  const next = fraction === 0 ? base : fieldAtStep(lower + 10,setup);
  // Дзеркальне відображення за x для протилежного напряму нахилу.
  for (let j = 0; j < fieldHeight; j++) {
    for (let i = 0; i < fieldWidth; i++) {
      const k = j * fieldWidth + (angle < 0 ? fieldWidth - 1 - i : i);
      const e = Math.min(colorSteps, Math.max(0, Math.round((base[k] + fraction * (next[k] - base[k])) * colorSteps / scale)));
      const dest = 4 * (j * fieldWidth + i);
      for (let c = 0; c < 3; c++) pixels[dest + c] = palette[3 * e + c];
    }
  }
  state.lastAngle = angle;
  return pixels;
}

export function fieldImage(angle, setup = geometry) {
  const state = fieldState(setup);
  if (angle === state.lastImageAngle) return state.imageUrl;
  const canvas = document.createElement('canvas');
  canvas.width = fieldWidth;
  canvas.height = fieldHeight;
  canvas.getContext('2d').putImageData(new ImageData(fieldPixels(angle,setup), fieldWidth, fieldHeight), 0, 0);
  state.imageUrl = canvas.toDataURL();
  state.lastImageAngle = angle;
  return state.imageUrl;
}
