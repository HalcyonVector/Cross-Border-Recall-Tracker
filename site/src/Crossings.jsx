import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { fit, useFrames, useReducedMotion, useUrlState } from './hooks';
import { sprite } from './sprites';
import { PLACE, REGULATORS, SHORT, THE, num, pct, recent, summary } from './data';

const { since } = summary;
const GRAIN = '#c79f6f';
const YEAR = 365;
const PAIRS = summary.lags.map((l) => `${l.a}-${l.b}`);
// Where each market stands in the drawing, roughly as on a map with the Atlantic in the middle.
const PORT = { CA: [0.2, 0.2], US: [0.2, 0.74], UK: [0.8, 0.2], EU: [0.8, 0.74] };
const BINS = [[-Infinity, -366], [-365, -92], [-91, -31], [-30, -8], [-7, 7], [8, 30], [31, 91], [92, 365], [366, Infinity]];
const BIN_NAMES = ['over a year', '3 to 12 months', '1 to 3 months', '1 to 4 weeks', 'same week', '1 to 4 weeks', '1 to 3 months', '3 to 12 months', 'over a year'];

// A repeatable scatter, so nothing jumps when the window changes size.
const noise = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const follows = (a, b) => summary.follow.find((f) => f.a === a && f.b === b);
const counts = (p, a, b) => a in p.lag && b in p.lag && !(p.group === 'Cosmetics' && (a === 'US' || b === 'US'));

function stageArea(w, h) {
  return w < 800 ? { x: 14, y: h * 0.47, w: w - 28, h: h * 0.5 } : { x: Math.max(w * 0.42, w / 2 - 110), y: h * 0.09, w: Math.min(w * 0.55, 860), h: h * 0.82 };
}

function layPiles(area, pair) {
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
  while (size > 5 && piles.some((pile, i) => Math.ceil(pile.length / across(i)) * size > room)) size -= 0.5;
  const spots = new Map();
  const labels = [];
  let x = area.x;
  piles.forEach((pile, i) => {
    const wide = shares[i] * unit;
    const n = across(i);
    pile.forEach((id, k) => {
      const row = Math.floor(k / n);
      const inRow = Math.min(n, pile.length - row * n);
      spots.set(id, [x + wide / 2 + (k % n - (inRow - 1) / 2) * size, area.y + room - (row + 0.5) * size]);
    });
    labels.push({ x: x + wide / 2, wide, n: pile.length, top: area.y + room - Math.ceil(pile.length / n) * size - 8, name: BIN_NAMES[i] });
    x += wide;
  });
  return { spots, labels, size, floor: area.y + room };
}

