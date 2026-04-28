import { useState } from 'react';
import { createPortal } from 'react-dom';

export default function StepNav({ steps, step, setStep, onStartNew }) {
  const [showConfirm, setShowConfirm] = useState(false);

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

      <div className="nav-spacer" />

      <button className="btn-start-new" onClick={() => setShowConfirm(true)}>
        <span className="step-icon">🔄</span>
        <span className="step-label">Start New</span>
      </button>

      {showConfirm && createPortal(
        <div className="confirm-overlay" onClick={() => setShowConfirm(false)}>
          <div className="confirm-dialog" onClick={e => e.stopPropagation()}>
            <p>Are you sure you want to start over? All current data will be lost.</p>
            <div className="confirm-actions">
              <button className="btn-confirm-yes" onClick={() => { setShowConfirm(false); onStartNew(); }}>
                Yes, start new
              </button>
              <button className="btn-confirm-no" onClick={() => setShowConfirm(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </nav>
  );
}
