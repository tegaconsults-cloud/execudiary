import { cn } from '@/lib/utils';

type ConfidentialityLevel =
  | 'general'
  | 'official'
  | 'confidential'
  | 'highly_confidential';

const styles: Record<ConfidentialityLevel, string> = {
  general: 'bg-green-100 text-green-700',
  official: 'bg-blue-100 text-blue-700',
  confidential: 'bg-orange-100 text-orange-700',
  highly_confidential: 'bg-red-100 text-red-700',
};

const labels: Record<ConfidentialityLevel, string> = {
  general: 'General',
  official: 'Official',
  confidential: 'Confidential',
  highly_confidential: 'Highly Confidential',
};

interface ConfidentialityBadgeProps {
  level: string;
  className?: string;
}

export default function ConfidentialityBadge({
  level,
  className,
}: ConfidentialityBadgeProps) {
  const key = level as ConfidentialityLevel;
  const style = styles[key] ?? 'bg-gray-100 text-gray-700';
  const label = labels[key] ?? level;
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
        style,
        className
      )}
    >
      {label}
    </span>
  );
}
