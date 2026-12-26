'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarDays, CheckSquare, Stamp } from 'lucide-react';
import { get } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import StatCard from '@/components/ui/StatCard';
import { StatCardSkeleton } from '@/components/ui/LoadingSkeleton';
import ErrorState from '@/components/ui/ErrorState';
import EmptyState from '@/components/ui/EmptyState';
import StatusBadge from '@/components/ui/StatusBadge';
import { formatDate, formatTime } from '@/lib/utils';
import type { DiaryEvent, ActionItem, Resolution, PaginatedResponse } from '@/types';

export default function CommissionerDashboardPage() {
  const upcomingEvents = useQuery({
    queryKey: ['diary-events', 'upcoming'],
    queryFn: () =>
      get<PaginatedResponse<DiaryEvent>>(
        '/api/diary/events?owner_me=true&upcoming=true'
      ),
  });

  const myActions = useQuery({
    queryKey: ['actions', 'in-progress'],
    queryFn: () =>
      get<PaginatedResponse<ActionItem>>(
        '/api/actions?assigned_to_me=true&status=in_progress'
      ),
  });

  const ministryResolutions = useQuery({
    queryKey: ['resolutions', 'ministry'],
    queryFn: () =>
      get<PaginatedResponse<Resolution>>('/api/resolutions?my_ministry=true'),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Commissioner Overview"
        description="Your executive dashboard"
      />

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {upcomingEvents.isLoading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              label="Upcoming Engagements"
              value={upcomingEvents.data?.total ?? 0}
              icon={CalendarDays}
              color="bg-blue-100"
            />
            <StatCard
              label="Actions In Progress"
              value={myActions.data?.total ?? 0}
              icon={CheckSquare}
              color="bg-yellow-100"
            />
            <StatCard
              label="Ministry Resolutions"
              value={ministryResolutions.data?.total ?? 0}
              icon={Stamp}
              color="bg-purple-100"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Engagements */}
        <section className="bg-surface rounded-xl border border-border p-5">
          <h2 className="text-base font-semibold text-primary mb-4">
            Upcoming Engagements
          </h2>
          {upcomingEvents.isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse h-14 bg-gray-200 rounded-lg" />
              ))}
            </div>
          ) : upcomingEvents.isError ? (
            <ErrorState onRetry={() => upcomingEvents.refetch()} />
          ) : !upcomingEvents.data?.items.length ? (
            <EmptyState
              icon={CalendarDays}
              title="No upcoming engagements"
              description="Your diary is clear."
            />
          ) : (
            <ul className="space-y-2">
              {upcomingEvents.data.items.map((event) => (
                <li
                  key={event.id}
                  className="flex items-start justify-between gap-2 p-3 rounded-lg bg-background hover:bg-border/30 transition"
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
          )}
        </section>

        {/* My Actions */}
        <section className="bg-surface rounded-xl border border-border p-5">
          <h2 className="text-base font-semibold text-primary mb-4">
            My Actions
          </h2>
          {myActions.isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse h-14 bg-gray-200 rounded-lg" />
              ))}
            </div>
          ) : myActions.isError ? (
            <ErrorState onRetry={() => myActions.refetch()} />
          ) : !myActions.data?.items.length ? (
            <EmptyState
              icon={CheckSquare}
              title="No actions in progress"
              description="You have no pending action items."
            />
          ) : (
            <ul className="space-y-2">
              {myActions.data.items.map((action) => (
                <li
                  key={action.id}
                  className="p-3 rounded-lg bg-background hover:bg-border/30 transition"
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <p className="text-sm font-medium text-primary truncate">
                      {action.title}
                    </p>
                    <StatusBadge status={action.priority} />
                  </div>
                  {/* Progress bar */}
                  <div className="w-full bg-border rounded-full h-1.5 mt-2">
                    <div
                      className="bg-success h-1.5 rounded-full transition-all"
                      style={{ width: `${action.completionPercentage}%` }}
                    />
                  </div>
                  <p className="text-xs text-textMuted mt-1">
                    {action.completionPercentage}% complete
                    {action.deadline && ` · Due ${formatDate(action.deadline)}`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
