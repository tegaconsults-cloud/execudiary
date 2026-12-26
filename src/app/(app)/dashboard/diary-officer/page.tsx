'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Clock, AlertTriangle } from 'lucide-react';
import { get } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import StatCard from '@/components/ui/StatCard';
import { StatCardSkeleton } from '@/components/ui/LoadingSkeleton';
import ErrorState from '@/components/ui/ErrorState';
import EmptyState from '@/components/ui/EmptyState';
import StatusBadge from '@/components/ui/StatusBadge';
import ConfidentialityBadge from '@/components/ui/ConfidentialityBadge';
import { formatDate, formatTime } from '@/lib/utils';
import type { DiaryEvent, DiaryConflict, PaginatedResponse } from '@/types';

export default function DiaryOfficerDashboardPage() {
  const todayTomorrow = useQuery({
    queryKey: ['diary-events', 'today-tomorrow'],
    queryFn: () =>
      get<PaginatedResponse<DiaryEvent>>(
        '/api/diary/events?date_range=today,tomorrow'
      ),
  });

  const pendingApproval = useQuery({
    queryKey: ['diary-events', 'pending-approval'],
    queryFn: () =>
      get<PaginatedResponse<DiaryEvent>>(
        '/api/diary/events?status=pending_approval'
      ),
  });

  const conflicts = useQuery({
    queryKey: ['diary-conflicts'],
    queryFn: () => get<DiaryConflict[]>('/api/diary/conflicts'),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Diary Officer Overview"
        description="Manage and monitor executive diary engagements"
      />

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {todayTomorrow.isLoading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              label="Events (Today & Tomorrow)"
              value={todayTomorrow.data?.total ?? 0}
              icon={CalendarDays}
              color="bg-blue-100"
            />
            <StatCard
              label="Pending Approval"
              value={pendingApproval.data?.total ?? 0}
              icon={Clock}
              color="bg-yellow-100"
            />
            <StatCard
              label="Scheduling Conflicts"
              value={conflicts.data?.length ?? 0}
              icon={AlertTriangle}
              color="bg-red-100"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today & Tomorrow Events */}
        <section className="bg-surface rounded-xl border border-border p-5">
          <h2 className="text-base font-semibold text-primary mb-4">
            Today &amp; Tomorrow
          </h2>
          {todayTomorrow.isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse h-16 bg-gray-200 rounded-lg" />
              ))}
            </div>
          ) : todayTomorrow.isError ? (
            <ErrorState onRetry={() => todayTomorrow.refetch()} />
          ) : !todayTomorrow.data?.items.length ? (
            <EmptyState
              icon={CalendarDays}
              title="No events"
              description="No events scheduled for today or tomorrow."
            />
          ) : (
            <ul className="space-y-2">
              {todayTomorrow.data.items.map((event) => (
                <li
                  key={event.id}
                  className="flex items-start gap-3 p-3 rounded-lg bg-background hover:bg-border/30 transition"
                >
                  <div className="flex-shrink-0 text-xs text-textMuted font-medium w-16">
                    <div>{formatDate(event.startDatetime)}</div>
                    <div>{formatTime(event.startDatetime)}</div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-primary truncate">
                      {event.title}
                    </p>
                    <div className="mt-1 flex items-center gap-2 flex-wrap">
                      <StatusBadge status={event.status} />
                      <ConfidentialityBadge level={event.confidentiality} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Conflicts */}
        <section className="bg-surface rounded-xl border border-border p-5">
          <h2 className="text-base font-semibold text-primary mb-4 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-warning" />
            Scheduling Conflicts
          </h2>
          {conflicts.isLoading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="animate-pulse h-14 bg-gray-200 rounded-lg" />
              ))}
            </div>
          ) : conflicts.isError ? (
            <ErrorState onRetry={() => conflicts.refetch()} />
          ) : !conflicts.data?.length ? (
            <EmptyState
              icon={CalendarDays}
              title="No conflicts"
              description="The diary has no scheduling conflicts."
            />
          ) : (
            <ul className="space-y-2">
              {conflicts.data.map((conflict, idx) => (
                <li
                  key={idx}
                  className="p-3 rounded-lg bg-red-50 border border-red-200"
                >
                  <p className="text-xs font-semibold text-danger mb-1">
                    Overlap: {formatTime(conflict.overlapStart)} –{' '}
                    {formatTime(conflict.overlapEnd)}
                  </p>
                  <p className="text-sm text-primary">{conflict.event1Title}</p>
                  <p className="text-sm text-primary">{conflict.event2Title}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Pending Approvals */}
      {(pendingApproval.data?.items.length ?? 0) > 0 && (
        <section className="bg-surface rounded-xl border border-border p-5">
          <h2 className="text-base font-semibold text-primary mb-4">
            Pending Approval
          </h2>
          <ul className="space-y-2">
            {pendingApproval.data!.items.map((event) => (
              <li
                key={event.id}
                className="flex items-start justify-between gap-2 p-3 rounded-lg bg-yellow-50 border border-yellow-200 hover:bg-yellow-100 transition"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-primary truncate">
                    {event.title}
                  </p>
                  <p className="text-xs text-textMuted">
                    {formatDate(event.startDatetime)} ·{' '}
                    {formatTime(event.startDatetime)}
                  </p>
                </div>
                <StatusBadge status={event.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
