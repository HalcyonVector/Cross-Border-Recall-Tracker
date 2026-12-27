// Every link on the page leaves it, so each opens in a new tab and says so to screen readers.
export const Out = ({ href, children, className }) => (
  <a href={href} target="_blank" rel="noreferrer" className={className}>
    {children}
    <span className="hidden"> (opens in a new tab)</span>
  </a>
);
