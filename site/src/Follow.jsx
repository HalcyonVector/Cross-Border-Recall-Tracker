import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { useUrlState } from './hooks';
import { PLACE, REGULATORS, SHORT, THE, num, pct, summary } from './data';

export function Follow() {
  const [days, setDays] = useUrlState('within', '365', ['30', '90']);
  const cell = (a, b) => summary.follow.find((f) => f.a === a && f.b === b);
  const year = (a, b) => pct(cell(a, b).within[365]);
  return (
    <section className="follow" id="follow">
      <div className="inner">
        <header>
          <h2>Few recalls cross the Atlantic</h2>
          <p>Within a year of a US recall, {year('US', 'CA')} of products have a Canadian notice, {year('US', 'UK')} a British one and {year('US', 'EU')} an EU one. Many were never sold abroad, and the notices rarely say, so these are shares of recalls, not of failures.</p>
          <SegmentedControl value={days} onChange={setDays} label="Time since the first notice">
            <SegmentedControlItem value="30" label="30 days" />
            <SegmentedControlItem value="90" label="90 days" />
            <SegmentedControlItem value="365" label="1 year" />
          </SegmentedControl>
        </header>
        <table>
          <caption>Share of products with a matching notice {days === '365' ? 'within a year' : `within ${days} days`}, since 2021. Figures are sized by share.</caption>
          <thead><tr><td /><th colSpan="4" scope="colgroup">and then recalled in</th></tr>
            <tr><th scope="col">First recalled in</th>{REGULATORS.map((b) => <th key={b} scope="col">{SHORT[b]}</th>)}</tr></thead>
          <tbody>
            {REGULATORS.map((a) => (
              <tr key={a}>
                <th scope="row"><span className="wide">{PLACE[a]}</span><span className="narrow">{a}</span><small>{num(Math.max(...REGULATORS.filter((b) => b !== a).map((b) => cell(a, b).led)))} products</small></th>
                {REGULATORS.map((b) => {
                  if (a === b) return <td key={b} className="self"><span className="hidden">not applicable</span></td>;
                  const c = cell(a, b);
                  const share = c.within[days];
                  return (
                    <td key={b} style={{ '--share': Math.sqrt(share / 0.35) }} title={`${num(c.led)} products first recalled in ${THE[a]}. ${pct(share)} had a matching notice in ${THE[b]} ${days === '365' ? 'within a year' : `within ${days} days`}.`}>
                      {pct(share)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="note">Joint notices count for both countries. Products with an open case count for the time they have been watched (Kaplan-Meier). US cells leave out cosmetics. Matching misses some links, most of all between the EU and the UK, so read these as low estimates.</p>
      </div>
    </section>
  );
}
