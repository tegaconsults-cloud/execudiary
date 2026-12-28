'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Sliders, Loader2, Save } from 'lucide-react';
import { get, put, apiErrorMessage, isForbidden } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';

interface SettingRow { id?: string; setting_key: string; setting_value?: string; setting_type?: string; description?: string; is_encrypted?: boolean }

function extractRows(d: unknown): SettingRow[] {
  if (Array.isArray(d)) return d as SettingRow[];
  const items = (d as { items?: unknown })?.items;
  return Array.isArray(items) ? (items as SettingRow[]) : [];
}

export default function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string | null>(null);

  const q = useQuery<unknown>({
    queryKey: ['admin', 'settings'],
    queryFn: () => get<unknown>('/api/admin/settings'),
  });
  const rows = extractRows(q.data);

  const save = useMutation({
    mutationFn: (key: string) => put(`/api/admin/settings/${key}`, { setting_value: editing[key] }),
    onSuccess: async (_, key) => {
      setActionError(null);
      setEditing((prev) => { const copy = { ...prev }; delete copy[key]; return copy; });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    },
    onError: (e: unknown) => setActionError(apiErrorMessage(e, 'Save failed.')),
  });

  return (
    <div className="space-y-6">
      <PageHeader title="System settings" description="Runtime configuration for notifications, integrations and operational parameters." actions={q.isLoading ? <Loader2 className="h-4 w-4 animate-spin text-textMuted" /> : <Sliders className="h-4 w-4 text-textMuted" />} />
      {actionError && <p className="text-sm text-danger" role="alert">{actionError}</p>}
      {q.isLoading ? (
        <div className="rounded-xl border border-border bg-surface p-4"><div className="h-4 w-1/3 animate-pulse rounded bg-gray-200" /></div>
      ) : q.isError && isForbidden(q.error) ? (
        <NotAuthorized onRetry={() => q.refetch()} />
      ) : q.isError ? (
        <ErrorState message={apiErrorMessage(q.error)} onRetry={() => q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={Sliders} title="No settings configured" description="Runtime settings are created automatically when features that require them are first used." />
      ) : (
        <div className="rounded-xl border border-border bg-surface divide-y divide-border">
          {rows.map((row) => (
            <div key={row.setting_key} className="flex items-start justify-between gap-4 p-4">
              <div className="min-w-0">
                <p className="font-mono text-sm font-medium text-primary">{row.setting_key}</p>
                {row.description ? <p className="mt-1 text-xs text-textMuted">{row.description}</p> : null}
                <p className="mt-1 text-xs text-textMuted">Type: {row.setting_type ?? 'string'}{row.is_encrypted ? ' · encrypted' : ''}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type={row.is_encrypted ? 'password' : 'text'}
                  value={editing[row.setting_key] ?? (row.setting_value ?? '')}
                  onChange={(e) => setEditing((prev) => ({ ...prev, [row.setting_key]: e.target.value }))}
                  className="w-48 rounded border border-border px-2 py-1 text-xs outline-none focus:border-primary"
                />
                {editing[row.setting_key] !== undefined ? (
                  <button onClick={() => save.mutate(row.setting_key)} disabled={save.isPending} className="flex items-center gap-1 rounded bg-primary px-2 py-1 text-xs text-white disabled:opacity-50"><Save className="h-3 w-3" />Save</button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
