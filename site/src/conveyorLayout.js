/** Timing, sizes and where each product lands. */
import { summary, recent } from './data';

export const GRAIN = '#c79f6f';
// The page colour, drawn around words so that passing drawings never touch them.
export const PAPER = '#f3f7f2';
export const YEAR = 365;
// Most follow-ups come early, so the clock starts slowly and speeds up. These are seconds.
export const PAUSE = 1.1;
export const LAP = 13;
export const FLIGHT = 1.1;
export const dayAt = (t) => YEAR * Math.min(1, Math.max(0, t - PAUSE) / LAP) ** 2.2;
export const timeOf = (day) => PAUSE + LAP * (day / YEAR) ** (1 / 2.2);
export const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export const part = (t) => Math.max(0, Math.min(1, t));
export const PAIRS = summary.lags.map((l) => `${l.a}-${l.b}`);
// Where each market stands in the drawing, roughly as on a map with the Atlantic in the middle.
export const PORT = { CA: [0.2, 0.2], US: [0.2, 0.74], UK: [0.8, 0.2], EU: [0.8, 0.74] };
const BINS = [
  [-Infinity, -366],
  [-365, -92],
  [-91, -31],
  [-30, -8],
  [-7, 7],
  [8, 30],
  [31, 91],
  [92, 365],
  [366, Infinity],
];
const BIN_NAMES = [
  'over a year',
  '3 to 12 months',
  '1 to 3 months',
  '1 to 4 weeks',
  'same week',
  '1 to 4 weeks',
  '1 to 3 months',
  '3 to 12 months',
  'over a year',
];

// A repeatable scatter, so nothing jumps when the window changes size.
export const noise = (i, k) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
export const follows = (a, b) => summary.follow.find((f) => f.a === a && f.b === b);
export const counts = (p, a, b) =>
  a in p.lag && b in p.lag && !(p.group === 'Cosmetics' && (a === 'US' || b === 'US'));

// On a phone the text swaps in place above the drawing. page.css uses the same condition.
export const stacked = window.matchMedia(
  '(max-width: 799px) and (max-aspect-ratio: 1/1), (max-width: 559px)',
);

// Where the longest of the texts ends, so the drawing can start below it.
const textEnd = (steps) =>
  Math.max(
    ...steps.map((s) =>
      Math.max(...[...s.querySelector('.step').children].map((n) => n.offsetTop + n.offsetHeight)),
    ),
  );

export function stageArea(w, h, steps) {
  if (stacked.matches) {
    const y = textEnd(steps) + 34;
    return { x: 14, y, w: w - 28, h: h - y - 8 };
  }
  return w < 800
    ? { x: w * 0.52, y: h * 0.1, w: w * 0.46, h: h * 0.84 }
    : { x: Math.max(w * 0.42, w / 2 - 110), y: h * 0.09, w: Math.min(w * 0.55, 860), h: h * 0.82 };
}

export function layPiles(area, pair) {
  const [a, b] = pair.split('-');
  const piles = BINS.map(() => []);
  recent.forEach((p, i) => {
    if (!counts(p, a, b)) return;
    const d = Math.round(p.lag[a] - p.lag[b]);
    piles[BINS.findIndex(([low, high]) => d >= low && d <= high)].push(i);
  });
  // The middle pile gets more room because it can hold hundreds.
  const shares = BINS.map((_, i) => (i === 4 ? 2.2 : 1));
  const unit = area.w / shares.reduce((s, v) => s + v, 0);
  const room = area.h - 74;
  let size = 34;
  const across = (i) => Math.max(1, Math.floor((shares[i] * unit - 8) / size));
  while (size > 3 && piles.some((pile, i) => Math.ceil(pile.length / across(i)) * size > room))
    size -= 0.5;
  const spots = new Map();
  const labels = [];
  let x = area.x;
  piles.forEach((pile, i) => {
    const wide = shares[i] * unit;
    const n = across(i);
    pile.forEach((id, k) => {
      const row = Math.floor(k / n);
      const inRow = Math.min(n, pile.length - row * n);
      spots.set(id, [
        x + wide / 2 + ((k % n) - (inRow - 1) / 2) * size,
        area.y + room - (row + 0.5) * size,
        k / pile.length,
      ]);
    });
    labels.push({
      x: x + wide / 2,
      wide,
      n: pile.length,
      top: area.y + room - Math.ceil(pile.length / n) * size - 8,
      name: BIN_NAMES[i],
    });
    x += wide;
  });
  return { spots, labels, size, floor: area.y + room };
}
