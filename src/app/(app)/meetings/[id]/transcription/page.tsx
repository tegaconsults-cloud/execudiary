'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BadgeCheck,
  FileJson,
  FileText,
  Loader2,
  Pencil,
  Search,
  AudioLines,
  X,
} from 'lucide-react';
import {
  get,
  post,
  put,
  apiErrorMessage,
  isForbidden,
  isNotFound,
} from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';
import MockProviderBanner from '@/components/integration/MockProviderBanner';
import { downloadExport } from '@/lib/downloads';
import { formatTimestamp } from '@/lib/sections';
import type {
  AgendaItem,
  Meeting,
  MeetingAttendanceRow,
  Recording,
  SegmentSearchRow,
  SpeakerRow,
  TranscriptSegment,
  TranscriptionJobRow,
  UserListResponse,
} from '@/types';

interface SpeakerCandidate {
  id: string;
  label: string;
}

function segmentValue(
  segment: TranscriptSegment,
  camel: string,
  snake: string
): unknown {
  const record = segment as unknown as Record<string, unknown>;
  const value = record[snake] ?? record[camel];
  return value === null || value === undefined ? null : value;
}

function confidenceClass(score: number | null | undefined): string {
  if (score == null) return 'text-textMuted';
  if (score >= 0.9) return 'text-emerald-700';
  if (score >= 0.75) return 'text-amber-700';
  return 'text-red-700';
}

