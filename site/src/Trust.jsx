import { useWidth } from './hooks';
import { num, summary } from './data';

const { matching, model } = summary;
const NAME = {
  'US-CA': 'US and Canada',
  'US-UK': 'US and UK',
  'CA-UK': 'Canada and UK',
  'CA-EU': 'Canada and EU',
  'EU-UK': 'EU and UK',
  'US-EU': 'US and EU',
};

function Calibration() {
  const [ref, width] = useWidth(420);
  const { bins } = model.horizons[90];
  const size = Math.min(width, 440);
  const max = 0.2;
  const x = (v) => 44 + (v / max) * (size - 60);
  const y = (v) => size * 0.8 - 34 - (v / max) * (size * 0.8 - 50);
  return (
    <figure ref={ref} className="calibration">
      <svg
        width={size}
        height={size * 0.8}
        role="img"
        aria-label={`Predicted and actual follow-up shares. ${bins.map((b) => `Predicted ${(b.predicted * 100).toFixed(1)}%, actual ${(b.actual * 100).toFixed(1)}%`).join('. ')}`}
      >
        <line className="perfect" x1={x(0)} y1={y(0)} x2={x(max)} y2={y(max)} />
        {[0, 0.05, 0.1, 0.15, 0.2].map((v) => (
          <g key={v}>
            <text x={x(v)} y={size * 0.8 - 14} textAnchor="middle">
              {v * 100}%
            </text>
            <text x="36" y={y(v) + 5} textAnchor="end">
              {v * 100}%
            </text>
          </g>
        ))}
        {bins.map((b) => (
          <circle key={b.n} cx={x(b.predicted)} cy={y(b.actual)} r="7">
            <title>{`${num(b.n)} cases: predicted ${(b.predicted * 100).toFixed(1)}%, actual ${(b.actual * 100).toFixed(1)}%`}</title>
          </circle>
        ))}
      </svg>
      <figcaption>
        Predicted chance (across) and what happened within 90 days (up), for{' '}
        {num(model.horizons[90].n)} cases from 2025 on, grouped by rank. On the line is perfect.
      </figcaption>
    </figure>
  );
}

export function Trust() {
  const { read, units } = matching;
  const h = model.horizons[90];
  const share = (u) => Math.round((u.agree / u.n) * 100);
  return (
    <section className="trust inner" id="checks">
      <h2>How far to trust the scanner</h2>
      <div className="check">
        <h3>The matches</h3>
        <p>
          A model links notices by barcode, model number, name, brand and hazard. It never sees
          dates or units sold. It learned from {num(matching.declared)} pairs that US and Canadian
          notices link themselves, and finds {Math.round(matching.recall * 100)}% of those when they
          are hidden from it.
        </p>
        <p>
          {read.all.n} of its other links were then read side by side. {read.all.same} were the same
          product, {read.all.related} were close relatives and{' '}
          {read.all.n - read.all.same - read.all.related} were wrong.
        </p>
        <table>
          <caption>Same product, out of 40 links read per pair</caption>
          <tbody>
            {Object.entries(NAME).map(([k, name]) => (
              <tr key={k}>
                <th scope="row">{name}</th>
                <td className="tally" aria-hidden="true">
                  {Array.from({ length: read[k].n }, (_, i) => (
                    <i key={i} className={i < read[k].same ? '' : 'miss'} />
                  ))}
                </td>
                <td>{read[k].same}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Of {read.near.n} pairs that just missed the cut-off, {read.near.same} were the same
          product after all. So “no matching notice found” sometimes means the match was missed.
        </p>
      </div>
      <div className="check">
        <h3>An outside check</h3>
        <p>
          Units sold were kept from the model. If its links are right, the US and Canadian notices
          should give similar counts.
        </p>
        <dl className="agree">
          <div>
            <dt>Linked by the regulators</dt>
            <dd>{share(units.declared)}% agree</dd>
          </div>
          <div>
            <dt>Linked by the model</dt>
            <dd>{share(units.matched)}% agree</dd>
          </div>
          <div>
            <dt>Paired at random</dt>
            <dd>{share(units.random)}% agree</dd>
          </div>
        </dl>
        <p className="small">
          {num(units.declared.n)}, {num(units.matched.n)} and {num(units.random.n)} pairs. Counts
          within 10% agree.
        </p>
      </div>
      <div className="check">
        <h3>The chances</h3>
        <p>
          The chances are honest but not sharp. The model was tested on products first recalled from
          2025 on, using only what was known before. It expected {Math.round(h.expected)} follow-ups
          within 90 days and there were {h.followed}.
        </p>
        <Calibration />
        <p>
          Knowing only which regulator went first ranks cases almost as well (AUC{' '}
          {h.auc_baseline.toFixed(3)}, against {h.auc.toFixed(3)} for the model). Brand, hazard and
          origin add little.
        </p>
      </div>
    </section>
  );
}
