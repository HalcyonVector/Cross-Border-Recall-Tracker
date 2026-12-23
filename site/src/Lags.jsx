import { useMemo, useState } from 'react';
import { useWidth } from './hooks';
import { SHORT, THE, num, recent, summary } from './data';

const LIMIT = 1100;
const scale = (d) => Math.sign(d) * Math.log1p(Math.abs(d) / 12) / Math.log1p(LIMIT / 12);
const MARKS = [[30, '1 month'], [182, '6 months'], [730, '2 years']];

function Strip({ pair, width }) {
  const { a, b } = pair;
  const [near, setNear] = useState(null);
  const height = 74;
  const x = (d) => width / 2 + scale(Math.max(-LIMIT, Math.min(LIMIT, d))) * (width / 2 - 4);
  const marks = useMemo(() => {
    const all = recent
      .filter((p) => a in p.lag && b in p.lag && !(p.group === 'Cosmetics' && (a === 'US' || b === 'US')))
      .map((p) => ({ name: p.name, d: p.lag[a] - p.lag[b] }))
      .sort((m, k) => m.d - k.d);
    // Hundreds share a day, so those in the same week are spread evenly over the week's band.
    const week = all.filter((m) => Math.abs(m.d) <= 7);
    week.forEach((m, i) => { m.even = -7 + (14 * (i + 0.5)) / week.length; });
    return all;
  }, [a, b]);
  const at = (m) => x(m.even ?? m.d);
  const find = (e) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    const best = marks.reduce((m, k) => (Math.abs(at(k) - px) < Math.abs(at(m) - px) ? k : m));
    setNear(Math.abs(at(best) - px) < 14 ? best : null);
  };
  const said = near && (Math.abs(near.d) <= 7 ? 'within a week of each other' : `${SHORT[near.d > 0 ? a : b]} ${num(Math.abs(near.d))} days after ${THE[near.d > 0 ? b : a]}`);
  return (
    <div className="strip">
      <p className="side left"><b>{pair.a_first}</b> {SHORT[a]} first{pair.median_after_a && <small>{SHORT[b]} then took {pair.median_after_a} days, at the median</small>}</p>
      <div className="lanes" onPointerMove={find} onPointerLeave={() => setNear(null)}>
        <svg width={width} height={height} role="img" aria-label={`${SHORT[a]} and ${SHORT[b]}: ${pair.n} shared products. ${SHORT[a]} first ${pair.a_first}, same week ${pair.same_week}, ${SHORT[b]} first ${pair.b_first}.`}>
          <rect className="week" x={x(-7)} y="0" width={x(7) - x(-7)} height={height} />
          {marks.map((m, i) => <line key={i} x1={at(m)} x2={at(m)} y1="8" y2={height - 8} className={Math.abs(m.d) > 7 ? 'late' : 'ink'} />)}
          {near && <line className="near" x1={at(near)} x2={at(near)} y1="0" y2={height} />}
        </svg>
        {near && <p className="float" style={at(near) > width / 2 ? { right: width - at(near) + 8 } : { left: at(near) + 8 }}><b>{near.name}</b> {said}</p>}
      </div>
      <p className="side right"><b>{pair.b_first}</b> {SHORT[b]} first{pair.median_after_b && <small>{SHORT[a]} then took {pair.median_after_b} days, at the median</small>}</p>
      <p className="mid">{pair.same_week} in the same week</p>
    </div>
  );
}

export function Lags() {
  const [ref, width] = useWidth(700);
  const pair = (a, b) => summary.lags.find((l) => l.a === a && l.b === b);
  const north = pair('US', 'CA');
  const channel = pair('EU', 'UK');
  const x = (d) => width / 2 + scale(d) * (width / 2 - 4);
  return (
    <section className="lags" id="first">
      <div className="inner">
        <header>
          <h2>The US and Canada act together. The rest do not.</h2>
          <p>{num(north.same_week)} of the {num(north.n)} products recalled in both the US and Canada since 2021 came out in the same week. Between the EU and the UK it is {channel.same_week} of {channel.n}, and the UK was first {channel.b_first} times to the EU’s {channel.a_first}.</p>
        </header>
        <div className="strips">
          {summary.lags.map((l) => <Strip key={l.a + l.b} pair={l} width={width} />)}
          <div className="strip axis" aria-hidden="true">
            <div className="lanes" ref={ref}>
              {MARKS.flatMap(([d, t]) => [-d, d].map((v) => <span key={v} style={{ left: x(v) }}>{t}</span>))}
              <span style={{ left: width / 2 }}>same day</span>
            </div>
          </div>
        </div>
        <p className="note">Each line is one product. On the left, the regulator named there acted first, and distance from the centre is how long the other took. Products in the yellow week are spread evenly so they can be seen. Cosmetics are left out of the US pairs, because the US product safety commission does not cover them.</p>
      </div>
    </section>
  );
}
