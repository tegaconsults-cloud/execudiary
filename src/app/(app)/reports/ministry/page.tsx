'use client';

import { useQuery } from '@tanstack/react-query';
import { BarChart3, Loader2 } from 'lucide-react';
import { get, apiErrorMessage, isForbidden } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import StatCard from '@/components/ui/StatCard';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';

interface CountRow { status?: string; count: number }
interface Overview { actions_pending?: number; resolutions_active?: number; meetings_total?: number }

export default function MinistryReportsPage() {
  const overview = useQuery<Overview>({ queryKey: ['analytics', 'overview'], queryFn: () => get<Overview>('/api/analytics/overview') });
  const actions = useQuery<unknown>({ queryKey: ['analytics', 'actions'], queryFn: () => get<unknown>('/api/analytics/actions') });
  const rows: CountRow[] = Array.isArray(actions.data) ? (actions.data as CountRow[]) : [];
  const max = Math.max(1, ...rows.map((r) => r.count));

  return (
    <div className="space-y-6">
      <PageHeader title="Ministry implementation report" description="Implementation performance by status across action assignments. Ministry-, officer- and deadline-band breakdowns populate as assignments accumulate." actions={overview.isLoading || actions.isLoading ? <Loader2 className="h-4 w-4 animate-spin text-textMuted" /> : <BarChart3 className="h-4 w-4 text-textMuted" />} />
      {overview.isError && isForbidden(overview.error) ? (
        <NotAuthorized onRetry={() => overview.refetch()} />
      ) : overview.isError ? (
        <ErrorState message={apiErrorMessage(overview.error)} onRetry={() => overview.refetch()} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Actions pending" value={overview.data?.actions_pending ?? 0} />
          <StatCard label="Resolutions active" value={overview.data?.resolutions_active ?? 0} />
          <StatCard label="Meetings recorded" value={overview.data?.meetings_total ?? 0} />
        </div>
      )}
      {actions.isError && isForbidden(actions.error) ? (
        <NotAuthorized onRetry={() => actions.refetch()} />
      ) : actions.isError ? (
        <ErrorState message={apiErrorMessage(actions.error)} onRetry={() => actions.refetch()} />
      ) : (
        <section className="rounded-xl border border-border bg-surface p-6">
          <h3 className="text-sm font-semibold text-primary">Action items by implementation status</h3>
          {rows.length === 0 ? (
            <p className="mt-2 text-sm text-textMuted">No action items recorded yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {rows.map((r) => (
                <div key={r.status} className="space-y-1">
                  <div className="flex justify-between text-xs text-textMuted"><span>{r.status ?? '—'}</span><span>{r.count}</span></div>
                  <div className="h-2 rounded bg-gray-200"><div className="h-2 rounded bg-primary" style={{ width: `${(r.count / max) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          )}
          <p className="mt-4 text-xs text-textMuted">Exports for the resolution register and action-point reports run from the Resolutions register once PDF/DOCX rendering is configured.</p>
        </section>
      )}
    </div>
  );
}
