import { useState, useRef, useEffect, useMemo } from 'react';
import apiData from '../data/apis.json';

function ApiSearch({ onSelect, excludeNames }) {
  const [query, setQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const inputRef = useRef(null);
  const dropdownRef = useRef(null);

  const results = useMemo(() => {
    if (!query || query.length < 2) return [];
    const q = query.toLowerCase();
    return apiData
      .filter(a => a.name.toLowerCase().includes(q) && !excludeNames.has(a.name))
      .slice(0, 50);
  }, [query, excludeNames]);

  useEffect(() => { setHighlightIdx(0); }, [results]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target) &&
          inputRef.current && !inputRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function handleSelect(api) {
    onSelect(api);
    setQuery('');
    setShowDropdown(false);
    inputRef.current?.focus();
  }

  function handleKeyDown(e) {
    if (!showDropdown || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx(i => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx(i => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && results[highlightIdx]) {
      e.preventDefault();
      handleSelect(results[highlightIdx]);
    } else if (e.key === 'Escape') {
      setShowDropdown(false);
    }
  }

  return (
    <div className="api-search">
      <input
        ref={inputRef}
        type="text"
        placeholder="Search APIs... (type at least 2 characters)"
        value={query}
        onChange={e => { setQuery(e.target.value); setShowDropdown(true); }}
        onFocus={() => query.length >= 2 && setShowDropdown(true)}
        onKeyDown={handleKeyDown}
      />
      {showDropdown && results.length > 0 && (
        <div className="api-dropdown" ref={dropdownRef}>
          {results.map((api, i) => (
            <div
              key={api.name}
              className={`api-option ${i === highlightIdx ? 'highlighted' : ''}`}
              onClick={() => handleSelect(api)}
              onMouseEnter={() => setHighlightIdx(i)}
            >
              <span className="api-name">{api.name}</span>
              <span className="api-meta">
                CPU: {api.avgCpuDurationMs?.toFixed(1)}ms · SQL: {api.avgSqlCpuMsPerRequest?.toFixed(2)}ms
              </span>
            </div>
          ))}
        </div>
      )}
      {showDropdown && query.length >= 2 && results.length === 0 && (
        <div className="api-dropdown">
          <div className="api-option no-match">No matching APIs found</div>
        </div>
      )}
    </div>
  );
}

export default function ApiStep({ apis, addApi, updateApi, removeApi, onNext, onBack }) {
  const excludeNames = useMemo(() => new Set(apis.map(a => a.name)), [apis]);

  function handleSelectApi(apiMeta) {
    const newIndex = apis.length;
    addApi();
    // Use setTimeout to ensure state has updated
    setTimeout(() => {
      updateApi(newIndex, {
        name: apiMeta.name,
        meta: {
          avgCpuDurationMs: apiMeta.avgCpuDurationMs || 0,
          avgSqlCpuMsPerRequest: apiMeta.avgSqlCpuMsPerRequest || 0,
          callCount: apiMeta.callCount || 0,
        },
      });
    }, 0);
  }

  return (
    <div className="step-content">
      <h2>SPO APIs</h2>
      <p className="step-description">
        Which APIs does your feature call? Search below to add APIs, then enter
        the expected <strong>peak RPS (requests per second)</strong> for FY27.
      </p>

      <ApiSearch onSelect={handleSelectApi} excludeNames={excludeNames} />

      {apis.length > 0 && (
        <div className="api-table">
          <div className="api-table-header">
            <span className="col-name">API Name</span>
            <span className="col-cpu">Avg CPU (ms)</span>
            <span className="col-sql">Avg SQL CPU (ms)</span>
            <span className="col-rps">FY27 Peak RPS</span>
            <span className="col-remove"></span>
          </div>
          {apis.map((api, i) => (
            <div key={i} className="api-table-row">
              <span className="col-name" title={api.name}>
                {api.name || <em>Select an API...</em>}
              </span>
              <span className="col-cpu">{api.meta?.avgCpuDurationMs?.toFixed(1) ?? '—'}</span>
              <span className="col-sql">{api.meta?.avgSqlCpuMsPerRequest?.toFixed(2) ?? '—'}</span>
              <span className="col-rps">
                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="0"
                  value={api.rps || ''}
                  onChange={e => updateApi(i, { rps: Number(e.target.value) || 0 })}
                />
              </span>
              <span className="col-remove">
                <button className="btn-icon" onClick={() => removeApi(i)} title="Remove">✕</button>
              </span>
            </div>
          ))}
        </div>
      )}

      {apis.length === 0 && (
        <div className="empty-state">
          <p>No APIs added yet. Use the search above to find and add APIs.</p>
        </div>
      )}

      <div className="step-actions">
        <button className="btn-secondary" onClick={onBack}>← Back</button>
        <button className="btn-primary" onClick={onNext}>Next: Network Traffic →</button>
      </div>
    </div>
  );
}
