'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Loader2 } from 'lucide-react';
import { get, post, apiErrorMessage } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';

interface NotificationRow {
  id: string;
  title: string;
  body?: string;
  notification_type?: string;
  is_read: boolean;
  created_at?: string;
}

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);

  const listQuery = useQuery<unknown>({
    queryKey: ['notifications', 'list'],
    queryFn: () => get<unknown>('/api/notifications'),
  });
  const rows: NotificationRow[] = Array.isArray(listQuery.data)
    ? (listQuery.data as NotificationRow[])
    : ((listQuery.data as { items?: unknown } | undefined)?.items as NotificationRow[] | undefined) ?? [];

  const markRead = useMutation({
    mutationFn: (id: string) => post(`/api/notifications/${id}/read`),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ['notifications', 'list'] });
    },
    onError: (error: unknown) => setActionError(apiErrorMessage(error, 'Marking read failed.')),
  });
  const markAll = useMutation({
    mutationFn: () => post('/api/notifications/read-all'),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ['notifications', 'list'] });
    },
    onError: (error: unknown) => setActionError(apiErrorMessage(error, 'Marking all read failed.')),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notification center"
        description="Meeting invitations, reminders, approvals and assignment alerts addressed to you."
        actions={
          <div className="flex items-center gap-2">
            {listQuery.isLoading || markRead.isPending || markAll.isPending ? <Loader2 className="h-4 w-4 animate-spin text-textMuted" /> : <Bell className="h-4 w-4 text-textMuted" />}
            <button onClick={() => markAll.mutate()} disabled={markAll.isPending || rows.length === 0} className="rounded border border-border px-3 py-1 text-xs text-primary hover:bg-background disabled:opacity-50">Mark all read</button>
          </div>
        }
      />
      {actionError && <p className="text-sm text-danger" role="alert">{actionError}</p>}
      {listQuery.isLoading ? (
        <div className="bg-surface rounded-xl border border-border p-4"><div className="h-4 w-1/3 animate-pulse rounded bg-gray-200" /></div>
      ) : listQuery.isError ? (
        <ErrorState message={apiErrorMessage(listQuery.error)} onRetry={() => listQuery.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" description="Invitations, reminders and approval alerts will appear here." />
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id} className={`flex items-start justify-between gap-4 rounded-xl border p-4 ${row.is_read ? 'border-border bg-surface' : 'border-primary/40 bg-primary/5'}`}>
              <div className="min-w-0">
                <p className="text-sm font-medium text-primary">{row.title}</p>
                {row.body ? <p className="mt-1 text-sm text-textMuted">{row.body}</p> : null}
                <p className="mt-1 text-xs text-textMuted">{row.notification_type ?? ''} · {row.created_at ?? ''}</p>
              </div>
              {!row.is_read ? (
                <button onClick={() => markRead.mutate(row.id)} disabled={markRead.isPending} className="rounded border border-border px-2 py-1 text-xs text-primary hover:bg-background disabled:opacity-50">Mark read</button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
