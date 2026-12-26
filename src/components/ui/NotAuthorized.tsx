import ErrorState from './ErrorState';

interface NotAuthorizedProps {
  onRetry?: () => void;
}

/** Explicit state rendered whenever an API call answers 403. */
export default function NotAuthorized({ onRetry }: NotAuthorizedProps) {
  return (
    <ErrorState
      message="Not authorized. Your account does not hold the permission required for this page or action."
      onRetry={onRetry}
    />
  );
}
