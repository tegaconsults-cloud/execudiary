'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckSquare, Loader2 } from 'lucide-react';
import { get, post, apiErrorMessage, isForbidden } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';

interface ActionRow {
  id: string;
  reference_number: string;
  title: string;
  status: string;
  priority?: string;
  deadline?: string;
  completion_percentage?: number;
}

function extractRows(payload: unknown): ActionRow[] {
  if (Array.isArray(payload)) return payload as ActionRow[];
  const items = (payload as { items?: unknown }).items;
  return Array.isArray(items) ? (items as ActionRow[]) : [];
}

export default function ActionsPage() {
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);

  const listQuery = useQuery<unknown>({
    queryKey: ['actions', 'list'],
    queryFn: () => get<unknown>('/api/actions?page=1&page_size=100'),
  });
  const rows = extractRows(listQuery.data);

  const acknowledge = useMutation({
    mutationFn: (id: string) => post(`/api/actions/${id}/acknowledge`),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ['actions', 'list'] });
    },
    onError: (error: unknown) => setActionError(apiErrorMessage(error, 'Acknowledgement failed.')),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Action-point tracker"
        description="Implementation assignments derived from confirmed resolutions, with deadlines and progress."
        actions={listQuery.isLoading ? <Loader2 className="h-4 w-4 animate-spin text-textMuted" /> : <CheckSquare className="h-4 w-4 text-textMuted" />}
      />
      {actionError && <p className="text-sm text-danger" role="alert">{actionError}</p>}
      {listQuery.isLoading ? (
        <div className="bg-surface rounded-xl border border-border p-4"><div className="h-4 w-1/3 animate-pulse rounded bg-gray-200" /></div>
      ) : listQuery.isError && isForbidden(listQuery.error) ? (
        <NotAuthorized onRetry={() => listQuery.refetch()} />
      ) : listQuery.isError ? (
        <ErrorState message={apiErrorMessage(listQuery.error)} onRetry={() => listQuery.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={CheckSquare} title="No action items" description="Action items appear once assignments are created from confirmed resolutions." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs uppercase text-textMuted">
              <tr><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Title</th><th className="px-4 py-3">Priority</th><th className="px-4 py-3">Deadline</th><th className="px-4 py-3">Progress</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className={`border-b border-border last:border-0 ${row.status === 'overdue' ? 'bg-red-50' : ''}`}>
                  <td className="px-4 py-3"><Link href={`/actions/${row.id}`} className="text-primary underline">{row.reference_number}</Link></td>
                  <td className="px-4 py-3">{row.title}</td>
                  <td className="px-4 py-3">{row.priority ?? '—'}</td>
                  <td className="px-4 py-3">{row.deadline ?? '—'}</td>
                  <td className="px-4 py-3">
                    <div className="h-2 w-24 rounded bg-gray-200">
                      <div className="h-2 rounded bg-primary" style={{ width: `${Math.min(row.completion_percentage ?? 0, 100)}%` }} />
                    </div>
                    <span className="text-xs text-textMuted">{row.completion_percentage ?? 0}%</span>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={row.status} /></td>
                  <td className="px-4 py-3">
                    {row.status === 'assigned' ? (
                      <button onClick={() => acknowledge.mutate(row.id)} disabled={acknowledge.isPending} className="rounded border border-border px-2 py-1 text-xs text-primary hover:bg-background disabled:opacity-50">Acknowledge</button>
                    ) : <span className="text-xs text-textMuted">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