export default function TranscriptionWorkspacePage() {
  const params = useParams<{ id: string }>();
  const meetingId = params?.id ?? '';
  const searchParams = useSearchParams();
  const focusSegmentId = searchParams?.get('segment') ?? null;
  const queryClient = useQueryClient();

  const [actionError, setActionError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [agendaTargets, setAgendaTargets] = useState<Record<string, string>>({});
  const [identifySpeaker, setIdentifySpeaker] = useState<SpeakerRow | null>(null);
  const [speakerTargetUser, setSpeakerTargetUser] = useState('');
  const [speakerConfidence, setSpeakerConfidence] = useState('1.0');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SegmentSearchRow[] | null>(null);
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const [playbackStorage, setPlaybackStorage] = useState<string | null>(null);
  const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const meetingQuery = useQuery<Meeting>({
    queryKey: ['meetings', 'detail', meetingId],
    queryFn: () => get<Meeting>(`/api/meetings/${meetingId}`),
    enabled: Boolean(meetingId),
  });

  const segmentsQuery = useQuery<TranscriptSegment[]>({
    queryKey: ['transcriptions', 'segments', meetingId],
    queryFn: () =>
      get<TranscriptSegment[]>(
        `/api/transcriptions/segments?meeting_id=${meetingId}&page_size=500`
      ),
    enabled: Boolean(meetingId),
  });

  const speakersQuery = useQuery<SpeakerRow[]>({
    queryKey: ['transcriptions', 'speakers', meetingId],
    queryFn: () =>
      get<SpeakerRow[]>(
        `/api/transcriptions/speakers?meeting_id=${meetingId}&unverified_only=false`
      ),
    enabled: Boolean(meetingId),
  });

  const agendaQuery = useQuery<AgendaItem[]>({
    queryKey: ['meetings', 'detail', meetingId, 'agenda-items'],
    queryFn: () => get<AgendaItem[]>(`/api/meetings/${meetingId}/agenda-items`),
    enabled: Boolean(meetingId),
  });

  const jobsQuery = useQuery<TranscriptionJobRow[]>({
    queryKey: ['transcriptions', 'jobs', meetingId],
    queryFn: () =>
      get<TranscriptionJobRow[]>(
        `/api/transcriptions/jobs?meeting_id=${meetingId}&page_size=200`
      ),
    enabled: Boolean(meetingId),
  });

  const recordingsQuery = useQuery<Recording[]>({
    queryKey: ['recordings', 'list', meetingId],
    queryFn: () =>
      get<Recording[]>(`/api/recordings?meeting_id=${meetingId}&page_size=200`),
    enabled: Boolean(meetingId),
  });

  const participantsQuery = useQuery<MeetingAttendanceRow[]>({
    queryKey: ['meetings', 'detail', meetingId, 'participants'],
    queryFn: () =>
      get<MeetingAttendanceRow[]>(`/api/meetings/${meetingId}/participants`),
    enabled: Boolean(meetingId),
  });

  const usersQuery = useQuery<UserListResponse>({
    queryKey: ['users', 'list'],
    queryFn: () => get<UserListResponse>('/api/users?page=1&page_size=200'),
  });

  const meeting = meetingQuery.data;
  const segments = segmentsQuery.data ?? [];
  const speakers = speakersQuery.data ?? [];
  const agendaItems = agendaQuery.data ?? [];
  const recordings = recordingsQuery.data ?? [];
  const jobs = jobsQuery.data ?? [];

  const speakerById = useMemo(() => {
    const map = new Map<string, SpeakerRow>();
    speakers.forEach((speaker) => map.set(speaker.id, speaker));
    return map;
  }, [speakers]);

  const originalRecording = recordings.find(
    (recording) =>
      (recording as unknown as Record<string, unknown>)['sequence_number'] == null
  );

  const speakerCandidates: SpeakerCandidate[] = useMemo(() => {
    if (usersQuery.data?.items?.length) {
      return usersQuery.data.items.map((user) => ({
        id: user.id,
        label: `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim() || user.email,
      }));
    }
    return (participantsQuery.data ?? []).map((row) => ({
      id: row.user_id,
      label: `Participant ${row.user_id.slice(0, 8)}`,
    }));
  }, [usersQuery.data, participantsQuery.data]);

  const mockTranscription = jobs.some((job) => job.provider === 'mock');

  useEffect(() => {
    if (!focusSegmentId || segments.length === 0) return;
    setActiveSegmentId(focusSegmentId);
    const node = document.getElementById(`segment-${focusSegmentId}`);
    node?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [focusSegmentId, segments.length]);

  const invalidateTranscript = async () => {
    await queryClient.invalidateQueries({
      queryKey: ['transcriptions', 'segments', meetingId],
    });
    await queryClient.invalidateQueries({
      queryKey: ['transcriptions', 'speakers', meetingId],
    });
  };

  const correctSegment = useMutation({
    mutationFn: (input: { segmentId: string; text: string }) =>
      put(`/api/transcriptions/segments/${input.segmentId}`, {
        text: input.text,
      }),
    onSuccess: async () => {
      setActionError(null);
      setEditingId(null);
      setEditText('');
      await invalidateTranscript();
    },
    onError: (error: unknown) => {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. transcript.edit is required to correct transcript segments.'
          : apiErrorMessage(error, 'Could not save the segment correction.')
      );
    },
  });

  const tagAgendaItem = useMutation({
    mutationFn: (input: { segmentId: string; agendaItemId: string }) =>
      post(`/api/transcriptions/segments/${input.segmentId}/agenda-item`, {
        agenda_item_id: input.agendaItemId,
      }),
    onSuccess: async () => {
      setActionError(null);
      await invalidateTranscript();
    },
    onError: (error: unknown) => {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. transcript.edit is required to tag agenda items.'
          : apiErrorMessage(error, 'Could not tag the agenda item.')
      );
    },
  });

  const verifySpeaker = useMutation({
    mutationFn: (input: { speakerId: string; userId: string; confidence: number }) =>
      put(`/api/transcriptions/speakers/${input.speakerId}/verify`, {
        user_id: input.userId,
        confidence: input.confidence,
      }),
    onSuccess: async () => {
      setActionError(null);
      setIdentifySpeaker(null);
      setSpeakerTargetUser('');
      await invalidateTranscript();
    },
    onError: (error: unknown) => {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. transcript.edit is required to identify speakers.'
          : apiErrorMessage(error, 'Could not verify the speaker.')
      );
    },
  });

  const issuePlaybackUrl = useMutation({
    mutationFn: (recordingId: string) =>
      post<{ url: string; storage_provider: string; expires_minutes: number }>(
        `/api/recordings/${recordingId}/playback-url`
      ),
    onSuccess: (result) => {
      setActionError(null);
      setPlaybackUrl(result.url);
      setPlaybackStorage(result.storage_provider);
    },
    onError: (error: unknown) => {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. recording.view and the meeting confidentiality entitlement are required for playback.'
          : apiErrorMessage(error, 'Could not issue a playback URL.')
      );
    },
  });

  const runSearch = async () => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    try {
      const results = await get<SegmentSearchRow[]>(
        `/api/transcriptions/search?q=${encodeURIComponent(
          trimmed
        )}&meeting_id=${meetingId}&page_size=50`
      );
      setSearchResults(results);
      setActionError(null);
    } catch (error) {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. transcript.view is required to search transcripts.'
          : apiErrorMessage(error, 'The transcript search failed.')
      );
    }
  };

  const playFromSegment = (segment: TranscriptSegment) => {
    const audio = audioRef.current;
    if (!audio) return;
    const startMs = segmentValue(segment, 'startTimeMs', 'start_time_ms');
    if (typeof startMs === 'number') {
      audio.currentTime = startMs / 1000;
    }
    void audio.play();
    setActiveSegmentId(segment.id);
  };

  const handleAudioTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio) return;
    const current = audio.currentTime * 1000;
    let currentId: string | null = null;
    for (const segment of segments) {
      const start = segmentValue(segment, 'startTimeMs', 'start_time_ms');
      if (typeof start === 'number' && start <= current) {
        currentId = segment.id;
      }
    }
    setActiveSegmentId(currentId);
  };

  const exportTranscript = async (format: 'text' | 'json') => {
    try {
      await downloadExport(
        `/api/transcriptions/meetings/${meetingId}/export?format=${format}`,
        `transcript-${meetingId}.${format === 'text' ? 'txt' : 'json'}`
      );
    } catch (error) {
      setActionError(apiErrorMessage(error, 'The transcript export failed.'));
    }
  };

  const inputClass =
    'w-full rounded-lg border border-border px-3 py-2 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-primary/30 transition';

  const renderBody = () => {
    if (meetingQuery.isLoading || segmentsQuery.isLoading) {
      return (
        <div className="space-y-3">
          <div className="h-6 w-1/3 animate-pulse rounded bg-gray-200" />
          <div className="h-24 w-full animate-pulse rounded bg-gray-200" />
          <div className="h-24 w-full animate-pulse rounded bg-gray-200" />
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
    if (segmentsQuery.isError && isForbidden(segmentsQuery.error)) {
      return <NotAuthorized onRetry={() => segmentsQuery.refetch()} />;
    }
    if (segmentsQuery.isError) {
      return (
        <ErrorState
          message={apiErrorMessage(segmentsQuery.error)}
          onRetry={() => segmentsQuery.refetch()}
        />
      );
    }

    return (
      <>
        {mockTranscription && (
          <MockProviderBanner provider="Transcription provider (mock)" />
        )}

        <section className="bg-surface rounded-xl border border-border p-5 space-y-4">
          <h2 className="text-base font-semibold text-primary">Search</h2>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void runSearch();
              }}
              placeholder="Search transcript text…"
              className={inputClass}
            />
            <button
              onClick={() => void runSearch()}
              className="flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 transition"
            >
              <Search className="h-4 w-4" />
              Search
            </button>
          </div>
          {searchResults && (
            <div className="space-y-2">
              <p className="text-xs text-textMuted">
                {searchResults.length} matching segment(s) returned by the
                transcript search endpoint.
              </p>
              <ul className="space-y-1">
                {searchResults.map((row) => (
                  <li
                    key={row.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm text-primary">{row.text}</p>
                      <p className="text-xs text-textMuted">
                        {formatTimestamp(row.start_time_ms)} · confidence{' '}
                        {row.confidence_score ?? '—'}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setActiveSegmentId(row.id);
                        const node = document.getElementById(`segment-${row.id}`);
                        node?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }}
                      className="rounded border border-border px-2 py-1 text-xs font-medium text-primary hover:bg-surface transition"
                    >
                      Jump to segment
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => void exportTranscript('text')}
              className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-background transition"
            >
              <FileText className="h-4 w-4" />
              Export text
            </button>
            <button
              onClick={() => void exportTranscript('json')}
              className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-background transition"
            >
              <FileJson className="h-4 w-4" />
              Export JSON
            </button>
          </div>
        </section>

        {originalRecording && (
          <section className="bg-surface rounded-xl border border-border p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-primary">
                Audio playback
              </h2>
              <button
                onClick={() => issuePlaybackUrl.mutate(originalRecording.id)}
                disabled={playbackUrl !== null || issuePlaybackUrl.isPending}
                className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-primary hover:bg-background transition disabled:opacity-60"
              >
                {issuePlaybackUrl.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <AudioLines className="h-4 w-4" />
                )}
                Load signed URL
              </button>
            </div>
            {playbackUrl ? (
              playbackStorage === 'local' ? (
                <div className="space-y-2">
                  <MockProviderBanner provider="Audio storage (local filesystem)" />
                  <p className="text-xs text-textMuted">
                    Playback is unavailable: the local filesystem storage
                    provider issues signed placeholder paths that no origin
                    serves, so segment-synced playback stays disabled until
                    S3/MinIO object storage is configured.
                  </p>
                </div>
              ) : (
                <audio
                  ref={audioRef}
                  controls
                  src={playbackUrl}
                  onTimeUpdate={handleAudioTimeUpdate}
                  className="w-full"
                />
              )
            ) : (
              <p className="text-xs text-textMuted">
                Load a short-lived signed URL to play the recording synced to
                the segment timestamps below.
              </p>
            )}
          </section>
        )}

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-primary">
            Transcript segments
          </h2>
          {segments.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No transcript segments"
              description="Segments appear once a transcription job for this meeting completes."
            />
          ) : (
            <ul className="space-y-2">
              {segments.map((segment) => {
                const speaker =
                  speakerById.get(
                    String(
                      segmentValue(segment, 'speakerId', 'speaker_id') ?? ''
                    )
                  ) ?? null;
                const confidence = segmentValue(
                  segment,
                  'confidence',
                  'confidence_score'
                ) as number | null;
                const isEdited = Boolean(
                  segmentValue(segment, 'isEdited', 'is_edited')
                );
                const agendaItemId = String(
                  segmentValue(segment, 'agendaItemId', 'agenda_item_id') ?? ''
                );
                const isHighlighted =
                  activeSegmentId === segment.id ||
                  focusSegmentId === segment.id;
                return (
                  <li
                    key={segment.id}
                    id={`segment-${segment.id}`}
                    className={`rounded-lg border p-3 space-y-2 ${
                      isHighlighted
                        ? 'border-primary bg-primary/5'
                        : 'border-border bg-background'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-textMuted">
                          {formatTimestamp(
                            segmentValue(
                              segment,
                              'startTimeMs',
                              'start_time_ms'
                            ) as number | null
                          )}{' '}
                          –{' '}
                          {formatTimestamp(
                            segmentValue(segment, 'endTimeMs', 'end_time_ms') as
                              | number
                              | null
                          )}
                        </p>
                        {editingId === segment.id ? (
                          <div className="mt-2 space-y-2">
                            <textarea
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              rows={3}
                              className={inputClass}
                            />
                            <div className="flex gap-2">
                              <button
                                onClick={() =>
                                  correctSegment.mutate({
                                    segmentId: segment.id,
                                    text: editText,
                                  })
                                }
                                disabled={
                                  correctSegment.isPending || !editText.trim()
                                }
                                className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary/90 transition disabled:opacity-60"
                              >
                                Save correction
                              </button>
                              <button
                                onClick={() => {
                                  setEditingId(null);
                                  setEditText('');
                                }}
                                className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-primary hover:bg-surface transition"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="mt-1 text-sm text-primary">
                            {String(
                              segmentValue(segment, 'text', 'text') ?? ''
                            )}
                          </p>
                        )}
                        {isEdited && (
                          <p className="text-xs text-textMuted">
                            Edited · original:{' '}
                            {String(
                              segmentValue(segment, 'originalText', 'original_text') ??
                                '(not stored)'
                            )}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-primary">
                            {speaker ? speaker.label : 'Unknown speaker'}
                          </span>
                          {speaker?.is_verified ? (
                            <span className="flex items-center gap-1 text-xs font-medium text-emerald-700">
                              <BadgeCheck className="h-4 w-4" />
                              Verified
                            </span>
                          ) : (
                            <button
                              onClick={() => {
                                setIdentifySpeaker(speaker);
                                setSpeakerTargetUser('');
                              }}
                              disabled={!speaker}
                              className="rounded border border-border px-2 py-0.5 text-xs text-primary hover:bg-surface transition disabled:opacity-50"
                            >
                              Identify speaker
                            </button>
                          )}
                        </div>
                        <span
                          className={`text-xs ${confidenceClass(confidence)}`}
                        >
                          confidence{' '}
                          {confidence != null
                            ? confidence.toFixed(2)
                            : 'unavailable'}
                        </span>
                        <div className="flex items-center gap-2">
                          {playbackUrl && playbackStorage !== 'local' && (
                            <button
                              onClick={() => playFromSegment(segment)}
                              className="flex items-center gap-1 rounded border border-border px-2 py-0.5 text-xs text-primary hover:bg-surface transition"
                            >
                              <AudioLines className="h-3.5 w-3.5" />
                              Play from here
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setEditingId(segment.id);
                              setEditText(
                                String(
                                  segmentValue(segment, 'text', 'text') ?? ''
                                )
                              );
                            }}
                            className="flex items-center gap-1 rounded border border-border px-2 py-0.5 text-xs text-primary hover:bg-surface transition"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                        </div>
                      </div>
                    </div>
                    <div className="sm:w-72">
                      <label className="mb-1 block text-xs text-textMuted">
                        Agenda item
                      </label>
                      <div className="flex items-center gap-2">
                        <select
                          value={agendaTargets[segment.id] ?? agendaItemId}
                          onChange={(e) =>
                            setAgendaTargets((prev) => ({
                              ...prev,
                              [segment.id]: e.target.value,
                            }))
                          }
                          className={inputClass}
                        >
                          <option value="">Untagged</option>
                          {agendaItems.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.item_number ?? item.order_index ?? ''}{' '}
                              {item.title}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => {
                            const target =
                              agendaTargets[segment.id] ?? agendaItemId;
                            if (!target) return;
                            tagAgendaItem.mutate({
                              segmentId: segment.id,
                              agendaItemId: target,
                            });
                          }}
                          disabled={tagAgendaItem.isPending}
                          className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-primary hover:bg-surface transition disabled:opacity-60"
                        >
                          Tag
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {identifySpeaker && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md space-y-4 rounded-xl border border-border bg-surface p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-primary">
                  Identify speaker “{identifySpeaker.label}”
                </h3>
                <button
                  onClick={() => setIdentifySpeaker(null)}
                  className="rounded-lg border border-border p-1.5 text-primary hover:bg-background transition"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div>
                <label className="mb-1 block text-xs text-textMuted">
                  Matched participant
                </label>
                <select
                  value={speakerTargetUser}
                  onChange={(e) => setSpeakerTargetUser(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Select the person behind this label</option>
                  {speakerCandidates.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {candidate.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-textMuted">
                  Verification confidence
                </label>
                <input
                  type="number"
                  min={0}
                  max={1}
                  step={0.05}
                  value={speakerConfidence}
                  onChange={(e) => setSpeakerConfidence(e.target.value)}
                  className={inputClass}
                />
              </div>
              <button
                onClick={() =>
                  verifySpeaker.mutate({
                    speakerId: identifySpeaker.id,
                    userId: speakerTargetUser,
                    confidence: Number(speakerConfidence),
                  })
                }
                disabled={
                  !speakerTargetUser ||
                  verifySpeaker.isPending ||
                  Number.isNaN(Number(speakerConfidence))
                }
                className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 transition disabled:opacity-60"
              >
                {verifySpeaker.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <BadgeCheck className="h-4 w-4" />
                )}
                Verify speaker
              </button>
            </div>
          </div>
        )}
      </>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Transcription workspace${meeting ? ` — ${meeting.title}` : ''}`}
        description="Timestamped segments with speaker verification, inline correction, agenda tagging, synced playback, search and export."
        actions={
          <Link
            href={`/meetings/${meetingId}`}
            className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-background transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to meeting
          </Link>
        }
      />
      {actionError && (
        <p className="text-sm text-danger" role="alert">
          {actionError}
        </p>
      )}
      {renderBody()}
    </div>
  );
}
