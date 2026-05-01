export default function BugReportButton({ onClick }) {
  return (
    <button
      type="button"
      className="floating-bug-button"
      onClick={onClick}
      title="Report a bug"
      aria-label="Report a bug"
    >
      <span className="floating-bug-icon" aria-hidden="true">🐛</span>
      <span>Report a bug</span>
    </button>
  );
}
