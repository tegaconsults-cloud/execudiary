'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { CheckSquare } from 'lucide-react';
import { get, apiErrorMessage, isForbidden, isNotFound } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';

interface ActionDetail {
  id: string;
  reference_number: string;
  title: string;
  description?: string;
  status: string;
  priority?: string;
  deadline?: string;
  expected_output?: string;
  completion_percentage?: number;
  resolution_id?: string;
}

interface UpdateRow {
  id: string;
  narrative?: string;
  new_status?: string;
  submitted_at?: string;
}

export default function ActionDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const detail = useQuery<ActionDetail>({
    queryKey: ['actions', 'detail', id],
    queryFn: () => get<ActionDetail>(`/api/actions/${id}`),
    enabled: Boolean(id),
  });
  const updates = useQuery<unknown>({
    queryKey: ['actions', 'updates', id],
    queryFn: () => get<unknown>(`/api/actions/${id}/updates`),
    enabled: Boolean(id),
  });
  const updateRows: UpdateRow[] = Array.isArray(updates.data)
    ? (updates.data as UpdateRow[])
    : ((updates.data as { items?: unknown } | undefined)?.items as UpdateRow[] | undefined) ?? [];

  const data = detail.data;

  return (
    <div className="space-y-6">
      <PageHeader title={data ? `Action ${data.reference_number}` : 'Action item'} description="Assignment detail, progress timeline and evidence status." actions={<CheckSquare className="h-4 w-4 text-textMuted" />} />
      {detail.isLoading ? (
        <div className="bg-surface rounded-xl border border-border p-4"><div className="h-4 w-1/3 animate-pulse rounded bg-gray-200" /></div>
      ) : detail.isError && isForbidden(detail.error) ? (
        <NotAuthorized onRetry={() => detail.refetch()} />
      ) : detail.isError && isNotFound(detail.error) ? (
        <ErrorState message="Action item not found." onRetry={() => detail.refetch()} />
      ) : detail.isError ? (
        <ErrorState message={apiErrorMessage(detail.error)} onRetry={() => detail.refetch()} />
      ) : data ? (
        <div className="space-y-4">
          <div className="space-y-3 rounded-xl border border-border bg-surface p-6">
            <div className="flex items-center gap-3"><StatusBadge status={data.status} /><span className="text-xs text-textMuted">{data.priority ?? 'priority unset'}</span></div>
            <h2 className="text-lg font-semibold text-primary">{data.title}</h2>
            {data.description ? <p className="text-sm text-textMuted">{data.description}</p> : null}
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div><dt className="text-xs uppercase text-textMuted">Deadline</dt><dd>{data.deadline ?? '—'}</dd></div>
              <div><dt className="text-xs uppercase text-textMuted">Expected output</dt><dd>{data.expected_output ?? '—'}</dd></div>
              <div><dt className="text-xs uppercase text-textMuted">Completion</dt><dd>{data.completion_percentage ?? 0}%</dd></div>
              <div><dt className="text-xs uppercase text-textMuted">Source resolution</dt><dd className="text-primary">{data.resolution_id ?? '—'}</dd></div>
            </dl>
          </div>
          <div className="rounded-xl border border-border bg-surface p-6">
            <h3 className="text-sm font-semibold text-primary">Progress timeline</h3>
            {updateRows.length === 0 ? (
              <p className="mt-2 text-sm text-textMuted">No progress updates submitted yet.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {updateRows.map((u) => (
                  <li key={u.id} className="border-l-2 border-border pl-3">
                    <p className="text-sm text-primary">{u.narrative ?? '(no narrative)'}</p>
                    <p className="text-xs text-textMuted">{u.new_status ?? ''} · {u.submitted_at ?? ''}</p>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-xs text-textMuted">Progress submissions and evidence uploads are performed by the responsible ministry officers; verification gates completion.</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
