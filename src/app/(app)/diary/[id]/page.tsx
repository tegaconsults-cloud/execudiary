'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Loader2, X } from 'lucide-react';
import { get, post, isForbidden, isNotFound, apiErrorMessage } from '@/lib/api-client';
import { hasPermission } from '@/lib/auth';
import { useAuth } from '@/contexts/AuthContext';
import PageHeader from '@/components/ui/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import ConfidentialityBadge from '@/components/ui/ConfidentialityBadge';
import DataTable from '@/components/ui/DataTable';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';
import { TableSkeleton } from '@/components/ui/LoadingSkeleton';
import ConflictPanel from '@/components/diary/ConflictPanel';
import { formatDateTime } from '@/lib/utils';
import type {
  DiaryEvent,
  EventParticipantRow,
} from '@/types';

const RSVP_STATUSES = ['accepted', 'tentative', 'declined'];

export default function DiaryEventDetailsPage() {
  const params = useParams<{ id: string }>();
  const eventId = params?.id ?? '';
  const { user } = useAuth();
  const permissions = user?.permissions ?? [];
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);
  const [conflictPanelOpen, setConflictPanelOpen] = useState(false);

  const eventQuery = useQuery<DiaryEvent>({
    queryKey: ['diary', 'event', eventId],
    queryFn: () => get<DiaryEvent>(`/api/diary/events/${eventId}`),
    enabled: Boolean(eventId),
  });

  const participantsQuery = useQuery<EventParticipantRow[]>({
    queryKey: ['diary', 'event', eventId, 'participants'],
    queryFn: () =>
      get<EventParticipantRow[]>(`/api/diary/events/${eventId}/participants`),
    enabled: Boolean(eventId),
  });

  const rsvpMutation = useMutation({
    mutationFn: (status: string) =>
      post(`/api/diary/events/${eventId}/participants/${user?.id}/rsvp`, {
        status,
      }),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({
        queryKey: ['diary', 'event', eventId],
      });
    },
    onError: (error: unknown) => {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. Only the invitee or a diary editor can change this RSVP.'
          : apiErrorMessage(error, 'Could not save the RSVP.')
      );
    },
  });

  const approveMutation = useMutation({
    mutationFn: (reject: boolean) =>
      post(`/api/diary/events/${eventId}/approve`, { reject }),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({
        queryKey: ['diary', 'event', eventId],
      });
    },
    onError: (error: unknown) => {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. diary.approve is required to approve appointments.'
          : apiErrorMessage(error, 'Could not record the approval decision.')
      );
    },
  });

  const event = eventQuery.data;
  const participants = participantsQuery.data ?? [];
  const ownParticipant = user
    ? participants.find((participant) => participant.user_id === user.id)
    : undefined;

  const participantColumns = [
    { key: 'user_id', header: 'Participant' },
    { key: 'role', header: 'Role' },
    {
      key: 'invitation_status',
      header: 'RSVP',
      render: (row: EventParticipantRow) => (
        <StatusBadge status={row.invitation_status} />
      ),
    },
    {
      key: 'response_at',
      header: 'Responded',
      render: (row: EventParticipantRow) =>
        row.response_at ? formatDateTime(row.response_at) : '—',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={event?.title ?? 'Appointment details'}
        description="Full appointment record with participants, RSVP state and approval actions."
        actions={
          <Link
            href="/diary"
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm font-medium text-primary hover:bg-background transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to calendar
          </Link>
        }
      />

      {eventQuery.isLoading ? (
        <div className="bg-surface rounded-xl border border-border p-5">
          <TableSkeleton rows={4} />
        </div>
      ) : eventQuery.isError && isForbidden(eventQuery.error) ? (
        <NotAuthorized onRetry={() => eventQuery.refetch()} />
      ) : eventQuery.isError && isNotFound(eventQuery.error) ? (
        <ErrorState
          message="Diary event not found. It may be private or outside your delegation."
          onRetry={() => eventQuery.refetch()}
        />
      ) : eventQuery.isError ? (
        <ErrorState
          message={apiErrorMessage(eventQuery.error)}
          onRetry={() => eventQuery.refetch()}
        />
      ) : event ? (
        <>
          <section className="bg-surface rounded-xl border border-border p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {event.status && <StatusBadge status={event.status} />}
              <ConfidentialityBadge level={event.confidentiality} />
              {event.is_private && (
                <span className="text-xs text-textMuted">Private</span>
              )}
              {event.is_recurring && (
                <span className="text-xs text-textMuted">Recurring</span>
              )}
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-textMuted">Starts</dt>
                <dd className="text-primary">
                  {formatDateTime(event.start_datetime)}
                </dd>
              </div>
              <div>
                <dt className="text-textMuted">Ends</dt>
                <dd className="text-primary">{formatDateTime(event.end_datetime)}</dd>
              </div>
              {event.event_type && (
                <div>
                  <dt className="text-textMuted">Type</dt>
                  <dd className="text-primary">{event.event_type}</dd>
                </div>
              )}
              {event.priority && (
                <div>
                  <dt className="text-textMuted">Priority</dt>
                  <dd className="text-primary">{event.priority}</dd>
                </div>
              )}
              {event.location && (
                <div>
                  <dt className="text-textMuted">Location</dt>
                  <dd className="text-primary">{event.location}</dd>
                </div>
              )}
              {event.recurrence_rule && (
                <div>
                  <dt className="text-textMuted">Recurrence</dt>
                  <dd className="text-primary">{event.recurrence_rule}</dd>
                </div>
              )}
              {event.description && (
                <div className="sm:col-span-2">
                  <dt className="text-textMuted">Description</dt>
                  <dd className="text-primary">{event.description}</dd>
                </div>
              )}
              {event.notes && (
                <div className="sm:col-span-2">
                  <dt className="text-textMuted">Notes</dt>
                  <dd className="text-primary">{event.notes}</dd>
                </div>
              )}
            </dl>
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                onClick={() => setConflictPanelOpen(true)}
                className="px-4 py-2 rounded-lg border border-border text-sm font-medium text-primary hover:bg-background transition"
              >
                Check conflicts
              </button>
              {event.status === 'pending_approval' &&
                hasPermission(permissions, 'diary.approve') && (
                  <>
                    <button
                      onClick={() => approveMutation.mutate(false)}
                      disabled={approveMutation.isPending}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 disabled:opacity-60 transition"
                    >
                      {approveMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Check className="h-4 w-4" />
                      )}
                      Approve
                    </button>
                    <button
                      onClick={() => approveMutation.mutate(true)}
                      disabled={approveMutation.isPending}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-danger text-white text-sm font-medium hover:bg-danger/90 disabled:opacity-60 transition"
                    >
                      <X className="h-4 w-4" />
                      Reject
                    </button>
                  </>
                )}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-primary">Participants</h2>
            {ownParticipant && (
              <div className="flex flex-wrap items-center gap-2 bg-surface border border-border rounded-xl p-4">
                <span className="text-sm text-primary">Your RSVP:</span>
                {RSVP_STATUSES.map((status) => (
                  <button
                    key={status}
                    onClick={() => rsvpMutation.mutate(status)}
                    disabled={rsvpMutation.isPending}
                    className="px-3 py-1.5 rounded-lg border border-border text-sm text-primary hover:bg-background disabled:opacity-60 transition"
                  >
                    {status}
                  </button>
                ))}
                {rsvpMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin text-textMuted" />
                )}
              </div>
            )}
            {actionError && <p className="text-sm text-danger">{actionError}</p>}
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
                title="No participants"
                description="Nobody has been invited to this appointment yet."
              />
            )}
          </section>
        </>
      ) : null}

      <ConflictPanel
        open={conflictPanelOpen}
        onOpenChange={setConflictPanelOpen}
        start={event ? event.start_datetime : new Date().toISOString()}
        end={event ? event.end_datetime : new Date().toISOString()}
        event={event ?? null}
      />
    </div>
  );
}
