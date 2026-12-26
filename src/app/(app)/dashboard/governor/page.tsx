'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Users2, Clock, CheckSquare } from 'lucide-react';
import { get } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import StatCard from '@/components/ui/StatCard';
import { StatCardSkeleton } from '@/components/ui/LoadingSkeleton';
import ErrorState from '@/components/ui/ErrorState';
import EmptyState from '@/components/ui/EmptyState';
import StatusBadge from '@/components/ui/StatusBadge';
import ConfidentialityBadge from '@/components/ui/ConfidentialityBadge';
import { formatTime, formatDate } from '@/lib/utils';
import type { DiaryEvent, Meeting, PaginatedResponse, CountResponse } from '@/types';

export default function GovernorDashboardPage() {
  const today = useQuery({
    queryKey: ['diary-events', 'today'],
    queryFn: () =>
      get<PaginatedResponse<DiaryEvent>>(
        '/api/diary/events?owner_me=true&date=today'
      ),
  });

  const upcoming = useQuery({
    queryKey: ['meetings', 'upcoming', 5],
    queryFn: () =>
      get<PaginatedResponse<Meeting>>('/api/meetings?status=scheduled&limit=5'),
  });

  const pendingApprovals = useQuery({
    queryKey: ['approvals', 'pending-count'],
    queryFn: () => get<CountResponse>('/api/approvals?pending=true&count=true'),
  });

  const activeResolutions = useQuery({
    queryKey: ['resolutions', 'active-count'],
    queryFn: () =>
      get<CountResponse>('/api/resolutions?status=active&count=true'),
  });

  const statsLoading =
    today.isLoading ||
    upcoming.isLoading ||
    pendingApprovals.isLoading ||
    activeResolutions.isLoading;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Overview"
        description={`Today is ${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`}
      />

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statsLoading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              label="Today's Engagements"
              value={today.data?.total ?? 0}
              icon={CalendarDays}
              color="bg-blue-100"
            />
            <StatCard
              label="Upcoming Meetings"
              value={upcoming.data?.total ?? 0}
              icon={Users2}
              color="bg-emerald-100"
            />
            <StatCard
              label="Pending Approvals"
              value={pendingApprovals.data?.count ?? 0}
              icon={Clock}
              color="bg-yellow-100"
            />
            <StatCard
              label="Active Resolutions"
              value={activeResolutions.data?.count ?? 0}
              icon={CheckSquare}
              color="bg-purple-100"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Engagements */}
        <section className="bg-surface rounded-xl border border-border p-5">
          <h2 className="text-base font-semibold text-primary mb-4">
            Today&apos;s Engagements
          </h2>
          {today.isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse flex gap-3">
                  <div className="h-10 w-16 bg-gray-200 rounded" />
                  <div className="flex-1 space-y-1">
                    <div className="h-4 bg-gray-200 rounded w-3/4" />
                    <div className="h-3 bg-gray-200 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : today.isError ? (
            <ErrorState onRetry={() => today.refetch()} />
          ) : !today.data?.items.length ? (
            <EmptyState
              icon={CalendarDays}
              title="No engagements today"
              description="Your diary is clear for today."
            />
          ) : (
            <ul className="space-y-3">
              {today.data.items.map((event) => (
                <li
                  key={event.id}
                  className="flex gap-3 p-3 rounded-lg bg-background hover:bg-border/30 transition"
                >
                  <div className="flex-shrink-0 text-xs text-textMuted font-medium w-16 pt-0.5">
                    {formatTime(event.startDatetime)}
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

        {/* Upcoming Meetings */}
        <section className="bg-surface rounded-xl border border-border p-5">
          <h2 className="text-base font-semibold text-primary mb-4">
            Upcoming Meetings
          </h2>
          {upcoming.isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse flex gap-3">
                  <div className="flex-1 space-y-1">
                    <div className="h-4 bg-gray-200 rounded w-3/4" />
                    <div className="h-3 bg-gray-200 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : upcoming.isError ? (
            <ErrorState onRetry={() => upcoming.refetch()} />
          ) : !upcoming.data?.items.length ? (
            <EmptyState
              icon={Users2}
              title="No upcoming meetings"
              description="No meetings are currently scheduled."
            />
          ) : (
            <ul className="space-y-3">
              {upcoming.data.items.map((meeting) => (
                <li
                  key={meeting.id}
                  className="p-3 rounded-lg bg-background hover:bg-border/30 transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-textMuted font-mono">
                        {meeting.referenceNumber}
                      </p>
                      <p className="text-sm font-medium text-primary truncate">
                        {meeting.title}
                      </p>
                      <p className="text-xs text-textMuted mt-0.5">
                        {formatDate(meeting.scheduledStart)} ·{' '}
                        {formatTime(meeting.scheduledStart)}
                      </p>
                    </div>
                    <StatusBadge status={meeting.meetingType} />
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
