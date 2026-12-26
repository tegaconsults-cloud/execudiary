'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Loader2, Users2, XCircle } from 'lucide-react';
import { get, post, isForbidden, apiErrorMessage } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import StatCard from '@/components/ui/StatCard';
import StatusBadge from '@/components/ui/StatusBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';
import { TableSkeleton } from '@/components/ui/LoadingSkeleton';
import { formatDateTime } from '@/lib/utils';
import type {
  Meeting,
  MeetingAttendanceRow,
  QuorumResponse,
} from '@/types';

const ATTENDANCE_STATUSES = ['present', 'virtual', 'absent', 'excused'];

interface RegisterDraft {
  attendance_status: string;
  arrival_time: string;
  departure_time: string;
}

function emptyDraft(): RegisterDraft {
  return { attendance_status: 'present', arrival_time: '', departure_time: '' };
}

export default function AttendanceRegisterPage() {
  const params = useParams<{ id: string }>();
  const meetingId = params?.id ?? '';
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, RegisterDraft>>({});
  const [registerError, setRegisterError] = useState<string | null>(null);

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

  const quorumMutation = useMutation({
    mutationFn: () =>
      post<QuorumResponse>(`/api/attendance/meetings/${meetingId}/quorum`),
    onSuccess: async () => {
      setRegisterError(null);
      await queryClient.invalidateQueries({
        queryKey: ['meetings', 'detail', meetingId],
      });
      await queryClient.invalidateQueries({ queryKey: ['meetings', 'list'] });
    },
    onError: (error: unknown) => {
      setRegisterError(
        isForbidden(error)
          ? 'Not authorized. meeting.manage is required to compute quorum.'
          : apiErrorMessage(error, 'Could not compute the quorum.')
      );
    },
  });

  const registerMutation = useMutation({
    mutationFn: (input: { userId: string; draft: RegisterDraft }) =>
      post(`/api/attendance/meetings/${meetingId}/register`, {
        user_id: input.userId,
        attendance_status: input.draft.attendance_status,
        arrival_time: input.draft.arrival_time
          ? new Date(input.draft.arrival_time).toISOString()
          : null,
        departure_time: input.draft.departure_time
          ? new Date(input.draft.departure_time).toISOString()
          : null,
      }),
    onSuccess: async () => {
      setRegisterError(null);
      await queryClient.invalidateQueries({
        queryKey: ['meetings', 'detail', meetingId],
      });
    },
    onError: (error: unknown) => {
      setRegisterError(
        isForbidden(error)
          ? 'Not authorized. meeting.manage is required to record attendance.'
          : apiErrorMessage(error, 'Could not save the attendance entry.')
      );
    },
  });

  const meeting = meetingQuery.data;
  const participants = participantsQuery.data ?? [];
  const present = participants.filter(
    (participant) => participant.attendance_status === 'present'
  ).length;
  const virtual = participants.filter(
    (participant) => participant.attendance_status === 'virtual'
  ).length;
  const counted = present + virtual;
  const required = meeting?.quorum_required ?? meeting?.quorumRequired ?? null;
  const quorumMet =
    meeting?.quorum_met ?? meeting?.quorumMet ?? null;

  const draftFor = (userId: string): RegisterDraft =>
    drafts[userId] ?? emptyDraft();

  const updateDraft = (userId: string, patch: Partial<RegisterDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [userId]: { ...draftFor(userId), ...patch },
    }));
  };

  const inputClass =
    'w-full rounded-lg border border-border px-3 py-2 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-primary/30 transition';

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Attendance register${meeting ? ` — ${meeting.title}` : ''}`}
        description="Mark attendees present or virtual, record arrival and departure, and track quorum."
        actions={
          <Link
            href={`/meetings/${meetingId}`}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm font-medium text-primary hover:bg-background transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to meeting
          </Link>
        }
      />

      {meetingQuery.isError && isForbidden(meetingQuery.error) ? (
        <NotAuthorized onRetry={() => meetingQuery.refetch()} />
      ) : meetingQuery.isError ? (
        <ErrorState
          message={apiErrorMessage(meetingQuery.error)}
          onRetry={() => meetingQuery.refetch()}
        />
      ) : (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Marked present"
              value={present}
              icon={Users2}
              color="bg-emerald-100"
            />
            <StatCard
              label="Virtual attendees"
              value={virtual}
              icon={Users2}
              color="bg-yellow-100"
            />
            <StatCard
              label="Counted for quorum"
              value={counted}
              icon={CheckCircle2}
              color="bg-blue-100"
            />
            <StatCard
              label="Quorum required"
              value={required ?? '—'}
              icon={Users2}
              color="bg-orange-100"
            />
          </section>

          <section className="bg-surface rounded-xl border border-border p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-primary">
                Quorum indicator
              </h2>
              <button
                onClick={() => quorumMutation.mutate()}
                disabled={quorumMutation.isPending}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 disabled:opacity-60 transition"
              >
                {quorumMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Recalculate quorum
              </button>
            </div>
            {quorumMutation.data ? (
              <p className="flex items-center gap-2 text-sm text-primary">
                {quorumMutation.data.quorum_met ? (
                  <CheckCircle2 className="h-5 w-5 text-success" />
                ) : (
                  <XCircle className="h-5 w-5 text-danger" />
                )}
                {quorumMutation.data.counted_present} counted (present{' '}
                {quorumMutation.data.present_count} + virtual{' '}
                {quorumMutation.data.virtual_count}) against required{' '}
                {quorumMutation.data.quorum_required ?? '—'} — quorum{' '}
                {quorumMutation.data.quorum_met ? 'met' : 'not met'}
              </p>
            ) : quorumMet === null || quorumMet === undefined ? (
              <p className="text-sm text-textMuted">
                Quorum has not been computed for this meeting yet.
              </p>
            ) : (
              <p className="flex items-center gap-2 text-sm text-primary">
                {quorumMet ? (
                  <CheckCircle2 className="h-5 w-5 text-success" />
                ) : (
                  <XCircle className="h-5 w-5 text-danger" />
                )}
                Persisted quorum state: {quorumMet ? 'met' : 'not met'} ({counted}{' '}
                counted against {required ?? '—'} required)
              </p>
            )}
          </section>

          {registerError && <p className="text-sm text-danger">{registerError}</p>}

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-primary">
              Attendance register
            </h2>
            {participantsQuery.isLoading ? (
              <div className="bg-surface rounded-xl border border-border p-4">
                <TableSkeleton rows={4} />
              </div>
            ) : participantsQuery.isError && isForbidden(participantsQuery.error) ? (
              <NotAuthorized onRetry={() => participantsQuery.refetch()} />
            ) : participantsQuery.isError ? (
              <ErrorState
                message={apiErrorMessage(participantsQuery.error)}
                onRetry={() => participantsQuery.refetch()}
              />
            ) : participants.length === 0 ? (
              <EmptyState
                icon={Users2}
                title="No participants"
                description="Invite participants before recording attendance."
              />
            ) : (
              <ul className="space-y-3">
                {participants.map((participant) => {
                  const draft = draftFor(participant.user_id);
                  return (
                    <li
                      key={participant.id}
                      className="p-4 rounded-lg border border-border bg-background space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-primary truncate">
                            {participant.user_id}
                          </p>
                          <p className="text-xs text-textMuted">
                            RSVP{' '}
                            {participant.rsvp_status
                              ? participant.rsvp_status
                              : 'pending'}
                            {participant.arrival_time
                              ? ` · arrived ${formatDateTime(participant.arrival_time)}`
                              : ''}
                            {participant.departure_time
                              ? ` · departed ${formatDateTime(participant.departure_time)}`
                              : ''}
                          </p>
                        </div>
                        {participant.attendance_status ? (
                          <StatusBadge status={participant.attendance_status} />
                        ) : (
                          <StatusBadge status="pending" />
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <select
                          value={draft.attendance_status}
                          onChange={(e) =>
                            updateDraft(participant.user_id, {
                              attendance_status: e.target.value,
                            })
                          }
                          className={inputClass}
                        >
                          {ATTENDANCE_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              Mark {status}
                            </option>
                          ))}
                        </select>
                        <input
                          type="datetime-local"
                          value={draft.arrival_time}
                          onChange={(e) =>
                            updateDraft(participant.user_id, {
                              arrival_time: e.target.value,
                            })
                          }
                          className={inputClass}
                          placeholder="Arrival"
                        />
                        <input
                          type="datetime-local"
                          value={draft.departure_time}
                          onChange={(e) =>
                            updateDraft(participant.user_id, {
                              departure_time: e.target.value,
                            })
                          }
                          className={inputClass}
                          placeholder="Departure"
                        />
                        <button
                          onClick={() =>
                            registerMutation.mutate({
                              userId: participant.user_id,
                              draft,
                            })
                          }
                          disabled={registerMutation.isPending}
                          className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 disabled:opacity-60 transition"
                        >
                          Save entry
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
