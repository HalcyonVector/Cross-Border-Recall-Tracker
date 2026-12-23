import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { useUrlState } from './hooks';
import { Out } from './Out.jsx';
import { date, num, summary } from './data';

const VIEW = {
  'US>CA': { home: 'US', other: 'Canadian', sold: 'Canada' },
  'CA>US': { home: 'Canadian', other: 'US', sold: 'the US' },
};

// One line per notice, one row per year. Missing ones sit at the right end, in red.
function Year({ year, found, total }) {
  const step = 100 / 104;
  return (
    <div className="year">
      <span>{year}</span>
      <svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => <rect key={i} x={i * step * 0.98} width={step * 0.62} height="10" className={i < found ? 'has' : 'gone'} />)}
      </svg>
      <span>{total - found ? `${total - found} missing` : ''}<i className="hidden">{found} of {total} found</i></span>
    </div>
  );
}

export function Stated() {
  const [way, setWay] = useUrlState('way', 'US>CA', Object.keys(VIEW));
  const s = summary.stated[way];
  const v = VIEW[way];
  return (
    <section className="stated" id="sold">
      <div className="inner">
        <header>
          <h2><b>{Math.round(s.share * 100)}%</b> of the time, a notice that names the neighbour has a twin there</h2>
          <p>US and Canadian notices often say how many units were sold across the border. Only then can a missing notice be called a gap. Of {num(s.n)} {v.home} notices that give a figure for {v.sold}, {num(s.found)} have a {v.other} counterpart.</p>
          <SegmentedControl value={way} onChange={setWay} label="Direction">
            <SegmentedControlItem value="US>CA" label="US to Canada" />
            <SegmentedControlItem value="CA>US" label="Canada to US" />
          </SegmentedControl>
        </header>
        <div className="years">
          {Object.entries(s.years).map(([y, [found, total]]) => <Year key={y} year={y} found={found} total={total} />)}
          <p className="note">Each line is one notice. Most are joint recalls, announced together, so a high share is expected. It shows that the joint system works, not that nothing is missed when a notice stays silent about the neighbour.</p>
        </div>
        <div className="missing">
          <h3>The {s.missing.length} with no {v.other} notice found</h3>
          <ol tabIndex="0" aria-label="Notices with no counterpart found">
            {s.missing.map((m) => (
              <li key={m.url}><Out href={m.url}>{m.name}</Out><span>{num(m.sold)} sold in {v.sold}</span><time dateTime={m.date}>{date(m.date)}</time></li>
            ))}
          </ol>
          <p className="note">The company may have told buyers directly, or another agency may be responsible, such as transport regulators for some off-road vehicles.</p>
        </div>
      </div>
    </section>
  );
}
