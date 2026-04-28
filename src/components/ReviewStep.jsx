import { useState } from 'react';
import { formatCurrency, formatCurrencyFull } from '../utils/format';
import { exportJSON, exportCSV, exportExcel } from '../utils/export';

function BreakdownBar({ breakdown, fyTotal }) {
  const colors = [
    '#0078d4', // SPO API - blue
    '#005a9e', // SQL Compute - dark blue
    '#00b294', // Network - teal
    '#e3008c', // Storage - magenta
    '#8764b8', // SQL Storage - purple
    '#ff8c00', // TimerJobs - orange
    '#6b6b6b', // Other - gray
  ];

  const nonZero = breakdown.filter(b => b.monthly > 0);
  if (nonZero.length === 0) return null;

  return (
    <div className="breakdown-bar-container">
      <div className="breakdown-bar">
        {breakdown.map((item, i) => {
          const pct = fyTotal > 0 ? (item.monthly * 12 / fyTotal) * 100 : 0;
          if (pct < 0.5) return null;
          return (
            <div
              key={i}
              className="bar-segment"
              style={{ width: `${pct}%`, backgroundColor: colors[i] }}
              title={`${item.label}: ${formatCurrencyFull(item.monthly * 12)} (${pct.toFixed(1)}%)`}
            />
          );
        })}
      </div>
      <div className="breakdown-legend">
        {breakdown.map((item, i) => {
          if (item.monthly === 0) return null;
          return (
            <span key={i} className="legend-item">
              <span className="legend-dot" style={{ backgroundColor: colors[i] }} />
              {item.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export default function ReviewStep({ featureName, contacts, apis, results, inputs, onBack }) {
  const { breakdown, fyTotal, monthlyTotal, trace } = results;
  const [showDebug, setShowDebug] = useState(false);

  return (
    <div className="step-content review-step">
      <h2>COGS Summary</h2>

      {featureName && (
        <div className="review-feature">
          <strong>{featureName}</strong>
          {contacts && <span className="review-contacts"> · {contacts}</span>}
        </div>
      )}

      <div className="total-card">
        <div className="total-card-row">
          <span className="total-card-label">FY27 Annual COGS</span>
          <span className="total-card-value">{formatCurrencyFull(fyTotal)}</span>
        </div>
        <div className="total-card-row sub">
          <span className="total-card-label">Monthly COGS</span>
          <span className="total-card-value">{formatCurrencyFull(monthlyTotal)}</span>
        </div>
      </div>

      <BreakdownBar breakdown={breakdown} fyTotal={fyTotal} />

      <table className="breakdown-table">
        <thead>
          <tr>
            <th>Cost Category</th>
            <th>Monthly</th>
            <th>FY27 Annual</th>
            <th>% of Total</th>
          </tr>
        </thead>
        <tbody>
          {breakdown.map((item, i) => {
            const annual = item.monthly * 12;
            const pct = fyTotal > 0 ? (annual / fyTotal) * 100 : 0;
            return (
              <tr key={i} className={item.monthly === 0 ? 'zero-row' : ''}>
                <td>{item.label}</td>
                <td>{formatCurrencyFull(item.monthly)}</td>
                <td>{formatCurrencyFull(annual)}</td>
                <td>{pct.toFixed(1)}%</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td><strong>Total</strong></td>
            <td><strong>{formatCurrencyFull(monthlyTotal)}</strong></td>
            <td><strong>{formatCurrencyFull(fyTotal)}</strong></td>
            <td><strong>100%</strong></td>
          </tr>
        </tfoot>
      </table>

      {apis.length > 0 && (
        <>
          <h3>API Details ({apis.length})</h3>
          <table className="breakdown-table api-detail-table">
            <thead>
              <tr>
                <th>API</th>
                <th>Peak RPS</th>
                <th>CPU ms/req</th>
                <th>SQL CPU ms/req</th>
              </tr>
            </thead>
            <tbody>
              {apis.map((api, i) => (
                <tr key={i}>
                  <td title={api.name}>{api.name}</td>
                  <td>{api.rps}</td>
                  <td>{api.meta?.avgCpuDurationMs?.toFixed(1) ?? '—'}</td>
                  <td>{api.meta?.avgSqlCpuMsPerRequest?.toFixed(2) ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <div className="debug-section">
        <button
          className="btn-debug-toggle"
          onClick={() => setShowDebug(v => !v)}
        >
          {showDebug ? '▼' : '▶'} Verbose / Debug Calculations
        </button>
        {showDebug && trace && trace.length > 0 && (
          <div className="debug-trace">
            {trace.map((section, si) => (
              <div key={si} className="trace-section">
                <h4 className="trace-section-title">{section.section}</h4>
                {section.lines.map((line, li) => (
                  <div key={li} className={`trace-line ${line.isTotal ? 'trace-total' : ''} ${line.isCost ? 'trace-cost' : ''}`}>
                    <span className="trace-formula">{line.formula}</span>
                    <span className="trace-result">
                      {line.isCost ? formatCurrencyFull(line.result) : (typeof line.result === 'number' ? line.result.toLocaleString('en-US', { maximumFractionDigits: 6 }) : line.result)}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
        {showDebug && (!trace || trace.length === 0) && (
          <div className="debug-trace">
            <p className="trace-empty">No calculations to show — enter some values first.</p>
          </div>
        )}
      </div>

      <div className="export-section">
        <h3>Export</h3>
        <div className="export-buttons">
          <button
            className="btn-export"
            onClick={() => exportJSON(featureName, contacts, apis, results)}
          >
            📄 JSON
          </button>
          <button
            className="btn-export"
            onClick={() => exportCSV(featureName, contacts, apis, results)}
          >
            📊 CSV
          </button>
          <button
            className="btn-export"
            onClick={() => exportExcel(featureName, contacts, apis, results, inputs)}
          >
            📗 Excel
          </button>
        </div>
      </div>

      <div className="step-actions">
        <button className="btn-secondary" onClick={onBack}>← Back to Edit</button>
      </div>
    </div>
  );
}
