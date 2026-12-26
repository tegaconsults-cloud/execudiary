import { AlertTriangle } from 'lucide-react';

interface MockProviderBannerProps {
  /** Integration that is mock or unconfigured, e.g. "transcription provider (mock)". */
  provider: string;
}

/**
 * Explicit banner shown whenever a payload reports a mock or unconfigured
 * provider (transcription provider 'mock', OpenAI absent, local storage).
 * Mock output is never presented as production data.
 */
export default function MockProviderBanner({ provider }: MockProviderBannerProps) {
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-xl border border-orange-300 bg-orange-50 px-4 py-3"
    >
      <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-orange-600" />
      <div>
        <p className="text-sm font-semibold text-orange-800">
          {provider} — integration requires configuration
        </p>
        <p className="mt-0.5 text-sm text-orange-700">
          This integration requires configuration; output is mock data.
        </p>
      </div>
    </div>
  );
}
