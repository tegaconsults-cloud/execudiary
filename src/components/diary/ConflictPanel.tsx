'use client';

import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Loader2, X } from 'lucide-react';
import { post, put, isForbidden, apiErrorMessage } from '@/lib/api-client';
import StatusBadge from '@/components/ui/StatusBadge';
import ConfidentialityBadge from '@/components/ui/ConfidentialityBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';
import { formatDateTime } from '@/lib/utils';
import type {
  DiaryConflictsResponse,
  DiaryEvent,
  SuggestSlotsResponse,
} from '@/types';

interface ConflictPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Window checked for conflicts; ISO strings. */
  start: string;
  end: string;
  /** When supplied, suggested slots can be applied onto this event. */
  event?: DiaryEvent | null;
  participantUserIds?: string[];
}

function durationMinutes(start: string, end: string): number {
  const ms = new Date(end).getTime() - new Date(start).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return 60;
  return Math.max(15, Math.round(ms / 60000));
}

export default function ConflictPanel({
  open,
  onOpenChange,
  start,
  end,
  event,
  participantUserIds = [],
}: ConflictPanelProps) {
  const queryClient = useQueryClient();
  const [applyError, setApplyError] = useState<string | null>(null);
  const enabled = open && Boolean(start && end);

  const conflicts = useQuery<DiaryConflictsResponse>({
    queryKey: ['diary', 'conflicts', start, end, participantUserIds.join(',')],
    queryFn: () =>
      post<DiaryConflictsResponse>('/api/diary/events/conflicts', {
        participant_user_ids: participantUserIds,
        start_datetime: start,
        end_datetime: end,
      }),
    enabled,
  });

  const duration = event
    ? durationMinutes(event.start_datetime, event.end_datetime)
    : durationMinutes(start, end);

  const suggestions = useQuery<SuggestSlotsResponse>({
    queryKey: ['diary', 'suggest-slots', start, duration, participantUserIds.join(',')],
    queryFn: () =>
      post<SuggestSlotsResponse>('/api/diary/events/suggest-slots', {
        participant_user_ids: participantUserIds,
        duration_minutes: duration,
        date_from: start,
        slot_count: 5,
        search_days: 14,
      }),
    enabled,
  });

  const applySlot = useMutation({
    mutationFn: (slot: { start_datetime: string; end_datetime: string }) =>
      put(`/api/diary/events/${event?.id ?? ''}`, {
        start_datetime: slot.start_datetime,
        end_datetime: slot.end_datetime,
      }),
    onSuccess: async () => {
      setApplyError(null);
      await queryClient.invalidateQueries({ queryKey: ['diary'] });
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      setApplyError(apiErrorMessage(error, 'Could not apply the suggested slot.'));
    },
  });

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-40" />
        <Dialog.Content className="fixed right-0 top-0 h-full w-full max-w-xl bg-surface border-l border-border shadow-xl z-50 overflow-y-auto p-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <Dialog.Title className="text-lg font-semibold text-primary">
                Scheduling conflicts
              </Dialog.Title>
              <Dialog.Description className="text-sm text-textMuted">
                Window {formatDateTime(start)} — {formatDateTime(end)}
              </Dialog.Description>
            </div>
            <Dialog.Close
              className="p-1.5 rounded-lg text-textMuted hover:text-primary hover:bg-background transition"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>

          <section className="mb-6">
            <h3 className="text-sm font-semibold text-primary mb-2">
              Conflicts ({conflicts.data?.events.length ?? 0})
            </h3>
            {conflicts.isLoading ? (
              <div className="flex items-center gap-2 text-sm text-textMuted">
                <Loader2 className="h-4 w-4 animate-spin" /> Checking conflicts…
              </div>
            ) : conflicts.isError && isForbidden(conflicts.error) ? (
              <NotAuthorized onRetry={() => conflicts.refetch()} />
            ) : conflicts.isError ? (
              <ErrorState
                message={apiErrorMessage(conflicts.error)}
                onRetry={() => conflicts.refetch()}
              />
            ) : conflicts.data && (conflicts.data.events.length > 0 || conflicts.data.blocking_rules.length > 0) ? (
              <ul className="space-y-2">
                {conflicts.data.events.map((conflict) => (
                  <li
                    key={conflict.id}
                    className="p-3 rounded-lg border border-border bg-background"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-primary">{conflict.title}</p>
                      {conflict.status && <StatusBadge status={conflict.status} />}
                    </div>
                    <p className="text-xs text-textMuted mt-1">
                      {formatDateTime(conflict.start_datetime)} —{' '}
                      {formatDateTime(conflict.end_datetime)}
                    </p>
                    {conflict.confidentiality && (
                      <div className="mt-2">
                        <ConfidentialityBadge level={conflict.confidentiality} />
                      </div>
                    )}
                  </li>
                ))}
                {conflicts.data.blocking_rules.map((rule) => (
                  <li
                    key={rule.id}
                    className="p-3 rounded-lg border border-border bg-background"
                  >
                    <p className="text-sm font-medium text-primary">
                      Blocked availability ({rule.rule_type})
                    </p>
                    <p className="text-xs text-textMuted mt-1">
                      {formatDateTime(rule.start_datetime)} —{' '}
                      {formatDateTime(rule.end_datetime)}
                      {rule.reason ? ` · ${rule.reason}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={CalendarClock}
                title="No conflicts"
                description="Nothing blocks this window for the checked participants."
              />
            )}
          </section>

          <section>
            <h3 className="text-sm font-semibold text-primary mb-2">Suggested slots</h3>
            {suggestions.isLoading ? (
              <div className="flex items-center gap-2 text-sm text-textMuted">
                <Loader2 className="h-4 w-4 animate-spin" /> Searching conflict-free windows…
              </div>
            ) : suggestions.isError && isForbidden(suggestions.error) ? (
              <NotAuthorized onRetry={() => suggestions.refetch()} />
            ) : suggestions.isError ? (
              <ErrorState
                message={apiErrorMessage(suggestions.error)}
                onRetry={() => suggestions.refetch()}
              />
            ) : suggestions.data && suggestions.data.slots.length > 0 ? (
              <ul className="space-y-2">
                {suggestions.data.slots.map((slot) => (
                  <li
                    key={slot.start_datetime}
                    className="flex items-center justify-between gap-3 p-3 rounded-lg border border-border bg-background"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-primary truncate">
                        {formatDateTime(slot.start_datetime)}
                      </p>
                      <p className="text-xs text-textMuted">
                        until {formatDateTime(slot.end_datetime)}
                      </p>
                    </div>
                    {event ? (
                      <button
                        onClick={() =>
                          applySlot.mutate({
                            start_datetime: slot.start_datetime,
                            end_datetime: slot.end_datetime,
                          })
                        }
                        disabled={applySlot.isPending}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-medium hover:bg-primary/90 disabled:opacity-60 transition"
                      >
                        {applySlot.isPending && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        Apply suggested slot
                      </button>
                    ) : (
                      <span className="text-xs text-textMuted">
                        Select an event to apply this slot
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={CalendarClock}
                title="No suggested slots"
                description="No conflict-free working-hours window was found in the searched range."
              />
            )}
          </section>

          {applyError && (
            <p className="mt-4 text-sm text-danger">{applyError}</p>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