export function Crossings() {
  const wrap = useRef(null);
  const canvas = useRef(null);
  const steps = useRef([]);
  const grains = useRef(null);
  const left = useRef(null);
  const still = useReducedMotion();
  const [scene, setScene] = useState(0);
  const [home, setHome] = useUrlState('from', 'US', REGULATORS);
  const [pair, setPair] = useUrlState('pair', 'US-CA', PAIRS);
  const [near, setNear] = useState(null);
  const clock = useRef(0);
  const dots = useRef(recent.map((p, i) => ({ i, p, x: null, y: 0, s: 0, a: 0 })));
  const lag = summary.lags.find((l) => `${l.a}-${l.b}` === pair);
  const others = REGULATORS.filter((r) => r !== home);
  const led = Math.max(...others.map((b) => follows(home, b).led));

  useEffect(() => {
    const watch = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { setScene(steps.current.indexOf(e.target)); setNear(null); }
    }, { rootMargin: '-50% 0px -50% 0px' });
    steps.current.forEach((s) => watch.observe(s));
    return () => watch.disconnect();
  }, []);
  useEffect(() => { clock.current = 0; }, [home, scene]);

  // The products that leave this port, each with the places it reaches.
  const trips = useMemo(() => REGULATORS.filter((b) => b !== home).flatMap((b) => {
    const arrivals = recent.map((p, i) => ({ i, p, b, day: p.lag[b] }))
      .filter((t) => t.p.lag[home] === 0 && counts(t.p, home, b) && t.day <= YEAR)
      .sort((x, y) => x.day - y.day);
    return arrivals.map((t, k) => ({ ...t, k, n: arrivals.length }));
  }), [home]);

  useFrames(canvas, (dt) => {
    const { ctx, w, h } = fit(canvas.current);
    const area = stageArea(w, h);
    const small = w < 800;
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = 'center';
    const text = (words, x, y, size, ink = '#18242c', weight = 400) => { ctx.font = `${weight} ${size}px B612, sans-serif`; ctx.fillStyle = ink; ctx.fillText(words, x, y); };

    // Products recalled in one market only: one closed box each, drawn once and then only faded.
    const key = `${w} ${h}`;
    if (grains.current?.key !== key) {
      const sheet = document.createElement('canvas');
      sheet.width = w * 2;
      sheet.height = h * 2;
      const g = sheet.getContext('2d');
      g.scale(2, 2);
      g.fillStyle = GRAIN;
      const pitch = Math.sqrt((area.w * area.h) / since[1]);
      const cols = Math.floor(area.w / pitch);
      for (let i = 0; i < since[1]; i += 1) {
        g.fillRect(area.x + ((i % cols) + noise(i, 1) * 0.9) * pitch, area.y + (Math.floor(i / cols) + noise(i, 2) * 0.9) * pitch, pitch * 0.5, pitch * 0.44);
      }
      grains.current = { key, sheet, a: scene === 0 ? 1 : 0 };
    }
    const g = grains.current;
    g.a += ((scene === 0 ? 1 : 0) - g.a) * (still ? 1 : Math.min(1, dt * 5));
    if (g.a > 0.01) { ctx.globalAlpha = g.a; ctx.drawImage(g.sheet, 0, 0, w, h); ctx.globalAlpha = 1; }

    const piles = scene === 2 ? layPiles(area, pair) : null;
    const port = (r) => [area.x + PORT[r][0] * area.w, area.y + PORT[r][1] * area.h];
    // Each market is an inspection tray. What stays home lies loose in it, and what arrives is stacked from the bottom.
    const tray = { w: area.w * 0.37, h: area.h * 0.3 };
    const loose = (r, i, k, pad) => { const [x, y] = port(r); return [x + (noise(i, k) - 0.5) * (tray.w - pad), y + (noise(i, k + 1) - 0.5) * (tray.h - pad)]; };
    let day = YEAR;

    if (scene === 1) {
      clock.current += dt;
      const lap = 10;
      const t = still ? lap + 1 : Math.min(clock.current, lap + 1);
      day = Math.min(1, t / lap) * YEAR;
      for (const r of REGULATORS) {
        const [x, y] = port(r);
        ctx.fillStyle = '#fdfffc';
        ctx.strokeStyle = '#34424b';
        ctx.lineWidth = r === home ? 2.5 : 1;
        ctx.beginPath();
        ctx.roundRect(x - tray.w / 2 - 6, y - tray.h / 2 - 6, tray.w + 12, tray.h + 12, [3, 3, 12, 12]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#34424b';
        ctx.beginPath();
        ctx.roundRect(x - tray.w / 2 - 6, y + tray.h / 2, tray.w + 12, 7, [0, 0, 12, 12]);
        ctx.fill();
        const name = small ? SHORT[r] : PLACE[r];
        text(name, x, y - tray.h / 2 - 16, small ? 14 : 17, '#18242c', 700);
        if (r !== home) {
          const share = follows(home, r).within[day >= 365 ? 365 : day >= 90 ? 90 : 30];
          text(day >= 30 ? pct(share) : '…', x, y + tray.h / 2 + (small ? 28 : 44), small ? 20 : 32);
        }
      }
      // What stays behind: a grain for each product nobody followed.
      const heap = `${key} ${home}`;
      if (left.current?.heap !== heap) {
        const sheet = document.createElement('canvas');
        sheet.width = w * 2;
        sheet.height = h * 2;
        const c = sheet.getContext('2d');
        c.scale(2, 2);
        c.fillStyle = GRAIN;
        const stay = led - new Set(trips.map((t) => t.i)).size;
        const speck = Math.min(2.4, Math.sqrt((tray.w * tray.h * 0.4) / stay));
        for (let i = 0; i < stay; i += 1) {
          const [x, y] = loose(home, i, 5, 6);
          c.fillRect(x, y, speck, speck);
        }
        left.current = { heap, sheet };
      }
      ctx.drawImage(left.current.sheet, 0, 0, w, h);
      text(`Day ${Math.round(day)}`, area.x + area.w / 2, area.y + area.h * (small ? 0.5 : 0.49), small ? 20 : 38);
      const flight = 34;
      for (const trip of trips) {
        const gone = still ? 1 : (day - trip.day) / flight + (day >= YEAR ? (t - lap) / 1 : 0);
        const { n, k } = trip;
        const full = Math.min(small ? 15 : 24, Math.sqrt((tray.w * tray.h * 0.9) / n));
        const cols = Math.floor(tray.w / full);
        const [cx, cy] = port(trip.b);
        const [x0, y0] = loose(home, trip.i, 3, 20);
        const x1 = cx - tray.w / 2 + (k % cols + 0.5) * (tray.w / cols);
        const y1 = cy + tray.h / 2 - (Math.floor(k / cols) + 0.5) * full;
        const f = Math.max(0, Math.min(1, gone));
        const q = f * f * (3 - 2 * f);
        // Boxes swing around the counter in the middle instead of crossing it.
        const bend = Math.sin(q * Math.PI) * area.h * 0.07 * (y0 + y1 > area.y * 2 + area.h ? 1 : -1);
        const size = (small ? 13 : 19) + (full - (small ? 13 : 19)) * q;
        ctx.drawImage(sprite(trip.p.kind, 48, { bold: true }), x0 + (x1 - x0) * q - size / 2, y0 + (y1 - y0) * q + bend - size / 2, size, size);
      }
    }

    // The same products in every scene, so they fly from one arrangement to the next.
    for (const dot of dots.current) {
      let x = area.x + noise(dot.i, 7) * area.w;
      let y = area.y + noise(dot.i, 8) * area.h;
      let s = small ? 13 : 19;
      let a = 1;
      if (scene === 1) {
        [x, y] = loose(REGULATORS.find((r) => dot.p.lag[r] === 0), dot.i, 3, 20);
        a = 0;
      } else if (scene === 2) {
        const spot = piles.spots.get(dot.i);
        if (spot) { [x, y] = spot; s = piles.size; } else a = 0;
      }
      if (dot.x === null || still) Object.assign(dot, { x, y, s, a });
      const speed = Math.min(1, dt * (2.4 + noise(dot.i, 9) * 4));
      dot.x += (x - dot.x) * speed;
      dot.y += (y - dot.y) * speed;
      dot.s += (s - dot.s) * speed;
      dot.a += (a - dot.a) * Math.min(1, dt * 6);
      if (dot.a < 0.02) continue;
      ctx.globalAlpha = dot.a;
      ctx.drawImage(sprite(dot.p.kind, 48, { bold: true }), dot.x - dot.s / 2, dot.y - dot.s / 2, dot.s, dot.s);
    }
    ctx.globalAlpha = 1;

    if (piles) {
      ctx.fillStyle = '#34424b';
      ctx.fillRect(area.x, piles.floor + 2, area.w, 5);
      piles.labels.forEach((l, i) => {
        text(l.n, l.x, l.top, small ? 14 : 19, '#18242c', 700);
        const words = small ? ['1y+', '1y', '3m', '4w', 'same week', '4w', '3m', '1y', '1y+'][i] : l.name;
        const two = !small && l.wide < 104 ? words.split(/ (?=year|months|weeks)/) : [words];
        two.forEach((line, k) => text(line, l.x, piles.floor + 26 + k * 17, small ? 12 : 13));
      });
      text(`${SHORT[lag.a]} first`, area.x + area.w * 0.2, piles.floor + 66, small ? 14 : 17, '#18242c', 700);
      text(`${SHORT[lag.b]} first`, area.x + area.w * 0.8, piles.floor + 66, small ? 14 : 17, '#18242c', 700);
    }
    if (near !== null && scene !== 1) {
      const dot = dots.current[near];
      ctx.strokeStyle = '#d3152b';
      ctx.lineWidth = 2;
      ctx.strokeRect(dot.x - dot.s / 2 - 3, dot.y - dot.s / 2 - 3, dot.s + 6, dot.s + 6);
    }
  });

  const point = (e) => {
    if (scene === 1) return;
    const box = canvas.current.getBoundingClientRect();
    const [x, y] = [e.clientX - box.left, e.clientY - box.top];
    let best = null;
    let far = 16;
    for (const d of dots.current) {
      const away = Math.hypot(d.x - x, d.y - y);
      if (d.a > 0.5 && away < far) { far = away; best = d.i; }
    }
    setNear(best);
  };
  const found = near === null ? null : recent[near];

  return (
    <div className="crossings" ref={wrap}>
      <div className="track"><div className="stage">
        <canvas ref={canvas} aria-hidden="true" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setNear(null)} />
        {found && <p className="found"><b>{found.name}</b> {REGULATORS.filter((r) => r in found.lag).sort((x, y) => found.lag[x] - found.lag[y]).map((r) => `${SHORT[r]} day ${found.lag[r]}`).join(', ')}</p>}
      </div></div>
      <section id="crossings" ref={(n) => { steps.current[0] = n; }}>
        <div className="step">
          <h2>{pct(since[1] / since.products)} were recalled in one market only</h2>
          <p>Every speck is a sealed box: one of {num(since[1])} products recalled in a single market since 2021. The {num(recent.length)} in colour were recalled in two or more.</p>
          <p>Many were only ever sold in one place, and some matches are missed, so staying home is not a failure by itself.</p>
          <p className="small">Colour is the scanner’s: orange for cloth, wood and food-like matter, green for plastics, blue for metal.</p>
        </div>
      </section>
      <section id="follow" ref={(n) => { steps.current[1] = n; }}>
        <div className="step">
          <h2>A year after a recall in {THE[home]}</h2>
          <SegmentedControl value={home} onChange={setHome} label="First recalled in">
            {REGULATORS.map((r) => <SegmentedControlItem key={r} value={r} label={SHORT[r]} />)}
          </SegmentedControl>
          {!still && <Button label="Run the year again" variant="secondary" size="sm" onClick={() => { clock.current = 0; }} />}
          <p>{num(led)} products were recalled there first. Each drawing leaves on the day another market acted, and the specks are products nobody followed within a year.</p>
          <table>
            <caption className="hidden">Share with a matching notice elsewhere</caption>
            <thead><tr><th scope="col">Followed by</th><th scope="col">30 days</th><th scope="col">90 days</th><th scope="col">1 year</th></tr></thead>
            <tbody>{others.map((b) => <tr key={b}><th scope="row">{SHORT[b]}</th>{[30, 90, 365].map((d) => <td key={d}>{pct(follows(home, b).within[d])}</td>)}</tr>)}</tbody>
          </table>
          <p className="small">Shares allow for recent cases still being watched (Kaplan-Meier). US figures leave out cosmetics, which its product safety commission does not cover. Some matches are missed, so read them as low estimates.</p>
        </div>
      </section>
      <section id="first" ref={(n) => { steps.current[2] = n; }}>
        <div className="step">
          <h2>{lag.same_week / lag.n > 0.5 ? `${SHORT[lag.a]} and ${SHORT[lag.b]} mostly act in the same week` : `${SHORT[lag.a]} and ${SHORT[lag.b]} rarely act together`}</h2>
          <SegmentedControl value={pair} onChange={setPair} label="Pair of markets">
            {PAIRS.map((k) => <SegmentedControlItem key={k} value={k} label={k.replace('-', ' ')} />)}
          </SegmentedControl>
          <p>{num(lag.n)} products were recalled in both. {lag.same_week} came out within a week of each other.</p>
          <p>{SHORT[lag.a]} was first {lag.a_first} times, and {THE[lag.b]} then took a median of {lag.median_after_a} days. {SHORT[lag.b]} was first {lag.b_first} times, and {THE[lag.a]} took {lag.median_after_b}.</p>
          <p className="small">Each drawing is one product. Point at one to read it.</p>
        </div>
      </section>
    </div>
  );
}
