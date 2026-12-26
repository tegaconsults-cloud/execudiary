import { AlertTriangle } from 'lucide-react';

interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

export default function ErrorState({
  message = 'Something went wrong. Please try again.',
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="p-4 rounded-full bg-red-50 mb-4">
        <AlertTriangle className="h-8 w-8 text-danger" />
      </div>
      <h3 className="text-base font-semibold text-primary mb-1">
        Something went wrong
      </h3>
      <p className="text-sm text-textMuted max-w-xs">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-4 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 transition"
        >
          Try again
        </button>
      )}
    </div>
  );
}
