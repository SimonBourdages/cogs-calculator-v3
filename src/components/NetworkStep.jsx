const NETWORK_FIELDS = [
  {
    group: 'User Traffic (via AFD)',
    fields: [
      { key: 'userUpload', label: 'User Upload', unit: 'GB/month', hint: 'AFD → SPO → ABS' },
      { key: 'userDownload', label: 'User Download', unit: 'GB/month', hint: 'AFD ← SPO ← ABS' },
    ],
  },
  {
    group: 'In-Region Server-to-Server',
    fields: [
      { key: 'inRegionS2SUpload', label: 'S2S Upload', unit: 'GB/month', hint: 'SPO → ABS' },
      { key: 'inRegionS2SDownload', label: 'S2S Download', unit: 'GB/month', hint: 'SPO ← ABS' },
    ],
  },
  {
    group: 'Cross-Region S2S — Business Hours (via BareMetal)',
    fields: [
      { key: 'crossRegionS2SUploadPeak', label: 'Upload (peak)', unit: 'GB/month', hint: 'BM → SPO → ABS' },
      { key: 'crossRegionS2SDownloadPeak', label: 'Download (peak)', unit: 'GB/month', hint: 'BM ← SPO ← ABS' },
    ],
  },
  {
    group: 'Cross-Region S2S — Off-Peak (via BareMetal)',
    fields: [
      { key: 'crossRegionS2SUploadOffPeak', label: 'Upload (off-peak)', unit: 'GB/month', hint: 'BM → SPO → ABS' },
      { key: 'crossRegionS2SDownloadOffPeak', label: 'Download (off-peak)', unit: 'GB/month', hint: 'BM ← SPO ← ABS' },
    ],
  },
];

export default function NetworkStep({ network, updateNetwork, onNext, onBack }) {
  return (
    <div className="step-content">
      <h2>Network Traffic</h2>
      <p className="step-description">
        Estimate the monthly data transfer volumes for your feature.
        Enter values in <strong>GB per month</strong>. Leave as 0 if not applicable.
      </p>

      {NETWORK_FIELDS.map(group => (
        <div key={group.group} className="field-section">
          <h3>{group.group}</h3>
          <div className="field-row">
            {group.fields.map(f => (
              <div key={f.key} className="field-group compact">
                <label htmlFor={f.key}>
                  {f.label}
                  <span className="field-hint">{f.hint}</span>
                </label>
                <div className="input-with-unit">
                  <input
                    id={f.key}
                    type="number"
                    min="0"
                    step="any"
                    placeholder="0"
                    value={network[f.key] || ''}
                    onChange={e => updateNetwork(f.key, e.target.value)}
                  />
                  <span className="unit">{f.unit}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      <div className="step-actions">
        <button className="btn-secondary" onClick={onBack}>← Back</button>
        <button className="btn-primary" onClick={onNext}>Next: Storage →</button>
      </div>
    </div>
  );
}
