'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, Loader2 } from 'lucide-react';
import { get, post, isForbidden, apiErrorMessage } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';
import type {
  AgendaItem,
  MeetingMutationResponse,
  UserListResponse,
  UserSummary,
} from '@/types';

const MEETING_TYPES = [
  'exco',
  'cabinet',
  'committee',
  'bilateral',
  'emergency',
  'adhoc',
];
const CONFIDENTIALITY_LEVELS = [
  'general',
  'official',
  'confidential',
  'highly_confidential',
];
const AGENDA_ITEM_TYPES = [
  'opening',
  'approval',
  'presentation',
  'discussion',
  'decision',
  'aob',
  'closing',
];
const STEPS = ['Details', 'Participants', 'Agenda', 'Review'] as const;

const detailsSchema = z
  .object({
    title: z.string().min(1, 'Title is required'),
    meeting_type: z.string().min(1, 'Meeting type is required'),
    reason: z.string().optional(),
    venue: z.string().optional(),
    scheduled_start: z.string().min(1, 'Start date and time are required'),
    scheduled_end: z.string().min(1, 'End date and time are required'),
    confidentiality: z.string().min(1, 'Confidentiality is required'),
    quorum_required: z.string().optional(),
    notes: z.string().optional(),
    chairperson_id: z.string().optional(),
    secretary_id: z.string().optional(),
  })
  .refine(
    (values) =>
      values.meeting_type !== 'emergency' ||
      Boolean(values.reason && values.reason.trim()),
    {
      message: 'Emergency meetings require a reason',
      path: ['reason'],
    }
  )
  .refine(
    (values) =>
      !values.scheduled_start ||
      !values.scheduled_end ||
      new Date(values.scheduled_end) > new Date(values.scheduled_start),
    { message: 'End must be after start', path: ['scheduled_end'] }
  );

type DetailsFormValues = z.infer<typeof detailsSchema>;

interface DraftAgendaItem {
  title: string;
  item_type: string;
  allocated_minutes: string;
}

