export default function StepNav({ steps, step, setStep }) {
  return (
    <nav className="step-nav">
      {steps.map((s, i) => (
        <button
          key={s.key}
          className={`step-btn ${i === step ? 'active' : ''} ${i < step ? 'done' : ''}`}
          onClick={() => setStep(i)}
        >
          <span className="step-icon">{i < step ? '✓' : s.icon}</span>
          <span className="step-label">{s.label}</span>
        </button>
      ))}
    </nav>
  );
}
