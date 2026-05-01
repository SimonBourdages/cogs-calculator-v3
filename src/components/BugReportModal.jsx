import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatCurrencyFull } from '../utils/format';
import { buildBugIssueUrl, copyImageToClipboard } from '../utils/bugReport';

const EMPTY_FORM = {
  title: '',
  description: '',
  expectedBehavior: '',
  reproductionSteps: '',
  contact: '',
};

export default function BugReportModal({ open, onClose, captureTargetRef, context }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [screenshotDataUrl, setScreenshotDataUrl] = useState('');
  const [captureError, setCaptureError] = useState('');
  const [isCapturing, setIsCapturing] = useState(false);

  const canSubmit = form.title.trim().length > 0 && form.description.trim().length > 0;
  const hasCostEstimate = Boolean(context?.results?.fyTotal);

  const reporterSummary = useMemo(() => {
    if (!context) {
      return 'Report the issue and include the current calculator state.';
    }

    const parts = [`Reporting from ${context.currentStepLabel}`];

    if (context.featureName) {
      parts.push(`Feature: ${context.featureName}`);
    }

    if (hasCostEstimate) {
      parts.push(`FY27 total: ${formatCurrencyFull(context.results.fyTotal)}`);
    }

    return parts.join(' | ');
  }, [context, hasCostEstimate]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  function updateField(field) {
    return (event) => {
      const { value } = event.target;
      setForm(prev => ({ ...prev, [field]: value }));
    };
  }

  async function handleCaptureScreenshot() {
    if (!captureTargetRef?.current) {
      setCaptureError('The calculator view is not ready to capture yet. Please try again.');
      return;
    }

    setIsCapturing(true);
    setCaptureError('');

    try {
      const { default: html2canvas } = await import('html2canvas');
      const canvas = await html2canvas(captureTargetRef.current, {
        backgroundColor: '#f5f5f5',
        logging: false,
        scale: Math.min(window.devicePixelRatio || 1, 2),
        useCORS: true,
      });

      setScreenshotDataUrl(canvas.toDataURL('image/png'));
    } catch {
      setCaptureError('Screenshot capture failed in this browser. You can still submit the bug without one.');
    } finally {
      setIsCapturing(false);
    }
  }

  function handleRemoveScreenshot() {
    setScreenshotDataUrl('');
    setCaptureError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!canSubmit) {
      return;
    }

    const issueUrl = buildBugIssueUrl(form, context, Boolean(screenshotDataUrl));
    let issueWindow;

    try {
      issueWindow = window.open('', '_blank');
      if (issueWindow) {
        issueWindow.opener = null;
      }
    } catch {
      issueWindow = undefined;
    }

    if (screenshotDataUrl) {
      try {
        await copyImageToClipboard(screenshotDataUrl);
      } catch {
        // Ignore clipboard failures; the user can still upload the downloaded PNG manually.
      }
    }

    if (issueWindow) {
      issueWindow.location.href = issueUrl;
    } else {
      const fallbackWindow = window.open(issueUrl, '_blank', 'noopener,noreferrer');
      if (!fallbackWindow) {
        window.location.assign(issueUrl);
      }
    }

    setForm(EMPTY_FORM);
    setScreenshotDataUrl('');
    setCaptureError('');
    onClose();
  }

  if (!open) {
    return null;
  }

  return createPortal(
    <div className="bug-report-overlay" onClick={onClose}>
      <div className="bug-report-dialog" onClick={event => event.stopPropagation()}>
        <form onSubmit={handleSubmit}>
          <div className="bug-report-header">
            <div>
              <h2>Report a bug</h2>
              <p className="step-description">
                Capture what went wrong and open a prefilled GitHub issue for this calculator.
              </p>
            </div>
            <button type="button" className="btn-icon bug-report-close" onClick={onClose} title="Close">
              ✕
            </button>
          </div>

          <div className="bug-report-summary">
            <strong>Current context:</strong> {reporterSummary}
          </div>

          <div className="field-group">
            <label htmlFor="bug-report-title">Short title</label>
            <input
              id="bug-report-title"
              type="text"
              placeholder="e.g. Cross-region transfer totals jump after editing storage values"
              value={form.title}
              onChange={updateField('title')}
              autoFocus
            />
            <span className="field-hint">This becomes the GitHub issue title.</span>
          </div>

          <div className="field-group">
            <label htmlFor="bug-report-description">What happened?</label>
            <textarea
              id="bug-report-description"
              rows="5"
              placeholder="Describe the problem you hit, including what looks wrong in the calculator."
              value={form.description}
              onChange={updateField('description')}
            />
          </div>

          <div className="field-row">
            <div className="field-group">
              <label htmlFor="bug-report-expected">What did you expect?</label>
              <textarea
                id="bug-report-expected"
                rows="4"
                placeholder="What should the calculator have shown or done instead?"
                value={form.expectedBehavior}
                onChange={updateField('expectedBehavior')}
              />
            </div>

            <div className="field-group">
              <label htmlFor="bug-report-steps">Steps to reproduce</label>
              <textarea
                id="bug-report-steps"
                rows="4"
                placeholder="List the steps that reliably trigger the issue."
                value={form.reproductionSteps}
                onChange={updateField('reproductionSteps')}
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="bug-report-contact">Your contact (optional)</label>
            <input
              id="bug-report-contact"
              type="text"
              placeholder="Email, alias, or GitHub handle"
              value={form.contact}
              onChange={updateField('contact')}
            />
          </div>

          <div className="bug-report-capture">
            <div className="bug-report-capture-copy">
              <h3>Optional screenshot</h3>
              <p className="field-hint">
                This captures the current calculator view. On submit, the app will try to copy it so you can paste it into GitHub.
              </p>
            </div>
            <div className="bug-report-capture-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={handleCaptureScreenshot}
                disabled={isCapturing}
              >
                {isCapturing ? 'Capturing...' : screenshotDataUrl ? 'Retake screenshot' : 'Capture screenshot'}
              </button>
              {screenshotDataUrl && (
                <>
                  <a
                    className="btn-secondary bug-report-download"
                    href={screenshotDataUrl}
                    download="cogs-calculator-bug-report.png"
                  >
                    Download PNG
                  </a>
                  <button type="button" className="btn-secondary" onClick={handleRemoveScreenshot}>
                    Remove screenshot
                  </button>
                </>
              )}
            </div>
          </div>

          {captureError && <p className="bug-report-error">{captureError}</p>}

          {screenshotDataUrl && (
            <details className="bug-screenshot-details" open>
              <summary>Screenshot preview</summary>
              <div className="bug-screenshot-preview">
                <img src={screenshotDataUrl} alt="Calculator screenshot preview" />
              </div>
            </details>
          )}

          <div className="step-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={!canSubmit}>
              Open GitHub issue
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
