'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Loader2 } from 'lucide-react';
import { get, post, apiErrorMessage, isForbidden } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';

interface BriefingRow {
  id: string;
  report_type: string;
  report_date: string;
  is_approved: boolean;
  is_distributed: boolean;
}

function extractRows(payload: unknown): BriefingRow[] {
  if (Array.isArray(payload)) return payload as BriefingRow[];
  const items = (payload as { items?: unknown }).items;
  return Array.isArray(items) ? (items as BriefingRow[]) : [];
}

export default function BriefingPage() {
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);

  const listQuery = useQuery<unknown>({
    queryKey: ['briefings', 'list'],
    queryFn: () => get<unknown>('/api/briefings'),
  });
  const rows = extractRows(listQuery.data);

  const act = useMutation({
    mutationFn: (input: { id: string; path: string }) => post(`/api/briefings/${input.id}/${input.path}`),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ['briefings', 'list'] });
    },
    onError: (error: unknown) => setActionError(apiErrorMessage(error, 'Briefing action failed.')),
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Executive briefing" description="Daily briefing reports for the current user, with approval and secure distribution." actions={listQuery.isLoading ? <Loader2 className="h-4 w-4 animate-spin text-textMuted" /> : <FileText className="h-4 w-4 text-textMuted" />} />
      {actionError && <p className="text-sm text-danger" role="alert">{actionError}</p>}
      {listQuery.isLoading ? (
        <div className="bg-surface rounded-xl border border-border p-4"><div className="h-4 w-1/3 animate-pulse rounded bg-gray-200" /></div>
      ) : listQuery.isError && isForbidden(listQuery.error) ? (
        <NotAuthorized onRetry={() => listQuery.refetch()} />
      ) : listQuery.isError ? (
        <ErrorState message={apiErrorMessage(listQuery.error)} onRetry={() => listQuery.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={FileText} title="No briefings yet" description="Daily executive briefings appear once generated for your role." />
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4">
              <div>
                <p className="text-sm font-medium text-primary">{row.report_type} briefing — {row.report_date}</p>
                <div className="mt-1 flex items-center gap-2">
                  <StatusBadge status={row.is_approved ? 'approved' : 'draft'} />
                  {row.is_distributed ? <StatusBadge status="published" /> : null}
                </div>
              </div>
              <div className="flex gap-2">
                {!row.is_approved ? (
                  <button onClick={() => act.mutate({ id: row.id, path: 'approve' })} disabled={act.isPending} className="rounded border border-border px-3 py-1 text-xs text-primary hover:bg-background disabled:opacity-50">Approve</button>
                ) : null}
                {row.is_approved && !row.is_distributed ? (
                  <button onClick={() => act.mutate({ id: row.id, path: 'distribute' })} disabled={act.isPending} className="rounded border border-border px-3 py-1 text-xs text-primary hover:bg-background disabled:opacity-50">Distribute</button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
