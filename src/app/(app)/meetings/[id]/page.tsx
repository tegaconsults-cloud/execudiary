'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FileText, ListChecks, Users2 } from 'lucide-react';
import { get, post, isForbidden, isNotFound, apiErrorMessage } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import DataTable from '@/components/ui/DataTable';
import StatCard from '@/components/ui/StatCard';
import StatusBadge from '@/components/ui/StatusBadge';
import ConfidentialityBadge from '@/components/ui/ConfidentialityBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';
import { TableSkeleton } from '@/components/ui/LoadingSkeleton';
import { formatDateTime } from '@/lib/utils';
import type {
  AgendaItem,
  Meeting,
  MeetingAttendanceRow,
  MemorandumRow,
} from '@/types';

const RSVP_OPTIONS = ['accepted', 'tentative', 'declined'];

function meetingValue(meeting: Meeting | undefined, key: string): string {
  if (!meeting) return '';
  const record = meeting as unknown as Record<string, unknown>;
  const value = record[key];
  return value === null || value === undefined ? '' : String(value);
}

export default function MeetingDetailsPage() {
  const params = useParams<{ id: string }>();
  const meetingId = params?.id ?? '';
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);

  const meetingQuery = useQuery<Meeting>({
    queryKey: ['meetings', 'detail', meetingId],
    queryFn: () => get<Meeting>(`/api/meetings/${meetingId}`),
    enabled: Boolean(meetingId),
  });

  const participantsQuery = useQuery<MeetingAttendanceRow[]>({
    queryKey: ['meetings', 'detail', meetingId, 'participants'],
    queryFn: () =>
      get<MeetingAttendanceRow[]>(`/api/meetings/${meetingId}/participants`),
    enabled: Boolean(meetingId),
  });

  const agendaQuery = useQuery<AgendaItem[]>({
    queryKey: ['meetings', 'detail', meetingId, 'agenda-items'],
    queryFn: () => get<AgendaItem[]>(`/api/meetings/${meetingId}/agenda-items`),
    enabled: Boolean(meetingId),
  });

  const documentsQuery = useQuery<MemorandumRow[]>({
    queryKey: ['meetings', 'detail', meetingId, 'memoranda'],
    queryFn: () => get<MemorandumRow[]>(`/api/meetings/${meetingId}/memoranda`),
    enabled: Boolean(meetingId),
  });

  const rsvpMutation = useMutation({
    mutationFn: (input: { userId: string; status: string }) =>
      post(
        `/api/meetings/${meetingId}/participants/${input.userId}/rsvp`,
        { status: input.status }
      ),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({
        queryKey: ['meetings', 'detail', meetingId],
      });
    },
    onError: (error: unknown) => {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. meeting.manage is required to change RSVP statuses.'
          : apiErrorMessage(error, 'Could not save the RSVP.')
      );
    },
  });

  const meeting = meetingQuery.data;
  const participants = participantsQuery.data ?? [];
  const agendaItems = agendaQuery.data ?? [];
  const memoranda = documentsQuery.data ?? [];

  const attendanceSummary = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const participant of participants) {
      const status = participant.attendance_status ?? 'unrecorded';
      counts[status] = (counts[status] ?? 0) + 1;
    }
    return counts;
  }, [participants]);

  const participantColumns = [
    { key: 'user_id', header: 'Participant' },
    {
      key: 'rsvp_status',
      header: 'RSVP',
      render: (row: MeetingAttendanceRow) =>
        row.rsvp_status ? <StatusBadge status={row.rsvp_status} /> : '—',
    },
    {
      key: 'attendance_status',
      header: 'Attendance',
      render: (row: MeetingAttendanceRow) =>
        row.attendance_status ? (
          <StatusBadge status={row.attendance_status} />
        ) : (
          <StatusBadge status="pending" />
        ),
    },
    {
      key: 'arrival_time',
      header: 'Arrival',
      render: (row: MeetingAttendanceRow) =>
        row.arrival_time ? formatDateTime(row.arrival_time) : '—',
    },
    {
      key: 'rsvp_action',
      header: 'Set RSVP',
      render: (row: MeetingAttendanceRow) => (
        <div className="flex items-center gap-1">
          {RSVP_OPTIONS.map((status) => (
            <button
              key={status}
              onClick={() =>
                rsvpMutation.mutate({ userId: row.user_id, status })
              }
              disabled={rsvpMutation.isPending}
              className="px-2 py-1 rounded border border-border text-xs text-primary hover:bg-background disabled:opacity-60 transition"
            >
              {status}
            </button>
          ))}
        </div>
      ),
    },
  ];

  const renderBody = () => {
    if (meetingQuery.isLoading) {
      return (
        <div className="bg-surface rounded-xl border border-border p-5">
          <TableSkeleton rows={4} />
        </div>
      );
    }
    if (meetingQuery.isError && isForbidden(meetingQuery.error)) {
      return <NotAuthorized onRetry={() => meetingQuery.refetch()} />;
    }
    if (meetingQuery.isError && isNotFound(meetingQuery.error)) {
      return (
        <ErrorState
          message="Meeting not found."
          onRetry={() => meetingQuery.refetch()}
        />
      );
    }
    if (meetingQuery.isError) {
      return (
        <ErrorState
          message={apiErrorMessage(meetingQuery.error)}
          onRetry={() => meetingQuery.refetch()}
        />
      );
    }
    if (!meeting) return null;
    return (
      <>
        <section className="bg-surface rounded-xl border border-border p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {meeting.status && <StatusBadge status={meeting.status} />}
            {meeting.confidentiality && (
              <ConfidentialityBadge level={meeting.confidentiality} />
            )}
            {meeting.is_emergency && (
              <span className="text-xs font-medium text-danger">
                Emergency{meeting.emergency_reason ? ': ' + meeting.emergency_reason : ''}
              </span>
            )}
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-textMuted">Reference</dt>
              <dd className="text-primary">
                {meetingValue(meeting, 'reference_number') || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-textMuted">Type</dt>
              <dd className="text-primary">
                {meetingValue(meeting, 'meeting_type') || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-textMuted">Scheduled start</dt>
              <dd className="text-primary">
                {meetingValue(meeting, 'scheduled_start')
                  ? formatDateTime(meetingValue(meeting, 'scheduled_start'))
                  : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-textMuted">Scheduled end</dt>
              <dd className="text-primary">
                {meetingValue(meeting, 'scheduled_end')
                  ? formatDateTime(meetingValue(meeting, 'scheduled_end'))
                  : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-textMuted">Venue</dt>
              <dd className="text-primary">
                {meetingValue(meeting, 'venue') || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-textMuted">Quorum</dt>
              <dd className="text-primary">
                required {meetingValue(meeting, 'quorum_required') || '—'} · met{' '}
                {meeting.quorum_met ? 'yes' : 'no'}
              </dd>
            </div>
            {meeting.notes && (
              <div className="sm:col-span-2">
                <dt className="text-textMuted">Notes</dt>
                <dd className="text-primary">{meeting.notes}</dd>
              </div>
            )}
          </dl>
          <div className="flex flex-wrap gap-2 pt-2">
            <Link
              href={`/meetings/${meetingId}/agenda`}
              className="px-4 py-2 rounded-lg border border-border text-sm font-medium text-primary hover:bg-background transition"
            >
              Agenda builder
            </Link>
            <Link
              href={`/meetings/${meetingId}/attendance`}
              className="px-4 py-2 rounded-lg border border-border text-sm font-medium text-primary hover:bg-background transition"
            >
              Attendance register
            </Link>
            <Link
              href={`/meetings/${meetingId}/transcription`}
              className="px-4 py-2 rounded-lg border border-border text-sm font-medium text-primary hover:bg-background transition"
            >
              Transcription workspace
            </Link>
            <Link
              href={`/meetings/${meetingId}/intelligence`}
              className="px-4 py-2 rounded-lg border border-border text-sm font-medium text-primary hover:bg-background transition"
            >
              Intelligence
            </Link>
            <Link
              href={`/meetings/${meetingId}/minutes`}
              className="px-4 py-2 rounded-lg border border-border text-sm font-medium text-primary hover:bg-background transition"
            >
              Minutes editor
            </Link>
          </div>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Invited"
            value={participants.length}
            icon={Users2}
            color="bg-blue-100"
          />
          <StatCard
            label="Marked present"
            value={attendanceSummary.present ?? 0}
            icon={Users2}
            color="bg-emerald-100"
          />
          <StatCard
            label="Virtual attendees"
            value={attendanceSummary.virtual ?? 0}
            icon={Users2}
            color="bg-yellow-100"
          />
          <StatCard
            label="Agenda items"
            value={agendaItems.length}
            icon={ListChecks}
            color="bg-orange-100"
          />
        </section>

        {actionError && <p className="text-sm text-danger">{actionError}</p>}

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-primary">
            Participants &amp; RSVP statuses
          </h2>
          {participantsQuery.isLoading ? (
            <div className="bg-surface rounded-xl border border-border p-4">
              <TableSkeleton rows={3} />
            </div>
          ) : participantsQuery.isError && isForbidden(participantsQuery.error) ? (
            <NotAuthorized onRetry={() => participantsQuery.refetch()} />
          ) : participantsQuery.isError ? (
            <ErrorState
              message={apiErrorMessage(participantsQuery.error)}
              onRetry={() => participantsQuery.refetch()}
            />
          ) : participants.length > 0 ? (
            <DataTable
              columns={participantColumns}
              data={participants}
              pagination={{
                page: 1,
                pageSize: participants.length,
                total: participants.length,
                onPageChange: () => undefined,
              }}
            />
          ) : (
            <EmptyState
              icon={Users2}
              title="No participants"
              description="This meeting has no invited participants yet."
            />
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-primary">Agenda</h2>
          {agendaQuery.isLoading ? (
            <div className="bg-surface rounded-xl border border-border p-4">
              <TableSkeleton rows={3} />
            </div>
          ) : agendaQuery.isError && isForbidden(agendaQuery.error) ? (
            <NotAuthorized onRetry={() => agendaQuery.refetch()} />
          ) : agendaQuery.isError ? (
            <ErrorState
              message={apiErrorMessage(agendaQuery.error)}
              onRetry={() => agendaQuery.refetch()}
            />
          ) : agendaItems.length > 0 ? (
            <ul className="space-y-2">
              {agendaItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 p-3 rounded-lg border border-border bg-background"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-primary truncate">
                      {item.item_number ? `${item.item_number}. ` : ''}
                      {item.title}
                    </p>
                    <p className="text-xs text-textMuted">
                      {item.item_type ?? 'unclassified'}
                      {item.allocated_minutes
                        ? ` · ${item.allocated_minutes} min`
                        : ''}
                    </p>
                  </div>
                  {item.status && <StatusBadge status={item.status} />}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={ListChecks}
              title="No agenda items"
              description="Build the agenda from the agenda builder page."
            />
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-primary">
            Documents &amp; memoranda
          </h2>
          {documentsQuery.isLoading ? (
            <div className="bg-surface rounded-xl border border-border p-4">
              <TableSkeleton rows={2} />
            </div>
          ) : documentsQuery.isError && isForbidden(documentsQuery.error) ? (
            <NotAuthorized onRetry={() => documentsQuery.refetch()} />
          ) : documentsQuery.isError ? (
            <ErrorState
              message={apiErrorMessage(documentsQuery.error)}
              onRetry={() => documentsQuery.refetch()}
            />
          ) : memoranda.length > 0 ? (
            <ul className="space-y-2">
              {memoranda.map((memorandum) => (
                <li
                  key={memorandum.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border border-border bg-background"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-primary truncate">
                      {memorandum.title}
                    </p>
                    <p className="text-xs text-textMuted">
                      memorandum
                      {memorandum.agenda_item_id
                        ? ` · linked to agenda item`
                        : ''}
                    </p>
                  </div>
                  <ConfidentialityBadge level={memorandum.classification} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={FileText}
              title="No documents"
              description="No memoranda are attached to this meeting."
            />
          )}
        </section>
      </>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={meeting?.title ?? 'Meeting details'}
        description="Meeting metadata, participants with RSVP statuses, agenda, documents and attendance summary."
        actions={
          <Link
            href="/meetings"
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm font-medium text-primary hover:bg-background transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to meetings
          </Link>
        }
      />
      {renderBody()}
    </div>
  );
}
