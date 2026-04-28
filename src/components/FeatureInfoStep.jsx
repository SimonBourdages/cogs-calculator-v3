export default function FeatureInfoStep({ featureName, setFeatureName, contacts, setContacts, onNext, onBack }) {
  return (
    <div className="step-content">
      <h2>Feature Information</h2>
      <p className="step-description">
        Let's start by identifying your feature. This helps track COGS allocations.
      </p>

      <div className="field-group">
        <label htmlFor="featureName">Feature Name</label>
        <input
          id="featureName"
          type="text"
          placeholder="e.g., OneDrive Sharing v2"
          value={featureName}
          onChange={e => setFeatureName(e.target.value)}
          autoFocus
        />
      </div>

      <div className="field-group">
        <label htmlFor="contacts">PM and Engineering Contacts</label>
        <input
          id="contacts"
          type="text"
          placeholder="e.g., Jane Doe (PM), John Smith (Eng)"
          value={contacts}
          onChange={e => setContacts(e.target.value)}
        />
      </div>

      <div className="step-actions">
        <button className="btn-secondary" onClick={onBack}>← Back</button>
        <button className="btn-primary" onClick={onNext}>
          Next →
        </button>
      </div>
    </div>
  );
}
