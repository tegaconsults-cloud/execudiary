'use client';

import { useQuery } from '@tanstack/react-query';
import { Shield, Loader2 } from 'lucide-react';
import { get, apiErrorMessage, isForbidden } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';

interface RoleRow { id: string; name: string; code: string; description?: string; is_active: boolean }
interface PermRow { id: string; code: string; name: string; module?: string }

function extract<T>(d: unknown): T[] {
  if (Array.isArray(d)) return d as T[];
  const items = (d as { items?: unknown })?.items;
  return Array.isArray(items) ? (items as T[]) : [];
}

export default function AdminRolesPage() {
  const roles = useQuery<unknown>({ queryKey: ['admin', 'roles'], queryFn: () => get<unknown>('/api/roles?page=1&page_size=100') });
  const perms = useQuery<unknown>({ queryKey: ['admin', 'permissions'], queryFn: () => get<unknown>('/api/permissions?page=1&page_size=100') });
  const roleRows = extract<RoleRow>(roles.data);
  const permRows = extract<PermRow>(perms.data);

  return (
    <div className="space-y-6">
      <PageHeader title="Roles & permissions" description="All system roles and their permission assignments." actions={roles.isLoading ? <Loader2 className="h-4 w-4 animate-spin text-textMuted" /> : <Shield className="h-4 w-4 text-textMuted" />} />
      {roles.isError && isForbidden(roles.error) ? <NotAuthorized onRetry={() => roles.refetch()} /> : roles.isError ? <ErrorState message={apiErrorMessage(roles.error)} onRetry={() => roles.refetch()} /> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-surface p-5">
          <h3 className="text-sm font-semibold text-primary">Roles ({roleRows.length})</h3>
          {roles.isLoading ? <div className="mt-3 h-4 w-1/3 animate-pulse rounded bg-gray-200" /> : roleRows.length === 0 ? <EmptyState icon={Shield} title="No roles" description="Roles are seeded on startup." /> : (
            <ul className="mt-3 space-y-2">
              {roleRows.map((r) => (
                <li key={r.id} className="flex items-center justify-between rounded border border-border px-3 py-2">
                  <div><p className="text-sm font-medium text-primary">{r.name}</p><p className="text-xs text-textMuted">{r.code}</p></div>
                  <span className={`text-xs font-medium ${r.is_active ? 'text-success' : 'text-textMuted'}`}>{r.is_active ? 'Active' : 'Inactive'}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-xl border border-border bg-surface p-5">
          <h3 className="text-sm font-semibold text-primary">Permissions ({permRows.length})</h3>
          {perms.isLoading ? <div className="mt-3 h-4 w-1/3 animate-pulse rounded bg-gray-200" /> : permRows.length === 0 ? <EmptyState icon={Shield} title="No permissions" description="Permissions are seeded on startup." /> : (
            <ul className="mt-3 space-y-1 max-h-96 overflow-y-auto">
              {permRows.map((p) => (
                <li key={p.id} className="flex items-center justify-between px-1 py-1 text-sm">
                  <span className="font-mono text-xs text-primary">{p.code}</span>
                  <span className="text-xs text-textMuted">{p.module ?? '—'}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
