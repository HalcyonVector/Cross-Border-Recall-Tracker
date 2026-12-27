import { memo } from 'react';
import { DRAWINGS, MATERIAL } from './drawings';

// The same drawing as SVG, for places where it stands still. Empty draws only a dashed outline.
export const Scan = memo(function Scan({ kind, empty, className }) {
  return (
    <svg
      className={`scan ${empty ? 'empty' : ''} ${className ?? ''}`}
      viewBox="0 0 200 200"
      aria-hidden="true"
    >
      {DRAWINGS[kind].map(([m, d, wire], i) =>
        wire ? (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={empty ? undefined : MATERIAL[m]}
            strokeWidth={empty ? undefined : wire}
            strokeOpacity=".72"
          />
        ) : (
          <g key={i}>
            {!empty && (
              <path
                d={d}
                fill={MATERIAL[m]}
                fillOpacity={m === 'k' ? 0.5 : 0.24}
                stroke={MATERIAL[m]}
                strokeWidth="7"
                strokeOpacity=".14"
              />
            )}
            <path
              d={d}
              fill="none"
              stroke={empty ? undefined : MATERIAL[m]}
              strokeWidth="1.5"
              strokeOpacity=".75"
            />
          </g>
        ),
      )}
    </svg>
  );
});
