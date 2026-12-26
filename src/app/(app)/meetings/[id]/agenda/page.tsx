'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowLeft, ArrowUp, ListChecks, Loader2, Plus } from 'lucide-react';
import { get, post, put, isForbidden, apiErrorMessage } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';
import { TableSkeleton } from '@/components/ui/LoadingSkeleton';
import type { AgendaItem, Meeting, MeetingAgendaRow } from '@/types';

const AGENDA_ITEM_TYPES = [
  'opening',
  'approval',
  'presentation',
  'discussion',
  'decision',
  'aob',
  'closing',
];

interface DraftItem {
  title: string;
  item_type: string;
  allocated_minutes: string;
}

export default function AgendaBuilderPage() {
  const params = useParams<{ id: string }>();
  const meetingId = params?.id ?? '';
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<DraftItem>({
    title: '',
    item_type: 'discussion',
    allocated_minutes: '',
  });
  const [builderError, setBuilderError] = useState<string | null>(null);
  const [deferTargets, setDeferTargets] = useState<Record<string, string>>({});

  const meetingQuery = useQuery<Meeting>({
    queryKey: ['meetings', 'detail', meetingId],
    queryFn: () => get<Meeting>(`/api/meetings/${meetingId}`),
    enabled: Boolean(meetingId),
  });

  const agendasQuery = useQuery<MeetingAgendaRow[]>({
    queryKey: ['meetings', 'detail', meetingId, 'agendas'],
    queryFn: () => get<MeetingAgendaRow[]>(`/api/meetings/${meetingId}/agendas`),
    enabled: Boolean(meetingId),
  });

  const itemsQuery = useQuery<AgendaItem[]>({
    queryKey: ['meetings', 'detail', meetingId, 'agenda-items'],
    queryFn: () => get<AgendaItem[]>(`/api/meetings/${meetingId}/agenda-items`),
    enabled: Boolean(meetingId),
  });

  const meetingsQuery = useQuery<Meeting[]>({
    queryKey: ['meetings', 'list'],
    queryFn: () => get<Meeting[]>('/api/meetings?page=1&page_size=200'),
  });

  const latestAgenda = (agendasQuery.data ?? []).slice().sort(
    (a, b) => b.version - a.version
  )[0];

  const invalidate = async () => {
    await queryClient.invalidateQueries({
      queryKey: ['meetings', 'detail', meetingId],
    });
  };

  const addItem = useMutation({
    mutationFn: () =>
      post<AgendaItem>(`/api/meetings/${meetingId}/agenda-items`, {
        title: draft.title,
        item_type: draft.item_type || null,
        allocated_minutes: draft.allocated_minutes
          ? Number(draft.allocated_minutes)
          : null,
      }),
    onSuccess: async () => {
      setBuilderError(null);
      setDraft({ title: '', item_type: 'discussion', allocated_minutes: '' });
      await invalidate();
    },
    onError: (error: unknown) => {
      setBuilderError(
        isForbidden(error)
          ? 'Not authorized. meeting.manage is required to build agendas.'
          : apiErrorMessage(error, 'Could not add the agenda item.')
      );
    },
  });

  const classifyItem = useMutation({
    mutationFn: (input: { itemId: string; itemType: string }) =>
      put(`/api/meetings/${meetingId}/agenda-items/${input.itemId}`, {
        item_type: input.itemType,
      }),
    onSuccess: async () => {
      setBuilderError(null);
      await invalidate();
    },
    onError: (error: unknown) => {
      setBuilderError(
        isForbidden(error)
          ? 'Not authorized. meeting.manage is required to classify agenda items.'
          : apiErrorMessage(error, 'Could not classify the agenda item.')
      );
    },
  });

  const reorderItems = useMutation({
    mutationFn: (itemIds: string[]) => {
      if (!latestAgenda) {
        throw new Error('No agenda version exists yet');
      }
      return post(`/api/agendas/${latestAgenda.id}/items/reorder`, {
        item_ids: itemIds,
      });
    },
    onSuccess: async () => {
      setBuilderError(null);
      await invalidate();
    },
    onError: (error: unknown) => {
      setBuilderError(
        isForbidden(error)
          ? 'Not authorized. meeting.manage is required to reorder agenda items.'
          : apiErrorMessage(error, 'Could not reorder the agenda items.')
      );
    },
  });

  const deferItem = useMutation({
    mutationFn: (input: { itemId: string; targetMeetingId: string }) =>
      post(`/api/meetings/${meetingId}/agenda-items/${input.itemId}/defer`, {
        deferred_to_meeting_id: input.targetMeetingId,
      }),
    onSuccess: async () => {
      setBuilderError(null);
      await invalidate();
    },
    onError: (error: unknown) => {
      setBuilderError(
        isForbidden(error)
          ? 'Not authorized. meeting.manage is required to defer agenda items.'
          : apiErrorMessage(error, 'Could not defer the agenda item.')
      );
    },
  });

  const items = itemsQuery.data ?? [];
  const otherMeetings = (meetingsQuery.data ?? []).filter(
    (candidate) => candidate.id !== meetingId
  );

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = items.slice();
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    reorderItems.mutate(next.map((item) => item.id));
  };

  const inputClass =
    'w-full rounded-lg border border-border px-3 py-2 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-primary/30 transition';

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Agenda builder${meetingQuery.data ? ` — ${meetingQuery.data.title}` : ''}`}
        description="Add items, reorder them, classify each item and defer items to a future meeting."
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
          {latestAgenda && (
            <p className="text-sm text-textMuted">
              Latest agenda version: v{latestAgenda.version}
            </p>
          )}

          <section className="bg-surface rounded-xl border border-border p-5 space-y-4">
            <h2 className="text-base font-semibold text-primary">Add agenda item</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input
                value={draft.title}
                onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                className={inputClass}
                placeholder="Item title"
              />
              <select
                value={draft.item_type}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, item_type: e.target.value }))
                }
                className={inputClass}
              >
                {AGENDA_ITEM_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={draft.allocated_minutes}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    allocated_minutes: e.target.value,
                  }))
                }
                className={inputClass}
                placeholder="Allocated minutes"
              />
            </div>
            <button
              onClick={() => {
                if (!draft.title.trim()) return;
                addItem.mutate();
              }}
              disabled={addItem.isPending}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 disabled:opacity-60 transition"
            >
              {addItem.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Add item
            </button>
          </section>

          {builderError && <p className="text-sm text-danger">{builderError}</p>}

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-primary">Agenda items</h2>
            {itemsQuery.isLoading ? (
              <div className="bg-surface rounded-xl border border-border p-4">
                <TableSkeleton rows={4} />
              </div>
            ) : itemsQuery.isError && isForbidden(itemsQuery.error) ? (
              <NotAuthorized onRetry={() => itemsQuery.refetch()} />
            ) : itemsQuery.isError ? (
              <ErrorState
                message={apiErrorMessage(itemsQuery.error)}
                onRetry={() => itemsQuery.refetch()}
              />
            ) : items.length === 0 ? (
              <EmptyState
                icon={ListChecks}
                title="No agenda items"
                description="Add the first agenda item above to start the builder."
              />
            ) : (
              <ul className="space-y-2">
                {items.map((item, index) => (
                  <li
                    key={item.id}
                    className="p-3 rounded-lg border border-border bg-background space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-primary truncate">
                          {item.order_index ?? index + 1}. {item.title}
                        </p>
                        {item.description && (
                          <p className="text-xs text-textMuted">{item.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => moveItem(index, -1)}
                          disabled={index === 0 || reorderItems.isPending}
                          className="p-1.5 rounded-lg border border-border text-primary hover:bg-surface disabled:opacity-40 transition"
                          aria-label="Move item up"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => moveItem(index, 1)}
                          disabled={
                            index === items.length - 1 || reorderItems.isPending
                          }
                          className="p-1.5 rounded-lg border border-border text-primary hover:bg-surface disabled:opacity-40 transition"
                          aria-label="Move item down"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        {item.status && <StatusBadge status={item.status} />}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-textMuted mb-1">
                          Classification
                        </label>
                        <select
                          value={item.item_type ?? ''}
                          onChange={(e) =>
                            classifyItem.mutate({
                              itemId: item.id,
                              itemType: e.target.value,
                            })
                          }
                          className={inputClass}
                        >
                          <option value="">Unclassified</option>
                          {AGENDA_ITEM_TYPES.map((type) => (
                            <option key={type} value={type}>
                              {type}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-textMuted mb-1">
                          Defer to meeting
                        </label>
                        <div className="flex items-center gap-2">
                          <select
                            value={deferTargets[item.id] ?? ''}
                            onChange={(e) =>
                              setDeferTargets((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            className={inputClass}
                          >
                            <option value="">Select target meeting</option>
                            {otherMeetings.map((candidate) => (
                              <option key={candidate.id} value={candidate.id}>
                                {candidate.reference_number ?? candidate.title}
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() => {
                              const targetMeetingId = deferTargets[item.id];
                              if (!targetMeetingId) return;
                              deferItem.mutate({ itemId: item.id, targetMeetingId });
                            }}
                            disabled={
                              !deferTargets[item.id] || deferItem.isPending
                            }
                            className="px-3 py-2 rounded-lg border border-border text-xs font-medium text-primary hover:bg-surface disabled:opacity-40 transition"
                          >
                            Defer
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
