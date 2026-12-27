import { useEffect, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { fit, useFrames, useReducedMotion } from './hooks';
import { sprite } from './sprites';
import { Out } from './Out.jsx';
import { PLACE, REGULATORS, date, recent } from './data';

// The newest product of each kind that someone was slow to act on, oldest first.
const cargo = (() => {
  const kinds = new Set();
  return recent
    .toReversed()
    .filter((p) => {
      if (
        p.last < 10 ||
        p.last > 900 ||
        p.kind === 'parcel' ||
        p.name.length > 70 ||
        kinds.has(p.kind)
      )
        return false;
      return kinds.add(p.kind);
    })
    .slice(0, 24);
})();

const MOVE = 1.9; // seconds for the belt to bring the next box
const SCAN = 1.4; // seconds for the beam to pass over it
const WAIT = SCAN + 2.8; // the days until the last notice pass between the scan and this moment
const HOLD = 2.6; // seconds to read before the belt moves on
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const wrap = (i) => ((i % cargo.length) + cargo.length) % cargo.length;
const CARD = '#cda87b';
const STEEL = '#34424b';

function drawBox(ctx, p, x, y, s) {
  ctx.fillStyle = CARD;
  ctx.fillRect(x, y, s, s * 0.86);
  ctx.fillStyle = '#b98f60';
  ctx.fillRect(x, y, s, s * 0.055);
  ctx.fillStyle = '#e3cba6';
  ctx.fillRect(x + s * 0.42, y, s * 0.16, s * 0.86);
  const [from] = Object.entries(p.lag).find(([, d]) => d === 0);
  ctx.fillStyle = '#fbfaf4';
  ctx.fillRect(x + s * 0.07, y + s * 0.5, s * 0.46, s * 0.27);
  ctx.fillStyle = '#18242c';
  ctx.font = `700 ${s * 0.1}px B612, sans-serif`;
  ctx.fillText(from, x + s * 0.1, y + s * 0.62);
  ctx.font = `${s * 0.052}px B612, sans-serif`;
  ctx.fillText(date(p.start), x + s * 0.1, y + s * 0.71);
}

export function Belt() {
  const canvas = useRef(null);
  const days = useRef({});
  const strips = useRef(Array.from({ length: 12 }, () => ({ x: 0, v: 0 })));
  const still = useReducedMotion();
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [passed, setPassed] = useState(false);
  const run = useRef({ from: 0, to: 0, move: 1, clock: 0 });
  const p = cargo[wrap(at)];
  const go = (step) => {
    const r = run.current;
    r.from = r.from + (r.to - r.from) * ease(Math.min(r.move, 1));
    r.to += step;
    r.move = still ? 1 : 0;
    r.clock = 0;
    setPassed(false);
    setAt(r.to);
  };

  useEffect(() => {
    document.fonts.load('700 20px B612');
  }, []);

  useFrames(canvas, (dt) => {
    const r = run.current;
    if (r.move < 1) r.move = Math.min(1, r.move + dt / MOVE);
    else if (still) r.clock = WAIT;
    else if (playing || r.clock < WAIT) r.clock += dt;
    if (playing && !still && r.clock > WAIT + HOLD) go(1);

    // Every country's counter runs until its own notice comes out. The ones that never act keep counting to the end.
    const day = Math.round(Math.min(Math.max(r.clock - SCAN, 0) / (WAIT - SCAN), 1) * p.last);
    for (const c of REGULATORS) {
      const cell = days.current[c];
      if (!cell) continue;
      const lag = p.lag[c];
      const done = r.move === 1 && r.clock >= SCAN && lag !== undefined && day >= lag;
      cell.dataset.state = done ? 'in' : r.clock >= WAIT && lag === undefined ? 'none' : 'waiting';
      cell.firstChild.textContent = `Day ${done ? lag : day}`;
    }
    if (r.clock >= WAIT && !passed) setPassed(true);

    const { ctx, w, h } = fit(canvas.current);
    const position = r.from + (r.to - r.from) * ease(Math.min(r.move, 1));
    const floor = h - 34;
    const box = Math.min(floor * 0.98, w * 0.6);
    const half = Math.min(w * 0.42, box * 1.02);
    // Far enough apart that the neighbours wait outside, clear of the curtains.
    const gap = half + box * 0.62 + 24;
    const [left, right] = [w / 2 - half, w / 2 + half];
    ctx.clearRect(0, 0, w, h);

    const visible = [];
    for (let i = Math.floor(position - w / gap / 2 - 1); i <= position + w / gap / 2 + 1; i += 1)
      visible.push([i, w / 2 + (position - i) * gap]);

    // Outside the scanner each product is a closed box.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, left, h);
    ctx.rect(right, 0, w - right, h);
    ctx.clip();
    for (const [i, x] of visible)
      drawBox(ctx, cargo[wrap(i)], x - box / 2, floor - box * 0.86, box);
    ctx.restore();

    // Inside it the beam passes over the box, and the product shows through wherever it has been.
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, 0, right - left, floor);
    ctx.clip();
    ctx.fillStyle = '#fdfffc';
    ctx.fillRect(left, 0, right - left, floor);
    const swept = still ? 1 : ease(Math.min(r.clock / SCAN, 1));
    for (const [i, x] of visible) {
      const seen = i === r.to ? swept : 1;
      const beam = x - box / 2 + box * seen;
      if (seen < 1) drawBox(ctx, cargo[wrap(i)], x - box / 2, floor - box * 0.86, box);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - box / 2 - 2, 0, beam - x + box / 2 + 4, floor);
      ctx.clip();
      ctx.fillStyle = '#fef8f1';
      ctx.fillRect(x - box / 2, floor - box * 0.86, box, box * 0.86);
      ctx.strokeStyle = '#ef7d0e66';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - box / 2, floor - box * 0.86, box, box * 0.86);
      ctx.drawImage(
        sprite(cargo[wrap(i)].kind, 720),
        x - box * 0.41,
        floor - box * 0.84,
        box * 0.82,
        box * 0.82,
      );
      ctx.restore();
      if (seen > 0 && seen < 1) {
        const glow = ctx.createLinearGradient(beam - box * 0.22, 0, beam, 0);
        glow.addColorStop(0, '#1d63b500');
        glow.addColorStop(1, '#1d63b555');
        ctx.fillStyle = glow;
        ctx.fillRect(beam - box * 0.22, 12, box * 0.22, floor - 12);
        ctx.fillStyle = '#1d63b5';
        ctx.fillRect(beam - 2, 12, 4, floor - 12);
      }
    }
    ctx.restore();

    // The belt and its rollers turn with the boxes.
    ctx.fillStyle = STEEL;
    ctx.fillRect(0, floor, w, 9);
    ctx.strokeStyle = STEEL;
    ctx.lineWidth = 2;
    for (let x = 14; x < w; x += 34) {
      ctx.beginPath();
      ctx.arc(x, floor + 21, 10, 0, 7);
      const turn = (position * gap) / 10;
      ctx.moveTo(x, floor + 21);
      ctx.lineTo(x + 10 * Math.cos(turn), floor + 21 + 10 * Math.sin(turn));
      ctx.stroke();
    }

    // The housing, with lead curtains. A passing box pushes them along, and they swing back behind it.
    ctx.fillStyle = STEEL;
    ctx.fillRect(left - 46, 0, right - left + 92, 14);
    const way = r.move < 1 ? Math.sign(r.to - r.from) : 0;
    [left, right].forEach((edge, e) => {
      for (let k = 0; k < 6; k += 1) {
        const strip = strips.current[e * 6 + k];
        const x = edge + (k - 2.5) * 13;
        const pushed = visible.some(([, c]) => Math.abs(c - x) < box / 2 + 6)
          ? way * box * 0.13
          : 0;
        for (let rest = still ? 0 : dt; rest > 0; rest -= 1 / 120) {
          strip.v += ((pushed - strip.x) * (70 + k * 6) - strip.v * 5) / 120;
          strip.x += strip.v / 120;
        }
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = k % 2 ? '#465660' : STEEL;
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(x, 10);
        ctx.quadraticCurveTo(x, floor * 0.5, x + strip.x, floor - 5 - Math.abs(strip.x) * 0.16);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });

    // Once the belt stops, the scanner marks what it found.
    const mark = Math.min(1, (r.clock - SCAN) / 0.4);
    if (r.move === 1 && mark > 0) {
      const m = box * (1.12 - 0.09 * mark);
      ctx.strokeStyle = '#d3152b';
      ctx.lineWidth = 3;
      ctx.globalAlpha = mark;
      ctx.strokeRect(w / 2 - m / 2, floor - box * 0.445 - m * 0.435, m, m * 0.87);
      ctx.font = '700 15px B612, sans-serif';
      const text = p.hazards[0] ?? 'Hazard not stated';
      const wide = ctx.measureText(text).width + 18;
      ctx.fillStyle = '#d3152b';
      ctx.fillRect(w / 2 - m / 2 - 1.5, floor - box * 0.445 - m * 0.435 - 12, wide, 26);
      ctx.fillStyle = '#fdfffc';
      ctx.fillText(text, w / 2 - m / 2 + 7.5, floor - box * 0.445 - m * 0.435 + 6);
      ctx.globalAlpha = 1;
    }
  });

  return (
    <div className="belt">
      <canvas
        ref={canvas}
        role="img"
        aria-label={`A baggage scanner with recalled products passing through. In the scanner: ${p.name}. The drawing shows the kind of product.`}
      />
      <div className="docket inner">
        <div className="item">
          <p className="name">{p.name}</p>
          <div className="controls">
            <Button label="Previous" variant="secondary" size="sm" onClick={() => go(-1)} />
            {!still && (
              <Button
                label={playing ? 'Pause' : 'Play'}
                variant="secondary"
                size="sm"
                onClick={() => setPlaying(!playing)}
              />
            )}
            <Button label="Next" variant="secondary" size="sm" onClick={() => go(1)} />
          </div>
        </div>
        <ul>
          {REGULATORS.map((c) => (
            <li
              key={c}
              ref={(node) => {
                days.current[c] = node;
              }}
              data-state="waiting"
            >
              <b aria-hidden="true">Day 0</b>
              <span>{PLACE[c]}</span>
              {p.lag[c] === undefined ? (
                <small>no matching notice found</small>
              ) : (
                <small>
                  <Out href={p.seen[c][1]}>recalled {date(p.seen[c][0])}</Out>
                </small>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
