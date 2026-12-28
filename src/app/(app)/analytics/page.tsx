'use client';

import { useQuery } from '@tanstack/react-query';
import { BarChart3, Loader2 } from 'lucide-react';
import { get, apiErrorMessage, isForbidden } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import StatCard from '@/components/ui/StatCard';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';

interface CountRow { status?: string; event_type?: string; count: number }
interface Overview { meetings_total?: number; actions_pending?: number; resolutions_active?: number }

interface AnalyticsData {
  overview?: Overview;
  meetings?: CountRow[];
  actions?: CountRow[];
  diary?: CountRow[];
}

export default function AnalyticsPage() {
  const overview = useQuery<Overview>({ queryKey: ['analytics', 'overview'], queryFn: () => get<Overview>('/api/analytics/overview') });
  const meetings = useQuery<unknown>({ queryKey: ['analytics', 'meetings'], queryFn: () => get<unknown>('/api/analytics/meetings') });
  const actions = useQuery<unknown>({ queryKey: ['analytics', 'actions'], queryFn: () => get<unknown>('/api/analytics/actions') });
  const diary = useQuery<unknown>({ queryKey: ['analytics', 'diary'], queryFn: () => get<unknown>('/api/analytics/diary') });

  const asRows = (payload: unknown): CountRow[] => (Array.isArray(payload) ? (payload as CountRow[]) : []);
  const meetingsRows = asRows(meetings.data);
  const actionsRows = asRows(actions.data);
  const diaryRows = asRows(diary.data);
  const loading = overview.isLoading || meetings.isLoading;

  const bars = (rows: CountRow[], key: 'status' | 'event_type') => {
    const max = Math.max(1, ...rows.map((r) => r.count));
    return rows.map((r) => (
      <div key={`${r[key]}`} className="space-y-1">
        <div className="flex justify-between text-xs text-textMuted"><span>{r[key] ?? '—'}</span><span>{r.count}</span></div>
        <div className="h-2 rounded bg-gray-200"><div className="h-2 rounded bg-primary" style={{ width: `${(r.count / max) * 100}%` }} /></div>
      </div>
    ));
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics" description="Council activity, implementation status and diary distribution." actions={loading ? <Loader2 className="h-4 w-4 animate-spin text-textMuted" /> : <BarChart3 className="h-4 w-4 text-textMuted" />} />
      {overview.isError && isForbidden(overview.error) ? (
        <NotAuthorized onRetry={() => overview.refetch()} />
      ) : overview.isError ? (
        <ErrorState message={apiErrorMessage(overview.error)} onRetry={() => overview.refetch()} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Meetings recorded" value={overview.data?.meetings_total ?? 0} />
          <StatCard label="Actions pending" value={overview.data?.actions_pending ?? 0} />
          <StatCard label="Resolutions active" value={overview.data?.resolutions_active ?? 0} />
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-xl border border-border bg-surface p-4"><h3 className="text-sm font-semibold text-primary">Meetings by status</h3><div className="mt-3 space-y-3">{meetingsRows.length ? bars(meetingsRows, 'status') : <p className="text-xs text-textMuted">No data.</p>}</div></section>
        <section className="rounded-xl border border-border bg-surface p-4"><h3 className="text-sm font-semibold text-primary">Action items by status</h3><div className="mt-3 space-y-3">{actionsRows.length ? bars(actionsRows, 'status') : <p className="text-xs text-textMuted">No data.</p>}</div></section>
        <section className="rounded-xl border border-border bg-surface p-4"><h3 className="text-sm font-semibold text-primary">Diary events by type</h3><div className="mt-3 space-y-3">{diaryRows.length ? bars(diaryRows, 'event_type') : <p className="text-xs text-textMuted">No data.</p>}</div></section>
      </div>
      <p className="text-xs text-textMuted">Turnaround, transcription success and delivery-rate analytics require the analytics.view permission and accumulate as records are processed.</p>
    </div>
  );
}
