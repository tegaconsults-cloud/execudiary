'use client';

import { useQuery } from '@tanstack/react-query';
import { Users2, Mic, FileText, FolderOpen } from 'lucide-react';
import { get } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import StatCard from '@/components/ui/StatCard';
import { StatCardSkeleton } from '@/components/ui/LoadingSkeleton';
import ErrorState from '@/components/ui/ErrorState';
import EmptyState from '@/components/ui/EmptyState';
import StatusBadge from '@/components/ui/StatusBadge';
import { formatDate, formatTime } from '@/lib/utils';
import type {
  Meeting,
  Transcription,
  Document,
  PaginatedResponse,
  CountResponse,
} from '@/types';

export default function SecretariatDashboardPage() {
  const scheduledMeetings = useQuery({
    queryKey: ['meetings', 'scheduled'],
    queryFn: () =>
      get<PaginatedResponse<Meeting>>('/api/meetings?status=scheduled&limit=10'),
  });

  const processingTranscriptions = useQuery({
    queryKey: ['transcriptions', 'processing'],
    queryFn: () =>
      get<PaginatedResponse<Transcription>>('/api/transcriptions?status=processing'),
  });

  const minutesUnderReview = useQuery({
    queryKey: ['minutes', 'under-review-count'],
    queryFn: () =>
      get<CountResponse>('/api/minutes?status=under_review&count=true'),
  });

  const recentDocuments = useQuery({
    queryKey: ['documents', 'recent'],
    queryFn: () =>
      get<PaginatedResponse<Document>>('/api/documents?recent=true&limit=5'),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Secretariat Overview"
        description="Cabinet Secretariat Dashboard"
      />

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {scheduledMeetings.isLoading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              label="Scheduled Meetings"
              value={scheduledMeetings.data?.total ?? 0}
              icon={Users2}
              color="bg-blue-100"
            />
            <StatCard
              label="Processing Transcriptions"
              value={processingTranscriptions.data?.total ?? 0}
              icon={Mic}
              color="bg-yellow-100"
            />
            <StatCard
              label="Minutes Under Review"
              value={minutesUnderReview.data?.count ?? 0}
              icon={FileText}
              color="bg-orange-100"
            />
            <StatCard
              label="Recent Documents"
              value={recentDocuments.data?.total ?? 0}
              icon={FolderOpen}
              color="bg-emerald-100"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Scheduled Meetings */}
        <section className="bg-surface rounded-xl border border-border p-5">
          <h2 className="text-base font-semibold text-primary mb-4">
            Scheduled Meetings
          </h2>
          {scheduledMeetings.isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="animate-pulse h-14 bg-gray-200 rounded-lg"
                />
              ))}
            </div>
          ) : scheduledMeetings.isError ? (
            <ErrorState onRetry={() => scheduledMeetings.refetch()} />
          ) : !scheduledMeetings.data?.items.length ? (
            <EmptyState
              icon={Users2}
              title="No scheduled meetings"
              description="No meetings are currently scheduled."
            />
          ) : (
            <ul className="space-y-2">
              {scheduledMeetings.data.items.map((meeting) => (
                <li
                  key={meeting.id}
                  className="flex items-start justify-between gap-2 p-3 rounded-lg bg-background hover:bg-border/30 transition"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-primary truncate">
                      {meeting.title}
                    </p>
                    <p className="text-xs text-textMuted">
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

        {/* Recent Documents */}
        <section className="bg-surface rounded-xl border border-border p-5">
          <h2 className="text-base font-semibold text-primary mb-4">
            Recent Documents
          </h2>
          {recentDocuments.isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="animate-pulse h-10 bg-gray-200 rounded-lg"
                />
              ))}
            </div>
          ) : recentDocuments.isError ? (
            <ErrorState onRetry={() => recentDocuments.refetch()} />
          ) : !recentDocuments.data?.items.length ? (
            <EmptyState
              icon={FolderOpen}
              title="No recent documents"
              description="No documents have been uploaded recently."
            />
          ) : (
            <ul className="space-y-2">
              {recentDocuments.data.items.map((doc) => (
                <li
                  key={doc.id}
                  className="flex items-center gap-3 p-3 rounded-lg bg-background hover:bg-border/30 transition"
                >
                  <FolderOpen className="h-4 w-4 text-textMuted flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-primary truncate">
                      {doc.title}
                    </p>
                    <p className="text-xs text-textMuted">
                      {formatDate(doc.createdAt)}
                    </p>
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
