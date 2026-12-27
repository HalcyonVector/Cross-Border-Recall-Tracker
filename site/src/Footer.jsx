import { Out } from './Out.jsx';
import { date, num, summary } from './data';

const REPO = 'https://github.com/HalcyonVector/Cross-Border-Recall-Tracker';
const { notices } = summary;

export const Footer = () => (
  <footer>
    <div className="inner">
      <div className="cols">
        <section>
          <h2>About</h2>
          <p>
            Follows consumer product recalls across four regulators to see who acts first and how
            long the others take.
          </p>
          <p>
            An independent student project, not safety advice, and not run by any regulator. A
            missing match does not prove that a product is on sale or that a regulator failed. Check
            the official notice before you act.
          </p>
          <p>
            <Out href={REPO}>Source code</Out>
          </p>
        </section>
        <section>
          <h2>Data</h2>
          <ul>
            <li>
              <Out href="https://www.cpsc.gov/Recalls/CPSC-Recalls-Application-Program-Interface-API-Information">
                US Consumer Product Safety Commission
              </Out>
              : {num(notices.US)} recalls
            </li>
            <li>
              <Out href="https://recalls-rappels.canada.ca/en">
                Health Canada recalls and safety alerts
              </Out>
              : {num(notices.CA)} consumer product notices
            </li>
            <li>
              <Out href="https://ec.europa.eu/safety-gate-alerts/screen/webReport">
                EU Safety Gate
              </Out>
              : {num(notices.EU)} weekly report alerts
            </li>
            <li>
              <Out href="https://www.gov.uk/product-safety-alerts-reports-recalls">
                UK Office for Product Safety and Standards
              </Out>
              : {num(notices.UK)} notices
            </li>
          </ul>
          <p>Updated {date(summary.updated)}. Vehicles, food and medicines are not included.</p>
        </section>
        <section>
          <h2>References</h2>
          <ul>
            <li>
              <Out href="https://doi.org/10.1080/01621459.1969.10501049">
                Fellegi and Sunter (1969)
              </Out>
              , a theory for record linkage
            </li>
            <li>
              <Out href="https://doi.org/10.1080/01621459.1958.10501452">
                Kaplan and Meier (1958)
              </Out>
              , shares from cases still open
            </li>
            <li>
              <Out href="https://doi.org/10.1080/01621459.1927.10502953">Wilson (1927)</Out>,
              intervals for a share
            </li>
            <li>
              <Out href="https://eur-lex.europa.eu/eli/reg/2023/988/oj">
                Regulation (EU) 2023/988
              </Out>{' '}
              on general product safety
            </li>
          </ul>
        </section>
      </div>
      <p className="bar">
        <span>
          Built by <b>Sagnik</b>
        </span>
        <Out href="https://github.com/HalcyonVector">GitHub @HalcyonVector</Out>
        <Out href={REPO}>Repository</Out>
        <Out href={`${REPO}/blob/main/LICENSE`}>MIT License</Out>
      </p>
    </div>
  </footer>
);
