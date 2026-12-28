'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stamp, Loader2 } from 'lucide-react';
import { get, post, apiErrorMessage, isForbidden } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';

interface ResolutionRow {
  id: string;
  reference_number: string;
  title: string;
  status: string;
  resolution_type?: string;
  meeting_id?: string;
  deferral_count?: number;
}

function extractRows(payload: unknown): ResolutionRow[] {
  if (Array.isArray(payload)) return payload as ResolutionRow[];
  const items = (payload as { items?: unknown }).items;
  return Array.isArray(items) ? (items as ResolutionRow[]) : [];
}

export default function ResolutionsPage() {
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);

  const listQuery = useQuery<unknown>({
    queryKey: ['resolutions', 'list'],
    queryFn: () => get<unknown>('/api/resolutions?page=1&page_size=100'),
  });
  const rows = extractRows(listQuery.data);

  const confirm = useMutation({
    mutationFn: (id: string) => post(`/api/resolutions/${id}/confirm`),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ['resolutions', 'list'] });
    },
    onError: (error: unknown) => setActionError(apiErrorMessage(error, 'Confirmation failed.')),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resolutions register"
        description="Council resolutions derived from approved minutes, with confirmation status and provenance."
        actions={listQuery.isLoading ? <Loader2 className="h-4 w-4 animate-spin text-textMuted" /> : <Stamp className="h-4 w-4 text-textMuted" />}
      />
      {actionError && <p className="text-sm text-danger" role="alert">{actionError}</p>}
      {listQuery.isLoading ? (
        <div className="bg-surface rounded-xl border border-border p-4"><div className="h-4 w-1/3 animate-pulse rounded bg-gray-200" /></div>
      ) : listQuery.isError && isForbidden(listQuery.error) ? (
        <NotAuthorized onRetry={() => listQuery.refetch()} />
      ) : listQuery.isError ? (
        <ErrorState message={apiErrorMessage(listQuery.error)} onRetry={() => listQuery.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={Stamp} title="No resolutions recorded" description="Resolutions appear once derived from approved meeting minutes." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs uppercase text-textMuted">
              <tr><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Title</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Deferred</th><th className="px-4 py-3">Actions</th></tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3"><Link href={`/resolutions/${row.id}`} className="text-primary underline">{row.reference_number}</Link></td>
                  <td className="px-4 py-3">{row.title}</td>
                  <td className="px-4 py-3">{row.resolution_type ?? '—'}</td>
                  <td className="px-4 py-3"><StatusBadge status={row.status} /></td>
                  <td className="px-4 py-3">{row.deferral_count ?? 0}</td>
                  <td className="px-4 py-3">
                    {row.status === 'draft' ? (
                      <button onClick={() => confirm.mutate(row.id)} disabled={confirm.isPending} className="rounded border border-border px-2 py-1 text-xs text-primary hover:bg-background disabled:opacity-50">Confirm</button>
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
