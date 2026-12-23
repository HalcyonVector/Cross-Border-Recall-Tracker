import { Theme } from '@astryxdesign/core/theme';
import { ticketTheme } from './themes/ticket.js';
import { Barcode } from './Barcode.jsx';
import { Lookup } from './Lookup.jsx';
import { Lags } from './Lags.jsx';
import { Stated } from './Stated.jsx';
import { Follow } from './Follow.jsx';
import { Open } from './Open.jsx';
import { Trust } from './Trust.jsx';
import { Footer } from './Footer.jsx';

export const Page = () => (
  <Theme theme={ticketTheme} mode="light">
    <a className="skip" href="#products">Skip to the products</a>
    <header className="hero">
      <div className="inner">
        <nav aria-label="Sections">
          <strong>Cross-Border Recall Tracker</strong>
          <a href="#products">Products</a><a href="#first">Who is first</a><a href="#sold">Known gaps</a><a href="#follow">Who follows</a><a href="#open">Open now</a><a href="#checks">Checks</a>
        </nav>
        <h1>Recalled here today. There, when?</h1>
        <p className="lede">The same products, matched across four recall regulators.</p>
        <Barcode />
      </div>
    </header>
    <main>
      <Lookup />
      <Lags />
      <Theme theme={ticketTheme} mode="dark"><Stated /></Theme>
      <Follow />
      <Open />
      <Trust />
    </main>
    <Footer />
  </Theme>
);
