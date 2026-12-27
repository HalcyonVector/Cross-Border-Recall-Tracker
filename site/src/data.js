import summary from './data/summary.json';
import products from './data/products.json';
import open from './data/open.json';
import { kindOf } from './drawings';

export { summary, open };

export const REGULATORS = ['US', 'CA', 'EU', 'UK'];
export const PLACE = {
  US: 'United States',
  CA: 'Canada',
  EU: 'European Union',
  UK: 'United Kingdom',
};
export const SHORT = { US: 'US', CA: 'Canada', EU: 'EU', UK: 'UK' };
export const THE = { US: 'the US', CA: 'Canada', EU: 'the EU', UK: 'the UK' };

const toDay = (iso) => Date.parse(iso) / 864e5;

// Every product with notices in two or more markets: when each first acted, and how many days after the first.
export const linked = products.map((p, id) => {
  const days = Object.values(p.seen).map(([date]) => toDay(date));
  const first = Math.min(...days);
  const lag = Object.fromEntries(
    Object.entries(p.seen).map(([r, [date]]) => [r, toDay(date) - first]),
  );
  return {
    ...p,
    id,
    lag,
    kind: kindOf(p.name, p.group),
    last: Math.max(...days) - first,
    count: days.length,
    start: new Date(first * 864e5).toISOString().slice(0, 10),
  };
});
export const recent = linked.filter((p) => p.start >= summary.all_four);

const long = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
export const date = (iso) => long.format(new Date(iso));
export const num = (n) => n.toLocaleString('en-GB');
export const pct = (x) =>
  x > 0 && x < 0.0005
    ? '<0.1%'
    : x > 0 && x < 0.095
      ? `${(x * 100).toFixed(1)}%`
      : `${Math.round(x * 100)}%`;

export function after(days) {
  if (days === 0) return 'first';
  if (days < 61) return `${days} ${days === 1 ? 'day' : 'days'} later`;
  if (days < 700) return `${Math.round(days / 30.4)} months later`;
  return `${(days / 365.25).toFixed(1)} years later`;
}
