'use client';

import { useQuery } from '@tanstack/react-query';
import { FolderOpen, Loader2 } from 'lucide-react';
import { get, apiErrorMessage, isForbidden } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import ConfidentialityBadge from '@/components/ui/ConfidentialityBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';

interface DocRow {
  id: string;
  title: string;
  document_type?: string;
  classification?: string;
  original_filename?: string;
  reference_number?: string;
  created_at?: string;
  file_key?: string;
}

function extractRows(d: unknown): DocRow[] {
  if (Array.isArray(d)) return d as DocRow[];
  const items = (d as { items?: unknown })?.items;
  return Array.isArray(items) ? (items as DocRow[]) : [];
}

export default function DocumentsPage() {
  const q = useQuery<unknown>({
    queryKey: ['documents', 'list'],
    queryFn: () => get<unknown>('/api/documents'),
  });
  const rows = extractRows(q.data);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Document repository"
        description="Cabinet memoranda, official correspondence and meeting documents."
        actions={q.isLoading ? <Loader2 className="h-4 w-4 animate-spin text-textMuted" /> : <FolderOpen className="h-4 w-4 text-textMuted" />}
      />
      {q.isLoading ? (
        <div className="rounded-xl border border-border bg-surface p-4"><div className="h-4 w-1/3 animate-pulse rounded bg-gray-200" /></div>
      ) : q.isError && isForbidden(q.error) ? (
        <NotAuthorized onRetry={() => q.refetch()} />
      ) : q.isError ? (
        <ErrorState message={apiErrorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={FolderOpen} title="No documents" description="Upload documents or attach them to meeting agendas to populate this repository." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs uppercase text-textMuted">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Classification</th>
                <th className="px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-border last:border-0 hover:bg-background">
                  <td className="px-4 py-3 text-xs text-textMuted">{row.reference_number ?? '—'}</td>
                  <td className="px-4 py-3 font-medium text-primary">{row.title}</td>
                  <td className="px-4 py-3 text-xs">{row.document_type ?? '—'}</td>
                  <td className="px-4 py-3">
                    {row.classification ? <ConfidentialityBadge level={row.classification} /> : <span className="text-xs text-textMuted">—</span>}
                  </td>
                  <td className="px-4 py-3 text-xs text-textMuted">{row.created_at ? new Date(row.created_at).toLocaleDateString() : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
