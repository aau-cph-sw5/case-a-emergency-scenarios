export function ActiveIncidentBadge() {
  return (
    <span className="analyst-badge analyst-badge--active">
      <span className="analyst-active-dot" aria-hidden="true" />I gang
    </span>
  );
}

export function AnalystAlert({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="analyst-notice analyst-notice--row analyst-notice--error"
      role="alert"
    >
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="operator-retry" onClick={onRetry}>
          Prøv igen
        </button>
      )}
    </div>
  );
}
