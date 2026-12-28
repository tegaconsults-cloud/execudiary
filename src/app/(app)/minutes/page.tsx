'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { FileText, Loader2 } from 'lucide-react';
import { get, apiErrorMessage, isForbidden } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import ConfidentialityBadge from '@/components/ui/ConfidentialityBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';

interface MinutesRow {
  id: string;
  reference_number: string;
  meeting_id?: string;
  status: string;
  confidentiality?: string;
  updated_at?: string;
}

function extractRows(d: unknown): MinutesRow[] {
  if (Array.isArray(d)) return d as MinutesRow[];
  const items = (d as { items?: unknown })?.items;
  return Array.isArray(items) ? (items as MinutesRow[]) : [];
}

export default function MinutesListPage() {
  const q = useQuery<unknown>({
    queryKey: ['minutes', 'list'],
    queryFn: () => get<unknown>('/api/minutes?page=1&page_size=100'),
  });
  const rows = extractRows(q.data);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Meeting minutes"
        description="Official minutes across all meetings. Open a meeting to generate or edit its minutes."
        actions={q.isLoading ? <Loader2 className="h-4 w-4 animate-spin text-textMuted" /> : <FileText className="h-4 w-4 text-textMuted" />}
      />
      {q.isLoading ? (
        <div className="rounded-xl border border-border bg-surface p-4"><div className="h-4 w-1/3 animate-pulse rounded bg-gray-200" /></div>
      ) : q.isError && isForbidden(q.error) ? (
        <NotAuthorized onRetry={() => q.refetch()} />
      ) : q.isError ? (
        <ErrorState message={apiErrorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={FileText} title="No minutes yet" description="Generate draft minutes from the meeting detail page once a meeting is completed." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs uppercase text-textMuted">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Classification</th>
                <th className="px-4 py-3">Last updated</th>
                <th className="px-4 py-3">Open editor</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-border last:border-0 hover:bg-background">
                  <td className="px-4 py-3 font-medium text-primary">{row.reference_number}</td>
                  <td className="px-4 py-3"><StatusBadge status={row.status} /></td>
                  <td className="px-4 py-3">
                    {row.confidentiality ? <ConfidentialityBadge level={row.confidentiality} /> : <span className="text-xs text-textMuted">—</span>}
                  </td>
                  <td className="px-4 py-3 text-xs text-textMuted">{row.updated_at ? new Date(row.updated_at).toLocaleDateString() : '—'}</td>
                  <td className="px-4 py-3">
                    {row.meeting_id ? (
                      <Link href={`/meetings/${row.meeting_id}/minutes`} className="text-xs text-primary underline">Open minutes editor</Link>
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
