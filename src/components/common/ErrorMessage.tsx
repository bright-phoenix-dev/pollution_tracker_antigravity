interface ErrorMessageProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}

/**
 * Accessible alert box for network, validation, or AI fallback messages.
 */
export function ErrorMessage({
  title = 'Notice',
  message,
  onRetry,
  retryLabel = 'Try again',
}: ErrorMessageProps) {
  return (
    <div className="alert-box alert-warning" role="alert">
      <div className="alert-content">
        <strong>{title}: </strong>
        <span>{message}</span>
      </div>
      {onRetry ? (
        <button type="button" className="btn btn-secondary" onClick={onRetry}>
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}
