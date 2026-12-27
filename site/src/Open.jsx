import { useDeferredValue, useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { TextInput } from '@astryxdesign/core/TextInput';
import { kindOf } from './drawings';
import { useUrlState } from './hooks';
import { Out } from './Out.jsx';
import { Scan } from './Scan.jsx';
import { PLACE, REGULATORS, SHORT, THE, date, open, summary } from './data';

const waiting = open.map((o) => ({ ...o, kind: kindOf(o.name, o.group) }));
const best = (item, target) =>
  target === 'any'
    ? Object.entries(item.next).sort((a, b) => b[1] - a[1])[0]
    : [target, item.next[target]];
const top = Math.max(...open.flatMap((o) => Object.values(o.next)));

export function Open() {
  const [target, setTarget] = useUrlState('next', 'any', REGULATORS);
  const [text, setText] = useUrlState('notice', '');
  const [all, setAll] = useState(false);
  const words = useDeferredValue(text).toLowerCase().trim();
  const rows = useMemo(
    () =>
      waiting
        .map((item) => ({ ...item, best: best(item, target) }))
        .filter(
          (item) =>
            item.best[1] !== undefined &&
            `${item.name} ${item.group}`.toLowerCase().includes(words),
        )
        .sort((a, b) => b.best[1] - a.best[1]),
    [target, words],
  );
  return (
    <section className="open inner" id="open">
      <header>
        <h2>Waiting at the border now</h2>
        <p>
          Notices from the 45 days to {date(summary.updated)}, ranked by the chance that another
          regulator follows within a year of the first notice. Even the likeliest is about{' '}
          {Math.round(top * 100)} in 100: most will never be followed.
        </p>
      </header>
      <div className="filters">
        <SegmentedControl
          value={target}
          onChange={(v) => {
            setTarget(v);
            setAll(false);
          }}
          label="Who might follow"
        >
          <SegmentedControlItem value="any" label="Anyone" />
          {REGULATORS.map((r) => (
            <SegmentedControlItem key={r} value={r} label={SHORT[r]} />
          ))}
        </SegmentedControl>
        <TextInput
          label="Filter these notices"
          value={text}
          onChange={setText}
          placeholder="Bicycle, battery, toys…"
          htmlName="notice"
          autoComplete="off"
          hasClear
        />
      </div>
      {rows.length ? (
        <ol>
          {rows.slice(0, all ? undefined : 12).map((o) => (
            <li key={o.url}>
              <Scan kind={o.kind} />
              <div>
                <Out href={o.url}>{o.name}</Out>
                <p>
                  {date(o.date)}, first in {THE[o.by]}
                </p>
              </div>
              <p className="chance">
                <b>{Math.max(1, Math.round(o.best[1] * 100))} in 100</b> {PLACE[o.best[0]]}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p>No open notice matches that. Clear the filter to see them all.</p>
      )}
      {!all && rows.length > 12 && (
        <Button
          label={`Show all ${rows.length}`}
          variant="secondary"
          onClick={() => setAll(true)}
        />
      )}
    </section>
  );
}
