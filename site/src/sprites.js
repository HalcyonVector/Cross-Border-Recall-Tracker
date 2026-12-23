import { paint } from './drawings';

const made = new Map();

// Drawings are painted once and then copied, so hundreds can move at the same time.
export function sprite(kind, pixels, options = {}) {
  const key = `${kind} ${pixels} ${options.bold ?? ''}`;
  if (!made.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = pixels;
    paint(canvas.getContext('2d'), kind, pixels, options);
    made.set(key, canvas);
  }
  return made.get(key);
}
