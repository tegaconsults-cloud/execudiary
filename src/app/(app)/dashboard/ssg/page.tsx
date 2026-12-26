'use client';

import { useQuery } from '@tanstack/react-query';
import { Users2, FileText, ListChecks, Stamp } from 'lucide-react';
import { get } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import StatCard from '@/components/ui/StatCard';
import { StatCardSkeleton } from '@/components/ui/LoadingSkeleton';
import ErrorState from '@/components/ui/ErrorState';
import EmptyState from '@/components/ui/EmptyState';
import StatusBadge from '@/components/ui/StatusBadge';
import { formatDate, formatTime } from '@/lib/utils';
import type { Meeting, PaginatedResponse, CountResponse } from '@/types';

export default function SsgDashboardPage() {
  const excoMeetings = useQuery({
    queryKey: ['meetings', 'exco'],
    queryFn: () =>
      get<PaginatedResponse<Meeting>>('/api/meetings?type=exco&limit=10'),
  });

  const draftMeetings = useQuery({
    queryKey: ['meetings', 'draft-count'],
    queryFn: () =>
      get<CountResponse>('/api/meetings?status=draft&count=true'),
  });

  const pendingAgendaItems = useQuery({
    queryKey: ['agenda-items', 'pending-count'],
    queryFn: () =>
      get<CountResponse>('/api/agenda-items?status=pending&count=true'),
  });

  const draftResolutions = useQuery({
    queryKey: ['resolutions', 'draft-count'],
    queryFn: () =>
      get<CountResponse>('/api/resolutions?status=draft&count=true'),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="SSG Overview"
        description="State Government Secretariat Dashboard"
      />

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {excoMeetings.isLoading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              label="EXCO Meetings"
              value={excoMeetings.data?.total ?? 0}
              icon={Users2}
              color="bg-blue-100"
            />
            <StatCard
              label="Meetings Pending Admin"
              value={draftMeetings.data?.count ?? 0}
              icon={FileText}
              color="bg-yellow-100"
            />
            <StatCard
              label="Agenda Items Pending"
              value={pendingAgendaItems.data?.count ?? 0}
              icon={ListChecks}
              color="bg-orange-100"
            />
            <StatCard
              label="Resolutions Pending"
              value={draftResolutions.data?.count ?? 0}
              icon={Stamp}
              color="bg-purple-100"
            />
          </>
        )}
      </div>

      {/* EXCO Calendar */}
      <section className="bg-surface rounded-xl border border-border p-5">
        <h2 className="text-base font-semibold text-primary mb-4">
          EXCO Calendar
        </h2>
        {excoMeetings.isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse h-16 bg-gray-200 rounded-lg" />
            ))}
          </div>
        ) : excoMeetings.isError ? (
          <ErrorState onRetry={() => excoMeetings.refetch()} />
        ) : !excoMeetings.data?.items.length ? (
          <EmptyState
            icon={Users2}
            title="No EXCO meetings scheduled"
            description="No EXCO meetings are currently on the calendar."
          />
        ) : (
          <ul className="space-y-3">
            {excoMeetings.data.items.map((meeting) => (
              <li
                key={meeting.id}
                className="flex items-start justify-between gap-4 p-3 rounded-lg bg-background hover:bg-border/30 transition"
              >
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
                <StatusBadge status={meeting.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
