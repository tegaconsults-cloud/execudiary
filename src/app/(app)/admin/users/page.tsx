'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Users, Loader2, UserX, UserCheck } from 'lucide-react';
import { get, post, apiErrorMessage, isForbidden } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';

interface UserRow {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  is_active: boolean;
  is_locked: boolean;
}

interface ListResponse { items?: UserRow[]; total?: number }

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);

  const q = useQuery<ListResponse>({
    queryKey: ['admin', 'users'],
    queryFn: () => get<ListResponse>('/api/users?page=1&page_size=100'),
  });
  const rows: UserRow[] = q.data?.items ?? (Array.isArray(q.data) ? (q.data as UserRow[]) : []);

  const suspend = useMutation({
    mutationFn: (id: string) => post(`/api/users/${id}/suspend`, { reason: 'Admin action' }),
    onSuccess: async () => { setActionError(null); await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }); },
    onError: (e: unknown) => setActionError(apiErrorMessage(e, 'Suspend failed.')),
  });
  const reactivate = useMutation({
    mutationFn: (id: string) => post(`/api/users/${id}/reactivate`),
    onSuccess: async () => { setActionError(null); await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }); },
    onError: (e: unknown) => setActionError(apiErrorMessage(e, 'Reactivation failed.')),
  });

  return (
    <div className="space-y-6">
      <PageHeader title="User management" description="All system users with their active status and role assignments." actions={q.isLoading ? <Loader2 className="h-4 w-4 animate-spin text-textMuted" /> : <Users className="h-4 w-4 text-textMuted" />} />
      {actionError && <p className="text-sm text-danger" role="alert">{actionError}</p>}
      {q.isLoading ? (
        <div className="rounded-xl border border-border bg-surface p-4"><div className="h-4 w-1/3 animate-pulse rounded bg-gray-200" /></div>
      ) : q.isError && isForbidden(q.error) ? (
        <NotAuthorized onRetry={() => q.refetch()} />
      ) : q.isError ? (
        <ErrorState message={apiErrorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={Users} title="No users found" description="Users are created through the API or the first-startup seed." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs uppercase text-textMuted">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 font-medium text-primary">{[row.first_name, row.last_name].filter(Boolean).join(' ') || '—'}</td>
                  <td className="px-4 py-3 text-textMuted">{row.email}</td>
                  <td className="px-4 py-3"><StatusBadge status={row.is_locked ? 'suspended' : row.is_active ? 'active' : 'inactive'} /></td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      {row.is_active && !row.is_locked ? (
                        <button onClick={() => suspend.mutate(row.id)} disabled={suspend.isPending} className="flex items-center gap-1 rounded border border-border px-2 py-1 text-xs text-danger hover:bg-background disabled:opacity-50"><UserX className="h-3 w-3" />Suspend</button>
                      ) : (
                        <button onClick={() => reactivate.mutate(row.id)} disabled={reactivate.isPending} className="flex items-center gap-1 rounded border border-border px-2 py-1 text-xs text-success hover:bg-background disabled:opacity-50"><UserCheck className="h-3 w-3" />Reactivate</button>
                      )}
                    </div>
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
