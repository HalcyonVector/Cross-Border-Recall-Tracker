import { useMemo, useState } from 'react';
import { useWidth } from './hooks';
import { Out } from './Out.jsx';
import { PLACE, REGULATORS, after, date, recent } from './data';

const GAP = 3;
const WEEK = 7;
const month = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' });

// A bar is wider the longer its last regulator took, so slow products stand out like thick bars in a real code.
const weight = (p) => 1 + Math.min(4, Math.log2(1 + p.last / 14));

function lay(width) {
  const target = width < 600 ? 7.5 : 9;
  const shown = recent.slice(-Math.floor(width / target));
  const unit = (width - GAP * (shown.length - 1)) / shown.reduce((sum, p) => sum + weight(p), 0);
  let x = 0;
  return shown.map((p) => {
    const bar = { p, x, w: weight(p) * unit };
    x += bar.w + GAP;
    return bar;
  });
}

export function Barcode() {
  const [ref, width] = useWidth(1100);
  const bars = useMemo(() => lay(width), [width]);
  // Start on a recent product that all but one regulator dealt with, months apart.
  const start = useMemo(() => bars.findLastIndex(({ p }) => p.count >= 3 && p.last > 45), [bars]);
  const [picked, setPicked] = useState(null);
  const at = Math.min(picked ?? Math.max(start, 0), bars.length - 1);
  const { p, x, w } = bars[at];
  const height = width < 600 ? 260 : 330;
  const band = height / 4;
  const months = bars.filter((b, i) => i === 0 || b.p.start.slice(0, 7) !== bars[i - 1].p.start.slice(0, 7));
  const ticks = months.filter((b, i) => i > 0 && (i === months.length - 1 || months[i + 1].x - b.x > 34) && b.x < width - 28);

  const follow = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left;
    const hit = bars.findIndex((b) => px <= b.x + b.w + GAP / 2);
    setPicked(hit < 0 ? bars.length - 1 : hit);
  };

  return (
    <div className="scan">
      <div className="bands" aria-hidden="true">
        {REGULATORS.map((r) => <span key={r}><b>{r}</b><i>{PLACE[r]}</i></span>)}
      </div>
      <div className="code" ref={ref}>
        <svg width={width} height={height + 30} aria-hidden="true">
          {bars.map((b, i) => REGULATORS.map((r, k) => b.p.lag[r] !== undefined && (
            <rect key={`${i}${r}`} x={b.x} y={k * band} width={b.w} height={band + (k < 3 && b.p.lag[REGULATORS[k + 1]] !== undefined ? 0.5 : 0)}
              className={b.p.lag[r] > WEEK ? 'late' : 'ink'} />
          )))}
          {ticks.map((b) => <text key={b.p.start + b.x} x={b.x} y={height + 22}>{month.format(new Date(b.p.start))}</text>)}
          <rect className="beam" x={x + w / 2 - 1.5} y={-4} width="3" height={height + 8} />
        </svg>
        <input type="range" min="0" max={bars.length - 1} value={at} aria-label="Move along the products"
          aria-valuetext={`${p.name}. ${REGULATORS.map((r) => `${PLACE[r]}: ${p.lag[r] === undefined ? 'no matching notice found' : after(p.lag[r])}`).join('. ')}`}
          onChange={(e) => setPicked(+e.target.value)} onPointerMove={follow} onPointerDown={follow} />
      </div>
      <div className="readout">
        <p className="picked">{p.name}</p>
        <dl>
          {REGULATORS.map((r) => (
            <div key={r} className={p.lag[r] === undefined ? 'none' : p.lag[r] > WEEK ? 'slow' : ''}>
              <dt>{PLACE[r]}</dt>
              <dd>
                {p.lag[r] === undefined ? <>no matching notice<small>so far</small></>
                  : <Out href={p.seen[r][1]}>{after(p.lag[r])}<small>{date(p.seen[r][0])}</small></Out>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="key">
        <span><i className="swatch ink" /> acted first, or within a week</span>
        <span><i className="swatch late" /> acted later</span>
        <span><i className="swatch blank" /> no matching notice found</span>
        <span className="how">Each bar is one of the latest {bars.length} products recalled in more than one market. Wider bars took longer. Hover, drag or use the arrow keys to read one.</span>
      </p>
    </div>
  );
}
