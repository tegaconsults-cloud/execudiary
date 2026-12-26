'use client';

import { useQuery } from '@tanstack/react-query';
import { Users, Activity, HardDrive, AlertTriangle } from 'lucide-react';
import { get } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import StatCard from '@/components/ui/StatCard';
import { StatCardSkeleton } from '@/components/ui/LoadingSkeleton';
import ErrorState from '@/components/ui/ErrorState';
import EmptyState from '@/components/ui/EmptyState';
import StatusBadge from '@/components/ui/StatusBadge';
import { formatDateTime } from '@/lib/utils';
import type { AdminStats, BackgroundJob, AuditLog, PaginatedResponse } from '@/types';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export default function AdminDashboardPage() {
  const stats = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => get<AdminStats>('/api/admin/stats'),
  });

  const jobs = useQuery({
    queryKey: ['admin', 'jobs'],
    queryFn: () => get<BackgroundJob[]>('/api/admin/jobs'),
  });

  const auditLogs = useQuery({
    queryKey: ['audit', 'high-risk'],
    queryFn: () =>
      get<PaginatedResponse<AuditLog>>(
        '/api/audit/logs?risk_level=high&limit=10'
      ),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Administration"
        description="Platform health and security overview"
      />

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {stats.isLoading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : stats.isError ? (
          <div className="col-span-3">
            <ErrorState onRetry={() => stats.refetch()} />
          </div>
        ) : (
          <>
            <StatCard
              label="Total Users"
              value={stats.data?.userCount ?? 0}
              icon={Users}
              color="bg-blue-100"
            />
            <StatCard
              label="Active Sessions"
              value={stats.data?.activeSessions ?? 0}
              icon={Activity}
              color="bg-emerald-100"
            />
            <StatCard
              label="Storage Used"
              value={formatBytes(stats.data?.storageUsageBytes ?? 0)}
              icon={HardDrive}
              color="bg-purple-100"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Background Jobs */}
        <section className="bg-surface rounded-xl border border-border p-5">
          <h2 className="text-base font-semibold text-primary mb-4">
            Background Jobs
          </h2>
          {jobs.isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse h-12 bg-gray-200 rounded-lg" />
              ))}
            </div>
          ) : jobs.isError ? (
            <ErrorState onRetry={() => jobs.refetch()} />
          ) : !jobs.data?.length ? (
            <EmptyState
              icon={Activity}
              title="No background jobs"
              description="No background jobs are registered."
            />
          ) : (
            <ul className="space-y-2">
              {jobs.data.map((job) => (
                <li
                  key={job.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-lg bg-background hover:bg-border/30 transition"
                >
                  <div>
                    <p className="text-sm font-medium text-primary">{job.name}</p>
                    {job.lastRunAt && (
                      <p className="text-xs text-textMuted">
                        Last run: {formatDateTime(job.lastRunAt)}
                      </p>
                    )}
                  </div>
                  <StatusBadge status={job.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* High-Risk Audit Logs */}
        <section className="bg-surface rounded-xl border border-border p-5">
          <h2 className="text-base font-semibold text-primary mb-4 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-danger" />
            Recent Security Events
          </h2>
          {auditLogs.isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse h-12 bg-gray-200 rounded-lg" />
              ))}
            </div>
          ) : auditLogs.isError ? (
            <ErrorState onRetry={() => auditLogs.refetch()} />
          ) : !auditLogs.data?.items.length ? (
            <EmptyState
              icon={AlertTriangle}
              title="No high-risk events"
              description="No high-risk security events in recent logs."
            />
          ) : (
            <ul className="space-y-2">
              {auditLogs.data.items.map((log) => (
                <li
                  key={log.id}
                  className="p-3 rounded-lg bg-red-50 border border-red-100 hover:bg-red-100 transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-primary">
                        {log.action}
                      </p>
                      <p className="text-xs text-textMuted">
                        {log.resourceType}
                        {log.resourceId && ` · ${log.resourceId.slice(0, 8)}`}
                      </p>
                    </div>
                    <span className="text-xs text-textMuted whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
