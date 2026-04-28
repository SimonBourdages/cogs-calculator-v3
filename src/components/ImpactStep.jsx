const IMPACT_AREAS = [
  {
    key: 'apis',
    label: 'SPO APIs & SQL Compute',
    description: 'Does your feature call SPO APIs that consume CPU or SQL resources?',
    icon: '🔌',
    step: 1,
  },
  {
    key: 'network',
    label: 'Network Traffic',
    description: 'Does your feature transfer data over the network (uploads, downloads, S2S)?',
    icon: '🌐',
    step: 2,
  },
  {
    key: 'storage',
    label: 'Storage',
    description: 'Does your feature store files or blobs that persist over time?',
    icon: '💾',
    step: 3,
  },
  {
    key: 'other',
    label: 'Other Costs (Redis, MeTA, TimerJobs)',
    description: 'Does your feature use Redis caching, MeTA, or trigger TimerJobs / CPS operations?',
    icon: '📦',
    step: 4,
  },
];

export default function ImpactStep({ impacts, setImpacts, onNext }) {
  function toggle(key) {
    setImpacts(prev => ({ ...prev, [key]: !prev[key] }));
  }

  const anySelected = Object.values(impacts).some(Boolean);
  const allSelected = IMPACT_AREAS.every(a => impacts[a.key]);

  function toggleAll() {
    const newVal = !allSelected;
    setImpacts(IMPACT_AREAS.reduce((acc, a) => ({ ...acc, [a.key]: newVal }), {}));
  }

  return (
    <div className="step-content">
      <h2>What does your feature impact?</h2>
      <p className="step-description">
        Select all the cost areas your feature touches. This will tailor the
        calculator to only show relevant sections.
      </p>

      <button className="btn-toggle-all" onClick={toggleAll}>
        {allSelected ? '☐ Unselect All' : '☑ Select All'}
      </button>

      <div className="impact-grid">
        {IMPACT_AREAS.map(area => (
          <button
            key={area.key}
            className={`impact-card ${impacts[area.key] ? 'selected' : ''}`}
            onClick={() => toggle(area.key)}
          >
            <span className="impact-icon">{area.icon}</span>
            <span className="impact-label">{area.label}</span>
            <span className="impact-desc">{area.description}</span>
            <span className="impact-check">{impacts[area.key] ? '✓' : ''}</span>
          </button>
        ))}
      </div>

      <div className="step-actions">
        <span />
        <button className="btn-primary" onClick={onNext} disabled={!anySelected}>
          Next →
        </button>
      </div>
    </div>
  );
}

export { IMPACT_AREAS };
