import { ViewTransition, startTransition, useDeferredValue, useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useUrlState, useWidth } from './hooks';
import { Out } from './Out.jsx';
import { Scan } from './Scan.jsx';
import { PLACE, REGULATORS, SHORT, after, date, linked, num, recent, summary } from './data';

const plain = (s) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const everywhere = recent.filter((p) => p.count === 4).sort((a, b) => b.last - a.last);
const order = (p) => REGULATORS.filter((r) => r in p.lag).sort((a, b) => p.lag[a] - p.lag[b]);

function Route({ p }) {
  const [ref, width] = useWidth(500);
  const x = (d) => 6 + (p.last ? d / p.last : 0) * (width - 12);
  return (
    <div className="route">
      <div className="line" ref={ref} aria-hidden="true">
        {order(p).map((r) => (
          <i
            key={r}
            style={{
              left: x(p.lag[r]),
              animationDelay: `${0.25 + 0.7 * (p.last ? p.lag[r] / p.last : 0)}s`,
            }}
          />
        ))}
      </div>
      <ol>
        {order(p).map((r) => (
          <li key={r}>
            <b>{after(p.lag[r])}</b>{' '}
            <Out href={p.seen[r][1]}>
              {PLACE[r]}, {date(p.seen[r][0])}
            </Out>
          </li>
        ))}
        {REGULATORS.filter((r) => !(r in p.lag)).map((r) => (
          <li key={r} className="none">
            <b>no matching notice</b> {PLACE[r]}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Lookup() {
  const [text, setText] = useUrlState('find', '');
  const [all, setAll] = useState(false);
  const [picked, setPicked] = useState(everywhere[0]);
  const query = plain(useDeferredValue(text));
  const found = useMemo(() => {
    if (!query) return everywhere;
    const words = query.split(' ');
    return linked
      .filter((p) => {
        const name = plain(p.name);
        return words.every((w) => name.includes(w));
      })
      .reverse();
  }, [query]);
  const limit = all ? 60 : 15;
  const pick = (p) => startTransition(() => setPicked(p));

  return (
    <section className="lookup inner" id="products">
      <header>
        <h2>Only {everywhere.length} products were recalled in all four markets</h2>
        <p>
          These are the {everywhere.length} since 2021, slowest first. Take one out of its tray, or
          search the {num(linked.length)} products matched since {summary.start.slice(0, 4)}.
        </p>
        <TextInput
          label="Find a product"
          type="search"
          value={text}
          onChange={(v) => {
            setText(v);
            setAll(false);
          }}
          placeholder="Try IKEA, stroller or power bank…"
          htmlName="find"
          autoComplete="off"
          startIcon="search"
          hasClear
          size="lg"
        />
      </header>
      <div className="desk">
        <div className="plate">
          <ViewTransition key={picked.id} name={`scan-${picked.id}`} share="lift" default="none">
            <div>
              <Scan kind={picked.kind} />
            </div>
          </ViewTransition>
          <span key={`beam-${picked.id}`} className="beam" aria-hidden="true" />
          <p className="tag">{picked.hazards.join(', ') || 'Hazard not stated'}</p>
        </div>
        <div aria-live="polite">
          <h3>{picked.name}</h3>
          <Route key={picked.id} p={picked} />
        </div>
      </div>
      <div className="trays">
        <p className="hidden" role="status">
          {query ? `${found.length} products found` : ''}
        </p>
        {found.length ? (
          <ul>
            {found.slice(0, limit).map((p) => (
              <li key={p.id}>
                <button type="button" aria-pressed={p === picked} onClick={() => pick(p)}>
                  <span className="tray">
                    {p === picked ? (
                      <Scan kind={p.kind} empty />
                    ) : (
                      <ViewTransition name={`scan-${p.id}`} share="lift" default="none">
                        <span>
                          <Scan kind={p.kind} />
                        </span>
                      </ViewTransition>
                    )}
                  </span>
                  <span className="label">{p.name}</span>
                  <small>
                    {order(p)
                      .map((r) => SHORT[r])
                      .join(', then ')}
                  </small>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>
            No matched product has that in its name. Products recalled in only one market are not in
            this list.
          </p>
        )}
        {found.length > limit && !all && (
          <Button
            label={`Show ${num(Math.min(found.length, 60) - limit)} more`}
            variant="secondary"
            onClick={() => setAll(true)}
          />
        )}
        {found.length > limit && all && (
          <p className="small">
            {num(found.length - limit)} more match. Add a word to narrow the search.
          </p>
        )}
      </div>
    </section>
  );
}
