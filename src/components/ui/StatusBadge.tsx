import { cn } from '@/lib/utils';

type StatusKey =
  | 'draft'
  | 'scheduled'
  | 'confirmed'
  | 'in_progress'
  | 'active'
  | 'completed'
  | 'implemented'
  | 'cancelled'
  | 'deferred'
  | 'pending'
  | 'pending_scan'
  | 'processing'
  | 'queued'
  | 'failed'
  | 'stopped'
  | 'paused'
  | 'rejected'
  | 'returned'
  | 'under_review'
  | 'approved'
  | 'published';

const statusStyles: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700',
  scheduled: 'bg-blue-100 text-blue-700',
  confirmed: 'bg-blue-100 text-blue-700',
  in_progress: 'bg-emerald-100 text-emerald-700',
  active: 'bg-emerald-100 text-emerald-700',
  completed: 'bg-green-100 text-green-700',
  implemented: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
  deferred: 'bg-red-100 text-red-700',
  pending: 'bg-yellow-100 text-yellow-700',
  pending_scan: 'bg-yellow-100 text-yellow-700',
  queued: 'bg-yellow-100 text-yellow-700',
  processing: 'bg-blue-100 text-blue-700',
  failed: 'bg-red-100 text-red-700',
  rejected: 'bg-red-100 text-red-700',
  stopped: 'bg-gray-100 text-gray-700',
  paused: 'bg-orange-100 text-orange-700',
  returned: 'bg-orange-100 text-orange-700',
  under_review: 'bg-orange-100 text-orange-700',
  approved: 'bg-green-100 text-green-700',
  published: 'bg-green-100 text-green-700',
};

function humanize(status: string): string {
  return status
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export default function StatusBadge({ status, className }: StatusBadgeProps) {
  const style =
    statusStyles[status as StatusKey] ?? 'bg-gray-100 text-gray-700';
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
        style,
        className
      )}
    >
      {humanize(status)}
    </span>
  );
}
