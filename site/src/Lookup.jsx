import { useDeferredValue, useMemo, useState } from 'react';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useUrlState, useWidth } from './hooks';
import { Out } from './Out.jsx';
import { REGULATORS, PLACE, after, date, linked, num, recent } from './data';

// Days on a scale that gives the first weeks room and still reaches several years.
const place = (day) => Math.log1p(day / 10) / Math.log1p(1826 / 10);
const MARKS = [[7, '1 week'], [30, '1 month'], [91, '3 months'], [365, '1 year'], [1096, '3 years']];
const plain = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ');

function Row({ p, width }) {
  const x = (d) => 14 + place(d) * (width - 40);
  // Regulators that acted within a few pixels of each other share one tag.
  const stops = [];
  for (const r of REGULATORS.filter((k) => k in p.lag).sort((a, b) => p.lag[a] - p.lag[b])) {
    const last = stops.at(-1);
    if (last && x(p.lag[r]) - x(last.day) < 26 * last.who.length) last.who.push(r);
    else stops.push({ day: p.lag[r], who: [r] });
  }
  return (
    <li>
      <p className="what">{p.name}</p>
      <div className="when" style={{ '--reach': `${x(p.last)}px` }}>
        {stops.map((s) => (
          <span key={s.day + s.who[0]} style={{ left: x(s.day) - 14 }}>
            {s.who.map((r) => (
              <Out key={r} href={p.seen[r][1]} className={p.lag[r] > 7 ? 'tag slow' : 'tag'}>
                <span aria-hidden="true">{r}</span>
                <span className="tip">{PLACE[r]}: {date(p.seen[r][0])}, {after(p.lag[r])}</span>
              </Out>
            ))}
          </span>
        ))}
      </div>
    </li>
  );
}

export function Lookup() {
  const [text, setText] = useUrlState('find', '');
  const [all, setAll] = useState(false);
  const query = plain(useDeferredValue(text)).trim();
  const [ref, width] = useWidth(700);
  const everywhere = useMemo(() => recent.filter((p) => p.count === 4).sort((a, b) => b.last - a.last), []);
  const found = useMemo(() => {
    if (!query) return everywhere;
    const words = query.split(' ');
    return linked.filter((p) => { const name = plain(p.name); return words.every((w) => name.includes(w)); }).reverse();
  }, [query, everywhere]);
  const limit = all ? 60 : 12;

  return (
    <section className="lookup" id="products">
      <div className="inner">
        <header>
          <h2>Only {everywhere.length} products reached all four</h2>
          <p>Since 2021, {num(recent.length)} products have been recalled in at least two of these markets. These {everywhere.length} were recalled in every one, slowest first. Search to follow any of the {num(linked.length)} matched since 2011.</p>
          <TextInput label="Find a product" type="search" value={text} onChange={(v) => { setText(v); setAll(false); }} placeholder="Try IKEA, stroller or power bank…" htmlName="find" autoComplete="off" startIcon="search" hasClear size="lg" />
        </header>
        <div className="routes">
          <div className="scale" ref={ref} aria-hidden="true">
            <span style={{ left: 0 }}>day 0</span>
            {MARKS.filter(([d]) => width > 560 || d !== 7 && d !== 91).map(([d, t]) => <span key={d} style={{ left: 14 + place(d) * (width - 40) }}>{t}</span>)}
          </div>
          <p className="hidden" role="status">{query ? `${found.length} products found` : ''}</p>
          {found.length ? <ul>{found.slice(0, limit).map((p) => <Row key={p.name + p.start} p={p} width={width} />)}</ul>
            : <p className="empty">No matched product has that in its name. A product recalled in only one market is not in this list.</p>}
          {found.length > limit && <button type="button" className="more" onClick={() => setAll(true)}>{all ? `${num(found.length - limit)} more. Add a word to narrow the search` : `Show ${num(Math.min(found.length, 60) - limit)} more`}</button>}
        </div>
      </div>
    </section>
  );
}
