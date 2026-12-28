'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Settings, Users, Shield, FileSearch, Sliders } from 'lucide-react';
import { get } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';

interface Health { database?: string; status?: string }

const sections = [
  { href: '/admin/users', icon: Users, label: 'User management', description: 'Create, edit, suspend and assign roles to system users.' },
  { href: '/admin/roles', icon: Shield, label: 'Roles & permissions', description: 'View all roles, assigned permissions and role membership.' },
  { href: '/admin/audit', icon: FileSearch, label: 'Audit logs', description: 'Inspect sensitive operations, access events and system changes.' },
  { href: '/admin/settings', icon: Sliders, label: 'System settings', description: 'Configure notification timing, storage, and integration parameters.' },
];

export default function AdminPage() {
  const health = useQuery<Health>({
    queryKey: ['admin', 'health'],
    queryFn: () => get<Health>('/api/admin/health/detailed'),
    retry: 1,
  });

  return (
    <div className="space-y-6">
      <PageHeader title="System administration" description="User management, role configuration, audit logs and system settings." actions={<Settings className="h-4 w-4 text-textMuted" />} />
      <div className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4">
        <span className="text-sm font-medium text-primary">System health:</span>
        {health.isLoading ? (
          <span className="text-sm text-textMuted">Checking…</span>
        ) : health.isError ? (
          <span className="text-sm text-danger">Unable to reach backend</span>
        ) : (
          <span className={`text-sm font-semibold ${health.data?.status === 'ok' ? 'text-success' : 'text-warning'}`}>{health.data?.status ?? 'unknown'} · DB: {health.data?.database ?? '—'}</span>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {sections.map((s) => (
          <Link key={s.href} href={s.href} className="group flex items-start gap-4 rounded-xl border border-border bg-surface p-5 hover:border-primary transition">
            <div className="rounded-lg bg-primary/10 p-3"><s.icon className="h-5 w-5 text-primary" /></div>
            <div>
              <p className="font-semibold text-primary group-hover:underline">{s.label}</p>
              <p className="mt-1 text-sm text-textMuted">{s.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
