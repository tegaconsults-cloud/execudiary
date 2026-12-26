import { type LucideIcon, TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  label: string;
  value: number | string;
  trend?: { value: number; direction: 'up' | 'down' };
  icon?: LucideIcon;
  color?: string;
}

export default function StatCard({
  label,
  value,
  trend,
  icon: Icon,
  color = 'bg-primary/10',
}: StatCardProps) {
  return (
    <div className="bg-surface rounded-xl border border-border p-5 flex items-start gap-4">
      {Icon && (
        <div className={cn('p-3 rounded-lg flex-shrink-0', color)}>
          <Icon className="h-5 w-5 text-primary" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-sm text-textMuted font-medium">{label}</p>
        <p className="mt-1 text-2xl font-bold text-primary">{value}</p>
        {trend && (
          <div
            className={cn(
              'mt-1 flex items-center gap-1 text-xs font-medium',
              trend.direction === 'up' ? 'text-success' : 'text-danger'
            )}
          >
            {trend.direction === 'up' ? (
              <TrendingUp className="h-3.5 w-3.5" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5" />
            )}
            {Math.abs(trend.value)}%
          </div>
        )}
      </div>
    </div>
  );
}