export default function NewMeetingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);
  const [manualParticipantIds, setManualParticipantIds] = useState('');
  const [agendaItems, setAgendaItems] = useState<DraftAgendaItem[]>([]);
  const [draftItem, setDraftItem] = useState<DraftAgendaItem>({
    title: '',
    item_type: 'discussion',
    allocated_minutes: '',
  });
  const [wizardError, setWizardError] = useState<string | null>(null);

  const usersQuery = useQuery<UserListResponse>({
    queryKey: ['users', 'wizard-options'],
    queryFn: () => get<UserListResponse>('/api/users?page=1&page_size=100'),
  });

  const form = useForm<DetailsFormValues>({
    resolver: zodResolver(detailsSchema),
    defaultValues: {
      title: '',
      meeting_type: 'exco',
      reason: '',
      venue: '',
      scheduled_start: '',
      scheduled_end: '',
      confidentiality: 'official',
      quorum_required: '',
      notes: '',
      chairperson_id: '',
      secretary_id: '',
    },
  });

  const meetingType = form.watch('meeting_type');

  const createMeeting = useMutation({
    mutationFn: async (values: DetailsFormValues) => {
      const manualIds = manualParticipantIds
        .split(/[\s,]+/)
        .map((id) => id.trim())
        .filter(Boolean);
      const participants = Array.from(
        new Set([...selectedParticipants, ...manualIds])
      );
      const payload: Record<string, unknown> = {
        title: values.title,
        meeting_type: values.meeting_type,
        venue: values.venue || null,
        scheduled_start: new Date(values.scheduled_start).toISOString(),
        scheduled_end: new Date(values.scheduled_end).toISOString(),
        confidentiality: values.confidentiality,
        notes: values.notes || null,
        participant_user_ids: participants,
      };
      if (values.meeting_type === 'emergency') {
        payload.reason = values.reason ?? '';
      }
      if (values.quorum_required) {
        payload.quorum_required = Number(values.quorum_required);
      }
      if (values.chairperson_id) payload.chairperson_id = values.chairperson_id;
      if (values.secretary_id) payload.secretary_id = values.secretary_id;
      const created = await post<MeetingMutationResponse>(
        '/api/meetings',
        payload
      );
      const meetingId = created.meeting.id;
      for (const item of agendaItems) {
        await post<AgendaItem>(`/api/meetings/${meetingId}/agenda-items`, {
          title: item.title,
          item_type: item.item_type || null,
          allocated_minutes: item.allocated_minutes
            ? Number(item.allocated_minutes)
            : null,
        });
      }
      return meetingId;
    },
    onSuccess: (meetingId: string) => {
      setWizardError(null);
      router.push(`/meetings/${meetingId}`);
    },
    onError: (error: unknown) => {
      if (isForbidden(error)) {
        setWizardError(
          'Not authorized. meeting.create (and meeting.manage for the agenda calls) is required to create a meeting.'
        );
      } else {
        setWizardError(apiErrorMessage(error, 'Could not create the meeting.'));
      }
    },
  });

  const users: UserSummary[] = usersQuery.data?.items ?? [];

  const toggleParticipant = (userId: string) => {
    setSelectedParticipants((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId]
    );
  };

  const canAdvanceFromDetails = async (): Promise<boolean> => {
    const valid = await form.trigger();
    return valid;
  };

  const inputClass =
    'w-full rounded-lg border border-border px-3 py-2 text-sm text-primary placeholder-textMuted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition';

  const details = form.getValues();

  return (
    <div className="space-y-6">
      <PageHeader
        title="New meeting"
        description="Wizard: meeting details, participants, agenda, then review and create."
      />

      <ol className="flex flex-wrap items-center gap-2">
        {STEPS.map((label, index) => (
          <li
            key={label}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${
              index === step
                ? 'bg-primary text-white'
                : index < step
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-background text-textMuted'
            }`}
          >
            {index < step ? <Check className="h-4 w-4" /> : null}
            {label}
          </li>
        ))}
      </ol>

      {wizardError && (
        <p className="text-sm text-danger">{wizardError}</p>
      )}

      {step === 0 && (
        <form
          onSubmit={form.handleSubmit(() => setStep(1))}
          className="bg-surface rounded-xl border border-border p-5 space-y-4"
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-primary mb-1">
                Meeting type
              </label>
              <select {...form.register('meeting_type')} className={inputClass}>
                {MEETING_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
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
                Venue
              </label>
              <input {...form.register('venue')} className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-primary mb-1">
                Quorum required
              </label>
              <input
                type="number"
                min={1}
                {...form.register('quorum_required')}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-primary mb-1">
                Scheduled start
              </label>
              <input
                type="datetime-local"
                {...form.register('scheduled_start')}
                className={inputClass}
              />
              {form.formState.errors.scheduled_start && (
                <p className="mt-1 text-xs text-danger">
                  {form.formState.errors.scheduled_start.message}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-primary mb-1">
                Scheduled end
              </label>
              <input
                type="datetime-local"
                {...form.register('scheduled_end')}
                className={inputClass}
              />
              {form.formState.errors.scheduled_end && (
                <p className="mt-1 text-xs text-danger">
                  {form.formState.errors.scheduled_end.message}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-primary mb-1">
                Chairperson
              </label>
              <select
                {...form.register('chairperson_id')}
                className={inputClass}
                disabled={users.length === 0}
              >
                <option value="">Not selected</option>
                {users.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.first_name} {candidate.last_name} ({candidate.email})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-primary mb-1">
                Secretary
              </label>
              <select
                {...form.register('secretary_id')}
                className={inputClass}
                disabled={users.length === 0}
              >
                <option value="">Not selected</option>
                {users.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.first_name} {candidate.last_name} ({candidate.email})
                  </option>
                ))}
              </select>
            </div>
          </div>
          {meetingType === 'emergency' && (
            <div>
              <label className="block text-sm font-medium text-primary mb-1">
                Emergency reason (required)
              </label>
              <textarea
                {...form.register('reason')}
                rows={2}
                className={inputClass}
              />
              {form.formState.errors.reason && (
                <p className="mt-1 text-xs text-danger">
                  {form.formState.errors.reason.message}
                </p>
              )}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-primary mb-1">
              Notes
            </label>
            <textarea {...form.register('notes')} rows={3} className={inputClass} />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 transition"
            >
              Next <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}

      {step === 1 && (
        <section className="bg-surface rounded-xl border border-border p-5 space-y-4">
          <h2 className="text-base font-semibold text-primary">Participants</h2>
          {usersQuery.isLoading ? (
            <div className="flex items-center gap-2 text-sm text-textMuted">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading users…
            </div>
          ) : usersQuery.isError && isForbidden(usersQuery.error) ? (
            <NotAuthorized onRetry={() => usersQuery.refetch()} />
          ) : usersQuery.isError ? (
            <ErrorState
              message={apiErrorMessage(usersQuery.error)}
              onRetry={() => usersQuery.refetch()}
            />
          ) : (
            <>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {users.map((candidate) => (
                  <li key={candidate.id}>
                    <label className="flex items-center gap-2 text-sm text-primary">
                      <input
                        type="checkbox"
                        checked={selectedParticipants.includes(candidate.id)}
                        onChange={() => toggleParticipant(candidate.id)}
                      />
                      {candidate.first_name} {candidate.last_name} ({candidate.email})
                    </label>
                  </li>
                ))}
              </ul>
              <div>
                <label className="block text-sm font-medium text-primary mb-1">
                  Additional participant ids (comma or space separated)
                </label>
                <input
                  value={manualParticipantIds}
                  onChange={(e) => setManualParticipantIds(e.target.value)}
                  className={inputClass}
                  placeholder="user UUIDs when the directory list is unavailable"
                />
              </div>
            </>
          )}
          <div className="flex justify-between">
            <button
              onClick={() => setStep(0)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm font-medium text-primary hover:bg-background transition"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <button
              onClick={() => setStep(2)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 transition"
            >
              Next <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="bg-surface rounded-xl border border-border p-5 space-y-4">
          <h2 className="text-base font-semibold text-primary">Agenda items</h2>
          <div className="space-y-2">
            <input
              value={draftItem.title}
              onChange={(e) =>
                setDraftItem((prev) => ({ ...prev, title: e.target.value }))
              }
              className={inputClass}
              placeholder="Agenda item title"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <select
                value={draftItem.item_type}
                onChange={(e) =>
                  setDraftItem((prev) => ({ ...prev, item_type: e.target.value }))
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
                value={draftItem.allocated_minutes}
                onChange={(e) =>
                  setDraftItem((prev) => ({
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
                if (!draftItem.title.trim()) return;
                setAgendaItems((prev) => [...prev, draftItem]);
                setDraftItem({
                  title: '',
                  item_type: 'discussion',
                  allocated_minutes: '',
                });
              }}
              className="px-4 py-2 rounded-lg border border-border text-sm font-medium text-primary hover:bg-background transition"
            >
              Add agenda item
            </button>
          </div>
          {agendaItems.length > 0 && (
            <ul className="space-y-2">
              {agendaItems.map((item, index) => (
                <li
                  key={`${item.title}-${index}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border border-border bg-background"
                >
                  <span className="text-sm text-primary">
                    {item.title} · {item.item_type}
                    {item.allocated_minutes ? ` · ${item.allocated_minutes} min` : ''}
                  </span>
                  <button
                    onClick={() =>
                      setAgendaItems((prev) =>
                        prev.filter((_, position) => position !== index)
                      )
                    }
                    className="text-xs text-danger hover:underline"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-between">
            <button
              onClick={() => setStep(1)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm font-medium text-primary hover:bg-background transition"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <button
              onClick={() => setStep(3)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 transition"
            >
              Next <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="bg-surface rounded-xl border border-border p-5 space-y-4">
          <h2 className="text-base font-semibold text-primary">Review</h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-textMuted">Title</dt>
              <dd className="text-primary">{details.title || '—'}</dd>
            </div>
            <div>
              <dt className="text-textMuted">Type</dt>
              <dd className="text-primary">{details.meeting_type}</dd>
            </div>
            <div>
              <dt className="text-textMuted">Confidentiality</dt>
              <dd className="text-primary">{details.confidentiality}</dd>
            </div>
            <div>
              <dt className="text-textMuted">Venue</dt>
              <dd className="text-primary">{details.venue || '—'}</dd>
            </div>
            <div>
              <dt className="text-textMuted">Scheduled start</dt>
              <dd className="text-primary">{details.scheduled_start || '—'}</dd>
            </div>
            <div>
              <dt className="text-textMuted">Scheduled end</dt>
              <dd className="text-primary">{details.scheduled_end || '—'}</dd>
            </div>
            {details.reason && (
              <div className="sm:col-span-2">
                <dt className="text-textMuted">Emergency reason</dt>
                <dd className="text-primary">{details.reason}</dd>
              </div>
            )}
            <div>
              <dt className="text-textMuted">Participants selected</dt>
              <dd className="text-primary">
                {selectedParticipants.length +
                  manualParticipantIds
                    .split(/[\s,]+/)
                    .filter(Boolean).length}
              </dd>
            </div>
            <div>
              <dt className="text-textMuted">Agenda items</dt>
              <dd className="text-primary">{agendaItems.length}</dd>
            </div>
          </dl>
          <div className="flex justify-between">
            <button
              onClick={() => setStep(2)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm font-medium text-primary hover:bg-background transition"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <button
              onClick={async () => {
                const valid = await canAdvanceFromDetails();
                if (valid) createMeeting.mutate(form.getValues());
              }}
              disabled={createMeeting.isPending}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 disabled:opacity-60 transition"
            >
              {createMeeting.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              Create meeting
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
