import { useEffect } from 'react';
import { Theme } from '@astryxdesign/core/theme';
import { scannerTheme } from './themes/scanner.js';
import { Belt } from './Belt.jsx';
import { Crossings } from './Crossings.jsx';
import { Lookup } from './Lookup.jsx';
import { Gaps } from './Gaps.jsx';
import { Open } from './Open.jsx';
import { Trust } from './Trust.jsx';
import { Footer } from './Footer.jsx';

export function Page() {
  // The sections do not exist yet when the browser looks for the one named in the address.
  useEffect(() => {
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }, []);
  return (
    <Theme theme={scannerTheme} mode="light">
      <a className="skip" href="#crossings">
        Skip the animation
      </a>
      <header className="top">
        <nav className="inner" aria-label="Sections">
          <strong>Cross-Border Recall Tracker</strong>
          <a href="#crossings">Crossings</a>
          <a href="#products">Products</a>
          <a href="#sold">Known gaps</a>
          <a href="#open">Waiting</a>
          <a href="#checks">Checks</a>
        </nav>
        <div className="inner opening">
          <h1>A recall stops at the border. The product may not.</h1>
          <p>
            {
              'Real products recalled in more than one market, scanned in turn. Count the days until the other countries acted. Drawings show the kind of product, not the actual item.'
            }
          </p>
        </div>
        <Belt />
      </header>
      <main>
        <Crossings />
        <Lookup />
        <Gaps />
        <Open />
        <Trust />
      </main>
      <Footer />
    </Theme>
  );
}
