export default function StorageStep({ storage, updateStorage, onNext, onBack }) {
  return (
    <div className="step-content">
      <h2>Storage</h2>
      <p className="step-description">
        Tell us about the files your feature stores. This drives both blob storage
        and SQL storage COGS calculations.
      </p>

      <div className="field-section">
        <h3>File Characteristics</h3>
        <div className="field-row">
          <div className="field-group compact">
            <label htmlFor="avgFileSizeMB">
              Average Upload File Size
              <span className="field-hint">Used to estimate file counts from GB volumes</span>
            </label>
            <div className="input-with-unit">
              <input
                id="avgFileSizeMB"
                type="number"
                min="0"
                step="any"
                placeholder="0"
                value={storage.avgFileSizeMB || ''}
                onChange={e => updateStorage('avgFileSizeMB', e.target.value)}
              />
              <span className="unit">MB</span>
            </div>
          </div>

          <div className="field-group compact">
            <label htmlFor="carryOverMonths">
              Carry-Over Months from FY26
              <span className="field-hint">Months of existing storage carried into FY27</span>
            </label>
            <div className="input-with-unit">
              <input
                id="carryOverMonths"
                type="number"
                min="0"
                max="12"
                step="1"
                placeholder="0"
                value={storage.carryOverMonths || ''}
                onChange={e => updateStorage('carryOverMonths', e.target.value)}
              />
              <span className="unit">months</span>
            </div>
          </div>
        </div>
      </div>

      <div className="step-actions">
        <button className="btn-secondary" onClick={onBack}>← Back</button>
        <button className="btn-primary" onClick={onNext}>Next: Other Costs →</button>
      </div>
    </div>
  );
}
