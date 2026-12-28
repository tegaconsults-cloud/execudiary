'use client';

import { useQuery } from '@tanstack/react-query';
import { FileSearch, Loader2 } from 'lucide-react';
import { get, apiErrorMessage, isForbidden } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';

interface AuditRow {
  id: string;
  action: string;
  resource_type?: string;
  resource_id?: string;
  risk_level?: string;
  created_at?: string;
  user_id?: string;
}

function extractRows(d: unknown): AuditRow[] {
  if (Array.isArray(d)) return d as AuditRow[];
  const items = (d as { items?: unknown })?.items;
  return Array.isArray(items) ? (items as AuditRow[]) : [];
}

const riskColor: Record<string, string> = {
  low: 'text-success',
  medium: 'text-warning',
  high: 'text-danger',
  critical: 'text-danger font-bold',
};

export default function AdminAuditPage() {
  const q = useQuery<unknown>({
    queryKey: ['admin', 'audit'],
    queryFn: () => get<unknown>('/api/audit?page=1&page_size=100'),
  });
  const rows = extractRows(q.data);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit logs"
        description="Append-only record of sensitive operations, access events and system changes. Requires audit.view permission."
        actions={q.isLoading ? <Loader2 className="h-4 w-4 animate-spin text-textMuted" /> : <FileSearch className="h-4 w-4 text-textMuted" />}
      />
      {q.isLoading ? (
        <div className="rounded-xl border border-border bg-surface p-4"><div className="h-4 w-1/3 animate-pulse rounded bg-gray-200" /></div>
      ) : q.isError && isForbidden(q.error) ? (
        <NotAuthorized onRetry={() => q.refetch()} />
      ) : q.isError ? (
        <ErrorState message={apiErrorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={FileSearch} title="No audit entries" description="Sensitive operations will be recorded here as they occur." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs uppercase text-textMuted">
              <tr><th className="px-4 py-3">Action</th><th className="px-4 py-3">Resource</th><th className="px-4 py-3">Risk</th><th className="px-4 py-3">Timestamp</th></tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 font-mono text-xs text-primary">{row.action}</td>
                  <td className="px-4 py-3 text-xs text-textMuted">{row.resource_type ?? '—'} {row.resource_id ? `· ${row.resource_id.slice(0, 8)}…` : ''}</td>
                  <td className={`px-4 py-3 text-xs capitalize ${riskColor[row.risk_level ?? 'low'] ?? ''}`}>{row.risk_level ?? 'low'}</td>
                  <td className="px-4 py-3 text-xs text-textMuted">{row.created_at ? new Date(row.created_at).toLocaleString() : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
