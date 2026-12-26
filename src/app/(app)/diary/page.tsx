'use client';

import { useMemo, useState, type ComponentType } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import { AlertTriangle, Loader2, Pencil, Plus, X } from 'lucide-react';
import { get, post, put, isForbidden, apiErrorMessage } from '@/lib/api-client';
import { hasPermission } from '@/lib/auth';
import { useAuth } from '@/contexts/AuthContext';
import PageHeader from '@/components/ui/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import ConfidentialityBadge from '@/components/ui/ConfidentialityBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';
import { CalendarSkeleton } from '@/components/ui/LoadingSkeleton';
import ConflictPanel from '@/components/diary/ConflictPanel';
import { formatDateTime } from '@/lib/utils';
import type { DiaryEvent, DiaryEventMutationResponse } from '@/types';

// FullCalendar touches browser-only APIs while rendering, so it is loaded
// client-side only.
const FullCalendar = dynamic(() => import('@fullcalendar/react'), {
  ssr: false,
}) as unknown as ComponentType<Record<string, unknown>>;

const EVENT_TYPES = [
  'appointment',
  'meeting',
  'trip',
  'government_event',
  'public_holiday',
];
const PRIORITIES = ['routine', 'high', 'urgent', 'emergency'];
const CONFIDENTIALITY_LEVELS = [
  'general',
  'official',
  'confidential',
  'highly_confidential',
];
const WEEKDAY_CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

const appointmentSchema = z
  .object({
    title: z.string().min(1, 'Title is required'),
    description: z.string().optional(),
    event_type: z.string().min(1, 'Event type is required'),
    priority: z.string().min(1, 'Priority is required'),
    location: z.string().optional(),
    start_datetime: z.string().min(1, 'Start date and time are required'),
    end_datetime: z.string().min(1, 'End date and time are required'),
    confidentiality: z.string().min(1, 'Confidentiality is required'),
    is_private: z.boolean(),
    requires_approval: z.boolean(),
    is_recurring: z.boolean(),
    recurrence_freq: z.string().optional(),
    recurrence_interval: z.string().optional(),
    recurrence_byday: z.array(z.string()).optional(),
    recurrence_until: z.string().optional(),
    recurrence_count: z.string().optional(),
  })
  .refine(
    (values) =>
      !values.start_datetime ||
      !values.end_datetime ||
      new Date(values.end_datetime) > new Date(values.start_datetime),
    { message: 'End must be after start', path: ['end_datetime'] }
  );

type AppointmentFormValues = z.infer<typeof appointmentSchema>;

function buildRecurrenceRule(values: AppointmentFormValues): string | null {
  if (!values.is_recurring || !values.recurrence_freq) return null;
  const parts = [
    `FREQ=${values.recurrence_freq}`,
    `INTERVAL=${Math.max(1, Number(values.recurrence_interval || 1))}`,
  ];
  if (values.recurrence_freq === 'WEEKLY' && values.recurrence_byday?.length) {
    parts.push(`BYDAY=${values.recurrence_byday.join(',')}`);
  }
  const count = Number(values.recurrence_count || 0);
  if (count > 0) {
    parts.push(`COUNT=${count}`);
  } else if (values.recurrence_until) {
    parts.push(`UNTIL=${values.recurrence_until.replace(/-/g, '')}`);
  }
  return parts.join(';');
}

