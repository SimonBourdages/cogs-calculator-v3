export default function OtherCostsStep({ other, updateOther, onNext, onBack }) {
  return (
    <div className="step-content">
      <h2>Other Costs</h2>
      <p className="step-description">
        Any additional cost sources for your feature — TimerJobs, Redis cache, or MeTA.
      </p>

      <div className="field-section">
        <h3>TimerJobs &amp; CPS</h3>
        <div className="field-group compact">
          <label htmlFor="additionalFileUpdateOps">
            Additional File Update Operations
            <span className="field-hint">Beyond file creates (which are auto-calculated from uploads)</span>
          </label>
          <div className="input-with-unit">
            <input
              id="additionalFileUpdateOps"
              type="number"
              min="0"
              step="1"
              placeholder="0"
              value={other.additionalFileUpdateOps || ''}
              onChange={e => updateOther('additionalFileUpdateOps', e.target.value)}
            />
            <span className="unit">ops/month</span>
          </div>
        </div>
      </div>

      <div className="field-section">
        <h3>Other Services</h3>
        <div className="field-row">
          <div className="field-group compact">
            <label htmlFor="monthlyRedisCOGS">
              Monthly Redis COGS
              <span className="field-hint">Direct monthly cost if your feature uses Redis</span>
            </label>
            <div className="input-with-unit">
              <span className="unit-prefix">$</span>
              <input
                id="monthlyRedisCOGS"
                type="number"
                min="0"
                step="any"
                placeholder="0"
                value={other.monthlyRedisCOGS || ''}
                onChange={e => updateOther('monthlyRedisCOGS', e.target.value)}
              />
            </div>
          </div>

          <div className="field-group compact">
            <label htmlFor="monthlyMeTACOGS">
              Monthly MeTA COGS
              <span className="field-hint">Direct monthly cost if your feature uses MeTA</span>
            </label>
            <div className="input-with-unit">
              <span className="unit-prefix">$</span>
              <input
                id="monthlyMeTACOGS"
                type="number"
                min="0"
                step="any"
                placeholder="0"
                value={other.monthlyMeTACOGS || ''}
                onChange={e => updateOther('monthlyMeTACOGS', e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="step-actions">
        <button className="btn-secondary" onClick={onBack}>← Back</button>
        <button className="btn-primary" onClick={onNext}>Next: Review Results →</button>
      </div>
    </div>
  );
}
