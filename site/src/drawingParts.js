/** Shapes the product drawings are built from. */

// Products as a baggage scanner would show them, on a 200 by 200 field. Colour follows the scanner's own code:
// orange for organic matter, green for mixed and light materials, blue for metal, near black for what is dense.
export const MATERIAL = { o: '#ef7d0e', g: '#3c9a4b', b: '#1d63b5', k: '#14233f' };

export const rect = (x, y, w, h, r = 4) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
export const oval = (x, y, rx, ry = rx) =>
  `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;
export const spokes = (x, y, r, n) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return `M${x} ${y}L${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`;
  }).join('');
export const coil = (x, y, w, h, n) => {
  const s = w / n;
  return `M${x} ${y}${Array.from({ length: n }, (_, i) => `q${s / 2} ${i % 2 ? h : -h} ${s} 0`).join('')}`;
};
export const screws = (...at) => at.map(([x, y]) => oval(x, y, 2.6)).join('');

// Each part is [material, path] for a solid, or [material, path, width] for a wire, tube or bar.
export const wheel = (x, y, r) => [
  ['g', oval(x, y, r), 5],
  ['b', oval(x, y, r - 5), 1.6],
  ['b', spokes(x, y, r - 5, 12), 0.8],
  ['k', oval(x, y, 4)],
];
export const battery = (x, y, w, h) => [
  ['k', rect(x, y, w, h, 3)],
  ['b', rect(x + w * 0.3, y - 5, w * 0.4, 6, 1)],
];
export const board = (x, y, w, h) => [
  ['g', rect(x, y, w, h, 2)],
  [
    'k',
    `${rect(x + 5, y + 5, w * 0.3, h * 0.35, 1)}${rect(x + w * 0.55, y + h * 0.5, w * 0.28, h * 0.3, 1)}`,
  ],
  ['b', `M${x + 6} ${y + h - 5}h${w * 0.4}M${x + w * 0.45} ${y + 7}h${w * 0.4}`, 1.4],
];
