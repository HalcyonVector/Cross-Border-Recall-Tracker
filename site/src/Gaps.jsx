import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { kindOf } from './drawings';
import { useUrlState } from './hooks';
import { Out } from './Out.jsx';
import { Scan } from './Scan.jsx';
import { date, num, summary } from './data';

const VIEW = {
  'US>CA': { home: 'US', other: 'Canadian', sold: 'Canada' },
  'CA>US': { home: 'Canadian', other: 'US', sold: 'the US' },
};

export function Gaps() {
  const [way, setWay] = useUrlState('way', 'US>CA', Object.keys(VIEW));
  const [all, setAll] = useState(false);
  const s = summary.stated[way];
  const v = VIEW[way];
  return (
    <section className="gaps inner" id="sold">
      <header>
        <h2>{s.missing.length} products were declared, with no matching notice</h2>
        <div>
          <p>
            US and Canadian notices often state how many units were sold across the border. Only
            then can a missing notice be called a gap. Of {num(s.n)} {v.home} notices that give a
            figure for {v.sold}, {num(s.found)} have a {v.other} one too:{' '}
            {(s.share * 100).toFixed(1)}%.
          </p>
          <p className="small">
            Most are joint recalls, so a high share is expected. For the rest, buyers may have been
            told directly, or another agency may be responsible.
          </p>
          <SegmentedControl
            value={way}
            onChange={(next) => {
              setWay(next);
              setAll(false);
            }}
            label="Direction"
          >
            <SegmentedControlItem value="US>CA" label="US to Canada" />
            <SegmentedControlItem value="CA>US" label="Canada to US" />
          </SegmentedControl>
        </div>
      </header>
      <ul>
        {s.missing.slice(0, all ? undefined : 9).map((m) => {
          const kind = kindOf(m.name, '');
          return (
            <li key={m.url}>
              <div className="twins">
                <Scan kind={kind} />
                <Scan kind={kind} empty />
              </div>
              <Out href={m.url}>{m.name}</Out>
              <p>
                {num(m.sold)} sold in {v.sold}, {date(m.date)}
              </p>
            </li>
          );
        })}
      </ul>
      {!all && s.missing.length > 9 && (
        <Button
          label={`Show all ${s.missing.length}`}
          variant="secondary"
          onClick={() => setAll(true)}
        />
      )}
    </section>
  );
}