function toLocalInputValue(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

interface ModalState {
  mode: 'create' | 'edit';
  event?: DiaryEvent;
}

export default function DiaryCalendarPage() {
  const { user } = useAuth();
  const permissions = user?.permissions ?? [];
  const queryClient = useQueryClient();

  const [range, setRange] = useState(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    start.setDate(start.getDate() - 7);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    end.setDate(end.getDate() + 7);
    return { start: start.toISOString(), end: end.toISOString() };
  });
  const [modal, setModal] = useState<ModalState | null>(null);
  const [selected, setSelected] = useState<DiaryEvent | null>(null);
  const [conflictPanelOpen, setConflictPanelOpen] = useState(false);
  const [conflictTarget, setConflictTarget] = useState<DiaryEvent | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const eventsQuery = useQuery<DiaryEvent[]>({
    queryKey: ['diary', 'events', range.start, range.end],
    queryFn: () =>
      get<DiaryEvent[]>(
        `/api/diary/events?start=${encodeURIComponent(
          range.start
        )}&end=${encodeURIComponent(range.end)}&page_size=200`
      ),
  });

  const calendarEvents = useMemo(
    () =>
      (eventsQuery.data ?? []).map((event) => ({
        id: event.id,
        title: event.title,
        start: event.start_datetime,
        end: event.end_datetime,
        allDay: Boolean(event.is_all_day ?? false),
      })),
    [eventsQuery.data]
  );

  const form = useForm<AppointmentFormValues>({
    resolver: zodResolver(appointmentSchema),
    defaultValues: {
      title: '',
      description: '',
      event_type: 'appointment',
      priority: 'routine',
      location: '',
      start_datetime: '',
      end_datetime: '',
      confidentiality: 'general',
      is_private: false,
      requires_approval: false,
      is_recurring: false,
      recurrence_freq: 'WEEKLY',
      recurrence_interval: '1',
      recurrence_byday: [],
      recurrence_until: '',
      recurrence_count: '',
    },
  });

  const openCreateModal = () => {
    setFormError(null);
    const now = new Date();
    const later = new Date(now.getTime() + 60 * 60 * 1000);
    form.reset({
      title: '',
      description: '',
      event_type: 'appointment',
      priority: 'routine',
      location: '',
      start_datetime: toLocalInputValue(now.toISOString()),
      end_datetime: toLocalInputValue(later.toISOString()),
      confidentiality: 'general',
      is_private: false,
      requires_approval: false,
      is_recurring: false,
      recurrence_freq: 'WEEKLY',
      recurrence_interval: '1',
      recurrence_byday: [],
      recurrence_until: '',
      recurrence_count: '',
    });
    setModal({ mode: 'create' });
  };

  const openEditModal = (event: DiaryEvent) => {
    setFormError(null);
    form.reset({
      title: event.title,
      description: event.description ?? '',
      event_type: event.event_type ?? 'appointment',
      priority: event.priority ?? 'routine',
      location: event.location ?? '',
      start_datetime: toLocalInputValue(event.start_datetime),
      end_datetime: toLocalInputValue(event.end_datetime),
      confidentiality: event.confidentiality,
      is_private: Boolean(event.is_private ?? false),
      requires_approval: Boolean(event.requires_approval ?? false),
      is_recurring: Boolean(event.is_recurring ?? false),
      recurrence_freq: 'WEEKLY',
      recurrence_interval: '1',
      recurrence_byday: [],
      recurrence_until: toLocalInputValue(event.recurrence_end_date ?? ''),
      recurrence_count: '',
    });
    setModal({ mode: 'edit', event });
  };

  const saveMutation = useMutation<unknown, unknown, AppointmentFormValues>({
    mutationFn: async (values: AppointmentFormValues) => {
      if (modal?.mode === 'edit' && modal.event) {
        return put<DiaryEvent>(`/api/diary/events/${modal.event.id}`, {
          title: values.title,
          description: values.description || null,
          event_type: values.event_type,
          priority: values.priority,
          location: values.location || null,
          start_datetime: new Date(values.start_datetime).toISOString(),
          end_datetime: new Date(values.end_datetime).toISOString(),
          confidentiality: values.confidentiality,
          is_private: values.is_private,
        });
      }
      const rule = buildRecurrenceRule(values);
      const payload: Record<string, unknown> = {
        title: values.title,
        description: values.description || null,
        event_type: values.event_type,
        priority: values.priority,
        location: values.location || null,
        start_datetime: new Date(values.start_datetime).toISOString(),
        end_datetime: new Date(values.end_datetime).toISOString(),
        confidentiality: values.confidentiality,
        is_private: values.is_private,
        requires_approval: values.requires_approval,
        is_recurring: values.is_recurring,
        recurrence_rule: rule,
        recurrence_end_date: values.recurrence_until
          ? new Date(values.recurrence_until).toISOString()
          : null,
        recurrence_count: values.recurrence_count
          ? Number(values.recurrence_count)
          : null,
      };
      return post<DiaryEventMutationResponse>('/api/diary/events', payload);
    },
    onSuccess: async () => {
      setFormError(null);
      setModal(null);
      await queryClient.invalidateQueries({ queryKey: ['diary'] });
    },
    onError: (error: unknown) => {
      if (isForbidden(error)) {
        setFormError(
          'Not authorized. You need diary.create or diary.edit to save appointments.'
        );
      } else {
        setFormError(apiErrorMessage(error, 'Could not save the appointment.'));
      }
    },
  });

  const byday = form.watch('recurrence_byday') ?? [];
  const isRecurring = form.watch('is_recurring');

  const openConflictPanel = (event: DiaryEvent | null) => {
    setConflictTarget(event);
    setConflictPanelOpen(true);
  };

  const conflictWindow = conflictTarget
    ? {
        start: new Date(conflictTarget.start_datetime).toISOString(),
        end: new Date(conflictTarget.end_datetime).toISOString(),
      }
    : { start: range.start, end: range.end };

  const inputClass =
    'w-full rounded-lg border border-border px-3 py-2 text-sm text-primary placeholder-textMuted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Diary"
        description="Calendar of appointments and events across day, week, month and agenda views."
        actions={
          <>
            <button
              onClick={() => openConflictPanel(selected)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm font-medium text-primary hover:bg-background transition"
            >
              <AlertTriangle className="h-4 w-4" />
              Check conflicts
            </button>
            {hasPermission(permissions, 'diary.create') && (
              <button
                onClick={openCreateModal}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 transition"
              >
                <Plus className="h-4 w-4" />
                New appointment
              </button>
            )}
          </>
        }
      />

      {eventsQuery.isLoading ? (
        <CalendarSkeleton />
      ) : eventsQuery.isError && isForbidden(eventsQuery.error) ? (
        <NotAuthorized onRetry={() => eventsQuery.refetch()} />
      ) : eventsQuery.isError ? (
        <ErrorState
          message={apiErrorMessage(eventsQuery.error)}
          onRetry={() => eventsQuery.refetch()}
        />
      ) : (
        <>
          <div className="bg-surface rounded-xl border border-border p-4">
            <FullCalendar
              plugins={[
                dayGridPlugin,
                timeGridPlugin,
                listPlugin,
                interactionPlugin,
              ]}
              initialView="dayGridMonth"
              headerToolbar={{
                left: 'prev,next today',
                center: 'title',
                right:
                  'dayGridMonth,timeGridWeek,timeGridDay,listWeek',
              }}
              events={calendarEvents}
              height="auto"
              eventClick={(arg: { event: { id: string } }) => {
                const event = (eventsQuery.data ?? []).find(
                  (candidate) => candidate.id === arg.event.id
                );
                if (event) setSelected(event);
              }}
              datesSet={(arg: { start: Date; end: Date }) => {
                setRange({
                  start: arg.start.toISOString(),
                  end: arg.end.toISOString(),
                });
              }}
            />
          </div>
          {(eventsQuery.data ?? []).length === 0 && (
            <EmptyState
              title="No diary events in this range"
              description="Create an appointment to populate the calendar."
              action={
                hasPermission(permissions, 'diary.create')
                  ? { label: 'New appointment', onClick: openCreateModal }
                  : undefined
              }
            />
          )}
        </>
      )}

      {/* Details drawer */}
      <Dialog.Root
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/40 z-40" />
          <Dialog.Content className="fixed right-0 top-0 h-full w-full max-w-md bg-surface border-l border-border shadow-xl z-50 overflow-y-auto p-6">
            <div className="flex items-start justify-between mb-4">
              <Dialog.Title className="text-lg font-semibold text-primary">
                {selected?.title}
              </Dialog.Title>
              <Dialog.Close
                className="p-1.5 rounded-lg text-textMuted hover:text-primary hover:bg-background transition"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>
            {selected && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  {selected.status && <StatusBadge status={selected.status} />}
                  <ConfidentialityBadge level={selected.confidentiality} />
                  {selected.is_private && (
                    <span className="text-xs text-textMuted">Private</span>
                  )}
                  {selected.is_recurring && (
                    <span className="text-xs text-textMuted">Recurring</span>
                  )}
                </div>
                <dl className="space-y-2 text-sm">
                  <div>
                    <dt className="text-textMuted">Starts</dt>
                    <dd className="text-primary">
                      {formatDateTime(selected.start_datetime)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-textMuted">Ends</dt>
                    <dd className="text-primary">
                      {formatDateTime(selected.end_datetime)}
                    </dd>
                  </div>
                  {selected.event_type && (
                    <div>
                      <dt className="text-textMuted">Type</dt>
                      <dd className="text-primary">{selected.event_type}</dd>
                    </div>
                  )}
                  {selected.priority && (
                    <div>
                      <dt className="text-textMuted">Priority</dt>
                      <dd className="text-primary">{selected.priority}</dd>
                    </div>
                  )}
                  {selected.location && (
                    <div>
                      <dt className="text-textMuted">Location</dt>
                      <dd className="text-primary">{selected.location}</dd>
                    </div>
                  )}
                  {selected.description && (
                    <div>
                      <dt className="text-textMuted">Description</dt>
                      <dd className="text-primary">{selected.description}</dd>
                    </div>
                  )}
                  {selected.recurrence_rule && (
                    <div>
                      <dt className="text-textMuted">Recurrence</dt>
                      <dd className="text-primary">{selected.recurrence_rule}</dd>
                    </div>
                  )}
                </dl>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Link
                    href={`/diary/${selected.id}`}
                    className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 transition"
                  >
                    Open details
                  </Link>
                  <button
                    onClick={() => openConflictPanel(selected)}
                    className="px-4 py-2 rounded-lg border border-border text-sm font-medium text-primary hover:bg-background transition"
                  >
                    Check conflicts
                  </button>
                  {hasPermission(permissions, 'diary.edit') && (
                    <button
                      onClick={() => {
                        setSelected(null);
                        openEditModal(selected);
                      }}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm font-medium text-primary hover:bg-background transition"
                    >
                      <Pencil className="h-4 w-4" />
                      Edit
                    </button>
                  )}
                </div>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Create / edit modal */}
      <Dialog.Root
        open={modal !== null}
        onOpenChange={(open) => {
          if (!open) setModal(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/40 z-40" />
          <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-surface rounded-xl shadow-xl p-6">
            <div className="flex items-start justify-between mb-4">
              <Dialog.Title className="text-lg font-semibold text-primary">
                {modal?.mode === 'edit' ? 'Edit appointment' : 'New appointment'}
              </Dialog.Title>
              <Dialog.Close
                className="p-1.5 rounded-lg text-textMuted hover:text-primary hover:bg-background transition"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>
            <form
              onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))}
              className="space-y-4"
              noValidate
            >
              <div>
                <label className="block text-sm font-medium text-primary mb-1">
                  Title
                </label>
                <input {...form.register('title')} className={inputClass} />
                {form.formState.errors.title && (
                  <p className="mt-1 text-xs text-danger">
                    {form.formState.errors.title.message}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-primary mb-1">
                  Description
                </label>
                <textarea
                  {...form.register('description')}
                  rows={3}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-primary mb-1">
                    Event type
                  </label>
                  <select {...form.register('event_type')} className={inputClass}>
                    {EVENT_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-primary mb-1">
                    Priority
                  </label>
                  <select {...form.register('priority')} className={inputClass}>
                    {PRIORITIES.map((priority) => (
                      <option key={priority} value={priority}>
                        {priority}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-primary mb-1">
                    Confidentiality
                  </label>
                  <select
                    {...form.register('confidentiality')}
                    className={inputClass}
                  >
                    {CONFIDENTIALITY_LEVELS.map((level) => (
                      <option key={level} value={level}>
                        {level}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-primary mb-1">
                    Location
                  </label>
                  <input {...form.register('location')} className={inputClass} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-primary mb-1">
                    Start
                  </label>
                  <input
                    type="datetime-local"
                    {...form.register('start_datetime')}
                    className={inputClass}
                  />
                  {form.formState.errors.start_datetime && (
                    <p className="mt-1 text-xs text-danger">
                      {form.formState.errors.start_datetime.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-primary mb-1">
                    End
                  </label>
                  <input
                    type="datetime-local"
                    {...form.register('end_datetime')}
                    className={inputClass}
                  />
                  {form.formState.errors.end_datetime && (
                    <p className="mt-1 text-xs text-danger">
                      {form.formState.errors.end_datetime.message}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-6">
                <label className="flex items-center gap-2 text-sm text-primary">
                  <input type="checkbox" {...form.register('is_private')} />
                  Private event
                </label>
                <label className="flex items-center gap-2 text-sm text-primary">
                  <input type="checkbox" {...form.register('requires_approval')} />
                  Requires approval
                </label>
                <label className="flex items-center gap-2 text-sm text-primary">
                  <input type="checkbox" {...form.register('is_recurring')} />
                  Recurring
                </label>
              </div>
              {isRecurring && (
                <div className="space-y-3 p-4 rounded-lg border border-border bg-background">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-primary mb-1">
                        Frequency
                      </label>
                      <select
                        {...form.register('recurrence_freq')}
                        className={inputClass}
                      >
                        <option value="DAILY">Daily</option>
                        <option value="WEEKLY">Weekly</option>
                        <option value="MONTHLY">Monthly</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-primary mb-1">
                        Interval
                      </label>
                      <input
                        type="number"
                        min={1}
                        {...form.register('recurrence_interval')}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-primary mb-1">
                        Occurrences
                      </label>
                      <input
                        type="number"
                        min={1}
                        {...form.register('recurrence_count')}
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-primary mb-1">
                      Repeat until (overrides occurrences)
                    </label>
                    <input
                      type="date"
                      {...form.register('recurrence_until')}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <span className="block text-sm font-medium text-primary mb-1">
                      Repeat on (weekly)
                    </span>
                    <div className="flex flex-wrap gap-3">
                      {WEEKDAY_CODES.map((code) => (
                        <label
                          key={code}
                          className="flex items-center gap-1 text-sm text-primary"
                        >
                          <input
                            type="checkbox"
                            checked={byday.includes(code)}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...byday, code]
                                : byday.filter((day) => day !== code);
                              form.setValue('recurrence_byday', next);
                            }}
                          />
                          {code}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {formError && (
                <p className="text-sm text-danger">{formError}</p>
              )}
              <div className="flex items-center justify-end gap-3">
                <Dialog.Close asChild>
                  <button
                    type="button"
                    className="px-4 py-2 rounded-lg border border-border text-sm font-medium text-primary hover:bg-background transition"
                  >
                    Cancel
                  </button>
                </Dialog.Close>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 disabled:opacity-60 transition"
                >
                  {saveMutation.isPending && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {modal?.mode === 'edit' ? 'Save changes' : 'Create appointment'}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConflictPanel
        open={conflictPanelOpen}
        onOpenChange={setConflictPanelOpen}
        start={conflictWindow.start}
        end={conflictWindow.end}
        event={conflictTarget}
      />
    </div>
  );
}
