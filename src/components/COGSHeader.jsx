import { formatCurrency, formatCurrencyFull } from '../utils/format';

export default function COGSHeader({ results }) {
  return (
    <header className="cogs-header">
      <div className="header-left">
        <h1>ODSP COGS Calculator Vibe 3</h1>
        <span className="version-badge">Vibe 3 · FY 2027</span>
      </div>
      <div className="header-total">
        <span className="total-label">FY27 Total COGS</span>
        <span className="total-value" title={formatCurrencyFull(results.fyTotal)}>
          {formatCurrency(results.fyTotal)}
        </span>
        <span className="monthly-sub">
          {formatCurrency(results.monthlyTotal)}/mo
        </span>
      </div>
    </header>
  );
}
