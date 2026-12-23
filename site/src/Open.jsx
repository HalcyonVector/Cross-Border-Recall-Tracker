import { useDeferredValue, useMemo, useState } from 'react';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useUrlState } from './hooks';
import { Out } from './Out.jsx';
import { PLACE, REGULATORS, SHORT, THE, date, open, summary } from './data';

const best = (item, target) => (target === 'any' ? Object.entries(item.next).sort((a, b) => b[1] - a[1])[0] : [target, item.next[target]]);

export function Open() {
  const [target, setTarget] = useUrlState('next', 'any', REGULATORS);
  const [text, setText] = useUrlState('notice', '');
  const [all, setAll] = useState(false);
  const words = useDeferredValue(text).toLowerCase().trim();
  const rows = useMemo(() => open
    .map((item) => ({ ...item, best: best(item, target) }))
    .filter((item) => item.best[1] !== undefined && `${item.name} ${item.group}`.toLowerCase().includes(words))
    .sort((a, b) => b.best[1] - a.best[1]), [target, words]);
  const top = Math.max(...open.flatMap((o) => Object.values(o.next)));
  return (
    <section className="open" id="open">
      <div className="inner">
        <header>
          <h2>Recalled in one place, open everywhere else</h2>
          <p>Notices from the 45 days to {date(summary.updated)}, ranked by the chance that another regulator follows within a year of the first notice. Even the likeliest here is about {Math.round(top * 100)} in 100.</p>
          <div className="filters">
            <SegmentedControl value={target} onChange={(v) => { setTarget(v); setAll(false); }} label="Who might follow">
              <SegmentedControlItem value="any" label="Anyone" />
              {REGULATORS.map((r) => <SegmentedControlItem key={r} value={r} label={SHORT[r]} />)}
            </SegmentedControl>
            <TextInput label="Filter these notices" value={text} onChange={setText} placeholder="Bicycle, battery, toys…" htmlName="notice" autoComplete="off" hasClear />
          </div>
        </header>
        <div className="receipt">
          {rows.length ? (
            <ol>
              {rows.slice(0, all ? 150 : 14).map((o) => (
                <li key={o.url}>
                  <Out href={o.url}>{o.name}</Out>
                  <span className="chance"><b>{Math.max(1, Math.round(o.best[1] * 100))}</b> in 100</span>
                  <span className="meta">{date(o.date)}, first in {THE[o.by]}. Next: {PLACE[o.best[0]]}</span>
                </li>
              ))}
            </ol>
          ) : <p className="empty">No open notice matches that. Clear the filter to see them all.</p>}
          {!all && rows.length > 14 && <button type="button" className="more" onClick={() => setAll(true)}>Show all {rows.length}</button>}
        </div>
      </div>
    </section>
  );
}
