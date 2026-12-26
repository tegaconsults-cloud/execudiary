'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AudioLines,
  Loader2,
  Mic,
  Pause,
  Play,
  RefreshCw,
  Square,
  Upload,
} from 'lucide-react';
import { get, post, apiErrorMessage, isForbidden } from '@/lib/api-client';
import { useAuth } from '@/contexts/AuthContext';
import PageHeader from '@/components/ui/PageHeader';
import DataTable from '@/components/ui/DataTable';
import StatusBadge from '@/components/ui/StatusBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';
import MockProviderBanner from '@/components/integration/MockProviderBanner';
import { formatDateTime, formatSnakeCase } from '@/lib/utils';
import { formatTimestamp } from '@/lib/sections';
import type { ColumnDef } from '@/components/ui/DataTable';
import type {
  Meeting,
  Recording,
  RecordingSessionRow,
  RecordingUploadResponse,
  RecoverSessionResponse,
  StopSessionResponse,
  TranscriptionJobRow,
} from '@/types';

const UPLOAD_ACCEPT = '.wav,.mp3,.mp4,.m4a,.webm,audio/wav,audio/mpeg,audio/mp4,audio/x-m4a,audio/webm';

const CANDIDATE_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
];

function pickRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  return CANDIDATE_MIME_TYPES.find((type) =>
    MediaRecorder.isTypeSupported(type)
  );
}

function bytesLabel(bytes: number | null | undefined): string {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function recordingField(
  recording: Recording,
  camel: string,
  snake: string
): unknown {
  const record = recording as unknown as Record<string, unknown>;
  const value = record[snake] ?? record[camel];
  return value === null || value === undefined ? null : value;
}

export default function RecordingsConsolePage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const permissions = user?.permissions ?? [];
  const canRecord = permissions.includes('meeting.record');

  const [meetingId, setMeetingId] = useState('');
  const [consent, setConsent] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [liveSession, setLiveSession] = useState<RecordingSessionRow | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [chunkUploads, setChunkUploads] = useState({ sent: 0, confirmed: 0, bytes: 0 });
  const [stoppingSession, setStoppingSession] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadResult, setUploadResult] = useState<RecordingUploadResponse | null>(null);
  const [playback, setPlayback] = useState<{
    recordingId: string;
    url: string;
    storageProvider: string;
  } | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const sessionRef = useRef<RecordingSessionRow | null>(null);
  const chunkIndexRef = useRef(0);
  const pendingChunksRef = useRef(0);
  const failedSegmentsRef = useRef<
    Array<{ sessionId: string; blob: Blob; sequence: number }>
  >([]);
  const uploadChainRef = useRef<Promise<void>>(Promise.resolve());
  const adoptedMeetingRef = useRef<string | null>(null);

  const meetingsQuery = useQuery<Meeting[]>({
    queryKey: ['meetings', 'list'],
    queryFn: () => get<Meeting[]>('/api/meetings?page=1&page_size=200'),
  });

  const sessionsQuery = useQuery<RecordingSessionRow[]>({
    queryKey: ['recordings', 'sessions', meetingId],
    queryFn: () =>
      get<RecordingSessionRow[]>(
        `/api/recordings/sessions?meeting_id=${meetingId}&page_size=200`
      ),
    enabled: Boolean(meetingId),
  });

  const recordingsQuery = useQuery<Recording[]>({
    queryKey: ['recordings', 'list', meetingId],
    queryFn: () =>
      get<Recording[]>(
        `/api/recordings?meeting_id=${meetingId}&page_size=200`
      ),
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

  useEffect(() => {
    if (!meetingsQuery.data) return;
    if (meetingId || meetingsQuery.data.length === 0) return;
    setMeetingId(meetingsQuery.data[0].id);
  }, [meetingsQuery.data, meetingId]);

  const invalidateMeetingScope = async () => {
    await queryClient.invalidateQueries({
      queryKey: ['recordings', meetingId],
    });
    await queryClient.invalidateQueries({
      queryKey: ['recordings', 'sessions', meetingId],
    });
    await queryClient.invalidateQueries({
      queryKey: ['recordings', 'list', meetingId],
    });
    await queryClient.invalidateQueries({
      queryKey: ['transcriptions', 'jobs', meetingId],
    });
  };

  const liveActive = liveSession?.status === 'active' || liveSession?.status === 'paused';

  // Reattach to a session the server still considers active/paused (e.g. after
  // a page refresh) instead of offering Start Session again, which would open
  // a second concurrent session for the same meeting.
  useEffect(() => {
    if (!meetingId || sessionsQuery.isLoading) return;
    if (sessionRef.current || liveSession) return;
    if (adoptedMeetingRef.current === meetingId) return;
    const candidates = (sessionsQuery.data ?? []).filter(
      (session) => session.status === 'active' || session.status === 'paused'
    );
    if (candidates.length === 0) return;
    adoptedMeetingRef.current = meetingId;
    const latest = candidates.reduce((newest, row) =>
      String(row.start_time ?? '') > String(newest.start_time ?? '') ? row : newest
    );
    sessionRef.current = latest;
    setLiveSession(latest);
    // Session rows serialize naive UTC timestamps (backend stores
    // datetime.utcnow()); parse them as UTC so the reattached timer is not
    // skewed by the browser's local timezone offset.
    const rawStart = String(latest.start_time ?? '');
    const startedAt = Date.parse(
      /[zZ]$|[+-]\d{2}:?\d{2}$/.test(rawStart) ? rawStart : `${rawStart}Z`
    );
    if (!Number.isNaN(startedAt)) {
      setElapsedSeconds(
        Math.max(0, Math.floor((Date.now() - startedAt) / 1000))
      );
    }
  }, [meetingId, sessionsQuery.isLoading, sessionsQuery.data, liveSession]);

  // Keep the adopted session's status honest when a refresh reports a pause
  // or resume that happened outside this tab.
  useEffect(() => {
    if (!liveSession) return;
    const row = (sessionsQuery.data ?? []).find(
      (session) => session.id === liveSession.id
    );
    if (
      row &&
      row.status !== liveSession.status &&
      (row.status === 'active' || row.status === 'paused')
    ) {
      setLiveSession(row);
      sessionRef.current = row;
    }
  }, [sessionsQuery.data, liveSession]);

  useEffect(() => {
    if (liveSession?.status !== 'active') return;
    const timer = setInterval(() => setElapsedSeconds((prev) => prev + 1), 1000);
    return () => clearInterval(timer);
  }, [liveSession?.status]);

  const uploadSegment = useMutation({
    mutationFn: async (input: { sessionId: string; blob: Blob; sequence: number }) => {
      const formData = new FormData();
      formData.append(
        'chunk',
        input.blob,
        `segment-${String(input.sequence).padStart(6, '0')}.webm`
      );
      return post(`/api/recordings/sessions/${input.sessionId}/segments`, formData);
    },
  });

  /**
   * Segment POSTs are chained onto a single serialized promise queue so the
   * server's arrival-order sequence numbers match capture order, and so the
   * stop path can await the whole chain before finalizing the session.
   */
  const enqueueSegmentUpload = (sessionId: string, blob: Blob) => {
    chunkIndexRef.current += 1;
    const sequence = chunkIndexRef.current;
    pendingChunksRef.current += 1;
    setChunkUploads((prev) => ({
      ...prev,
      sent: prev.sent + 1,
      bytes: prev.bytes + blob.size,
    }));
    uploadChainRef.current = uploadChainRef.current
      .then(() =>
        uploadSegment
          .mutateAsync({ sessionId, blob, sequence })
          .then(() => {
            setChunkUploads((prev) => ({
              ...prev,
              confirmed: prev.confirmed + 1,
            }));
          })
          .catch((error: unknown) => {
            failedSegmentsRef.current.push({ sessionId, blob, sequence });
            setActionError(
              isForbidden(error)
                ? 'Not authorized. meeting.record is required to upload recording segments.'
                : apiErrorMessage(error, 'Could not upload the recording segment.')
            );
          })
      )
      .finally(() => {
        pendingChunksRef.current -= 1;
      });
    return uploadChainRef.current;
  };

  const startSession = useMutation({
    mutationFn: () =>
      post<RecordingSessionRow>('/api/recordings/sessions', {
        meeting_id: meetingId,
        recording_type: 'live',
        participant_consent: true,
      }),
    onSuccess: async (session) => {
      setActionError(null);
      setChunkUploads({ sent: 0, confirmed: 0, bytes: 0 });
      chunkIndexRef.current = 0;
      failedSegmentsRef.current = [];
      uploadChainRef.current = Promise.resolve();
      pendingChunksRef.current = 0;
      setElapsedSeconds(0);
      sessionRef.current = session;
      setLiveSession(session);

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        const recorder = new MediaRecorder(stream, {
          mimeType: pickRecorderMimeType(),
        });
        recorderRef.current = recorder;
        recorder.ondataavailable = (event) => {
          if (event.data.size === 0) return;
          const activeSession = sessionRef.current;
          if (!activeSession) return;
          enqueueSegmentUpload(activeSession.id, event.data);
        };
        recorder.start(5000);
      } catch {
        setActionError(
          'Microphone access was refused or is unavailable; the session is paused. Use pause/resume or stop to close it.'
        );
      }
      await invalidateMeetingScope();
    },
    onError: (error: unknown) => {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. meeting.record is required to start a recording session.'
          : apiErrorMessage(error, 'Could not start the recording session.')
      );
    },
  });

  const pauseSession = useMutation({
    mutationFn: () =>
      post<RecordingSessionRow>(
        `/api/recordings/sessions/${liveSession?.id}/pause`
      ),
    onMutate: () => recorderRef.current?.pause(),
    onSuccess: (session) => {
      setActionError(null);
      setLiveSession(session);
      sessionRef.current = session;
    },
    onError: (error: unknown) => {
      setActionError(apiErrorMessage(error, 'Could not pause the session.'));
    },
  });

  const resumeSession = useMutation({
    mutationFn: () =>
      post<RecordingSessionRow>(
        `/api/recordings/sessions/${liveSession?.id}/resume`
      ),
    onMutate: () => recorderRef.current?.resume(),
    onSuccess: (session) => {
      setActionError(null);
      setLiveSession(session);
      sessionRef.current = session;
    },
    onError: (error: unknown) => {
      setActionError(apiErrorMessage(error, 'Could not resume the session.'));
    },
  });

  const stopSession = useMutation({
    mutationFn: (sessionId: string) =>
      post<StopSessionResponse>(`/api/recordings/sessions/${sessionId}/stop`),
  });

  /**
   * Stop path: stop the recorder (which queues its final dataavailable chunk
   * into the serialized upload chain), drain every pending segment POST, and
   * only then finalize the session so server-side concatenation sees all
   * chunks including the tail.
   */
  const finalizeSession = async (session: RecordingSessionRow) => {
    const recorder = recorderRef.current;
    setStoppingSession(true);
    try {
      if (recorder && recorder.state !== 'inactive') {
        await new Promise<void>((resolve) => {
          recorder.onstop = () => resolve();
          recorder.stop();
        });
      }
      await uploadChainRef.current;
      // Drain-time retry for chunks whose POST failed during capture: the
      // blobs are still in memory, so a transient network blip should not
      // silently punch a hole in the finalized recording.
      const failedChunks = failedSegmentsRef.current;
      const stillFailed: typeof failedChunks = [];
      for (const chunk of failedChunks) {
        try {
          await uploadSegment.mutateAsync(chunk);
          setChunkUploads((prev) => ({
            ...prev,
            confirmed: prev.confirmed + 1,
          }));
        } catch {
          stillFailed.push(chunk);
        }
      }
      failedSegmentsRef.current = stillFailed;
      if (stillFailed.length > 0) {
        const finalizeAnyway = window.confirm(
          `${stillFailed.length} recording segment upload(s) failed and could not be retried. Stop the session anyway and finalize the recording without those chunks?`
        );
        if (!finalizeAnyway) {
          streamRef.current?.getTracks().forEach((track) => track.stop());
          setStoppingSession(false);
          setActionError(
            `Session kept active: ${stillFailed.length} segment upload(s) failed. Retry Stop & finalize once uploads recover.`
          );
          return;
        }
      }
      if (pendingChunksRef.current !== 0) {
        await new Promise<void>((resolve) => setTimeout(resolve, 250));
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      await stopSession.mutateAsync(session.id);
      recorderRef.current = null;
      streamRef.current = null;
      sessionRef.current = null;
      setLiveSession(null);
      setConsent(false);
      setElapsedSeconds(0);
      setActionError(null);
      await invalidateMeetingScope();
    } catch (error: unknown) {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. meeting.record is required to stop a recording session.'
          : apiErrorMessage(error, 'Could not stop the session.')
      );
    } finally {
      setStoppingSession(false);
    }
  };

  const uploadRecording = useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append('meeting_id', meetingId);
      formData.append('file', file, file.name);
      return post<RecordingUploadResponse>('/api/recordings/upload', formData, {
        onUploadProgress: (event) => {
          if (event.total) {
            setUploadProgress(Math.round((event.loaded / event.total) * 100));
          }
        },
      });
    },
    onSuccess: async (result) => {
      setActionError(null);
      setUploadResult(result);
      setUploadProgress(100);
      setUploadFile(null);
      await invalidateMeetingScope();
    },
    onError: (error: unknown) => {
      setUploadProgress(null);
      setActionError(
        isForbidden(error)
          ? 'Not authorized. meeting.record is required to upload recordings.'
          : apiErrorMessage(error, 'Could not upload the recording.')
      );
    },
  });

  const recoverSession = useMutation({
    mutationFn: (sessionId: string) =>
      post<RecoverSessionResponse>(`/api/recordings/sessions/${sessionId}/recover`),
    onSuccess: async () => {
      setActionError(null);
      await invalidateMeetingScope();
    },
    onError: (error: unknown) => {
      setActionError(
        apiErrorMessage(
          error,
          'Could not retry this recording; recovery only applies to failed sessions that were never finalized.'
        )
      );
    },
  });

  const issuePlaybackUrl = useMutation({
    mutationFn: (recordingId: string) =>
      post<{ url: string; expires_minutes: number; storage_provider: string }>(
        `/api/recordings/${recordingId}/playback-url`
      ),
    onSuccess: (result, recordingId) => {
      setActionError(null);
      setPlayback({
        recordingId,
        url: result.url,
        storageProvider: result.storage_provider,
      });
    },
    onError: (error: unknown) => {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. recording.view and the meeting confidentiality entitlement are required for playback.'
          : apiErrorMessage(error, 'Could not issue a playback URL.')
      );
    },
  });

  const sessions = sessionsQuery.data ?? [];
  const recordings = recordingsQuery.data ?? [];
  const jobs = jobsQuery.data ?? [];

  const originals = recordings.filter((recording) => {
    const isOriginal = recordingField(recording, 'isOriginal', 'is_original');
    const sequence = recordingField(recording, 'sequenceNumber', 'sequence_number');
    return isOriginal !== false && sequence === null;
  });

  const mockTranscription = jobs.some((job) => job.provider === 'mock');
  const localPlayback = playback?.storageProvider === 'local';

  const tableRows = recordings.map((recording) => ({
    ...recording,
    id: recording.id,
    row: recording,
  }));

  const recordingColumns: ColumnDef<(typeof tableRows)[number]>[] = [
    {
      key: 'file_key',
      header: 'Recording',
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">
            {String(recordingField(row.row, 'fileKey', 'file_key') ?? '—')}
          </p>
          <p className="text-xs text-textMuted">
            {String(
              recordingField(row.row, 'mimeType', 'mime_type') ?? 'unknown mime'
            )}
            {' · '}
            {bytesLabel(
              recordingField(row.row, 'fileSizeBytes', 'file_size_bytes') as number | null
            )}
            {recordingField(row.row, 'isPartial', 'is_partial') ? (
              <>{' · partial'}</>
            ) : null}
          </p>
        </div>
      ),
    },
    {
      key: 'processing_status',
      header: 'Processing',
      render: (row) => (
        <StatusBadge
          status={String(
            recordingField(row.row, 'processingStatus', 'processing_status') ?? 'pending'
          )}
        />
      ),
    },
    {
      key: 'duration',
      header: 'Duration',
      render: (row) => {
        const seconds = recordingField(
          row.row,
          'durationSeconds',
          'duration_seconds'
        ) as number | null;
        return seconds ? formatTimestamp(seconds * 1000) : '—';
      },
    },
    {
      key: 'created_at',
      header: 'Created',
      render: (row) =>
        formatDateTime(
          String(recordingField(row.row, 'createdAt', 'created_at') ?? '')
        ) || '—',
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => {
        const status = String(
          recordingField(row.row, 'processingStatus', 'processing_status') ?? ''
        );
        const sessionId = recordingField(row.row, 'sessionId', 'session_id') as
          | string
          | null;
        return (
          <div className="flex items-center gap-2">
            <button
              onClick={() => issuePlaybackUrl.mutate(row.row.id)}
              disabled={issuePlaybackUrl.isPending}
              className="flex items-center gap-1 rounded border border-border px-2 py-1 text-xs font-medium text-primary hover:bg-background transition disabled:opacity-60"
            >
              <AudioLines className="h-3.5 w-3.5" />
              Play
            </button>
            {status === 'failed' && sessionId && (
              <button
                onClick={() => recoverSession.mutate(String(sessionId))}
                disabled={recoverSession.isPending}
                className="flex items-center gap-1 rounded border border-border px-2 py-1 text-xs font-medium text-primary hover:bg-background transition disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            )}
          </div>
        );
      },
    },
  ];

  const inputClass =
    'w-full rounded-lg border border-border px-3 py-2 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-primary/30 transition';

  const renderListBody = () => {
    if (recordingsQuery.isLoading || sessionsQuery.isLoading) {
      return (
        <div className="bg-surface rounded-xl border border-border p-4">
          <div className="h-4 w-1/3 animate-pulse rounded bg-gray-200" />
          <div className="mt-3 h-4 w-2/3 animate-pulse rounded bg-gray-200" />
        </div>
      );
    }
    if (recordingsQuery.isError && isForbidden(recordingsQuery.error)) {
      return <NotAuthorized onRetry={() => recordingsQuery.refetch()} />;
    }
    if (sessionsQuery.isError && isForbidden(sessionsQuery.error)) {
      return <NotAuthorized onRetry={() => sessionsQuery.refetch()} />;
    }
    if (recordingsQuery.isError) {
      return (
        <ErrorState
          message={apiErrorMessage(recordingsQuery.error)}
          onRetry={() => recordingsQuery.refetch()}
        />
      );
    }
    return (
      <>
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-primary">
            Recordings for this meeting
          </h2>
          {recordings.length === 0 ? (
            <EmptyState
              icon={Mic}
              title="No recordings"
              description="Start a live session or upload an audio file for the selected meeting."
            />
          ) : (
            <DataTable
              columns={recordingColumns}
              data={tableRows}
              pagination={{
                page: 1,
                pageSize: tableRows.length,
                total: tableRows.length,
                onPageChange: () => undefined,
              }}
            />
          )}
        </section>

        {playback && (
          <section className="bg-surface rounded-xl border border-border p-5 space-y-2">
            <h2 className="text-base font-semibold text-primary">
              Signed-URL playback
            </h2>
            <p className="text-xs text-textMuted">
              Short-lived signed URL issued for recording {playback.recordingId}.
            </p>
            {/* The url field is opaque for remote providers; the local
                filesystem provider only issues signed placeholder paths that
                no origin serves, so playback stays configuration-gated there
                instead of rendering a player that cannot load. */}
            {localPlayback ? (
              <p className="text-sm text-textMuted">
                Playback is unavailable: the local filesystem storage provider
                issues signed placeholder paths that no origin serves. Configure
                S3/MinIO object storage to enable signed-URL playback.
              </p>
            ) : (
              <audio controls src={playback.url} className="w-full" />
            )}
          </section>
        )}

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-primary">
            Sessions &amp; transcription jobs
          </h2>
          {sessions.length === 0 && jobs.length === 0 ? (
            <EmptyState
              icon={Mic}
              title="No sessions yet"
              description="Recording sessions and their transcription jobs will appear here."
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ul className="space-y-2">
                {sessions.map((session) => (
                  <li
                    key={session.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-primary truncate">
                        {formatSnakeCase(session.recording_type)} session
                      </p>
                      <p className="text-xs text-textMuted">
                        {session.start_time ? formatDateTime(session.start_time) : '—'}
                        {session.total_duration_seconds != null
                          ? ` · ${session.total_duration_seconds}s`
                          : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={session.status} />
                      {session.status === 'failed' && (
                        <button
                          onClick={() => recoverSession.mutate(session.id)}
                          disabled={recoverSession.isPending}
                          className="flex items-center gap-1 rounded border border-border px-2 py-1 text-xs text-primary hover:bg-surface transition disabled:opacity-60"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Recover
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <ul className="space-y-2">
                {jobs.map((job) => (
                  <li
                    key={job.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-primary truncate">
                        Transcription job {job.id.slice(0, 8)}
                      </p>
                      <p className="text-xs text-textMuted">
                        provider {job.provider}
                        {job.segments_count != null
                          ? ` · ${job.segments_count} segments`
                          : ''}
                        {job.error_message ? ` · ${job.error_message}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={job.status} />
                      {job.retry_count ? (
                        <span className="text-xs text-textMuted">
                          retries {job.retry_count}
                        </span>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recordings console"
        description="Live MediaRecorder capture with chunked upload, session controls, consent capture, uploaded recordings and signed-URL playback."
      />

      {mockTranscription && (
        <MockProviderBanner provider="Transcription provider (mock)" />
      )}
      {localPlayback && (
        <MockProviderBanner provider="Audio storage (local filesystem)" />
      )}

      <section className="bg-surface rounded-xl border border-border p-5 space-y-4">
        <h2 className="text-base font-semibold text-primary">Meeting</h2>
        {meetingsQuery.isLoading ? (
          <div className="h-10 w-full animate-pulse rounded bg-gray-200" />
        ) : meetingsQuery.isError && isForbidden(meetingsQuery.error) ? (
          <NotAuthorized onRetry={() => meetingsQuery.refetch()} />
        ) : meetingsQuery.isError ? (
          <ErrorState
            message={apiErrorMessage(meetingsQuery.error)}
            onRetry={() => meetingsQuery.refetch()}
          />
        ) : (
          <select
            value={meetingId}
            onChange={(e) => {
              setMeetingId(e.target.value);
              setUploadResult(null);
              setPlayback(null);
              adoptedMeetingRef.current = null;
            }}
            className={inputClass}
            disabled={liveActive || stoppingSession}
          >
            <option value="">Select a meeting</option>
            {(meetingsQuery.data ?? []).map((meeting) => (
              <option key={meeting.id} value={meeting.id}>
                {meeting.reference_number ?? meeting.title} — {meeting.title}
              </option>
            ))}
          </select>
        )}
      </section>

      <section className="bg-surface rounded-xl border border-border p-5 space-y-4">
        <h2 className="text-base font-semibold text-primary">Live capture</h2>
        {!canRecord && (
          <p className="text-sm text-textMuted">
            Your account does not hold meeting.record, so session controls are
            disabled.
          </p>
        )}
        <label className="flex items-start gap-2 text-sm text-primary">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            disabled={!canRecord || liveActive}
            className="mt-1 rounded border-border text-primary focus:ring-primary"
          />
          <span>
            Participant consent has been obtained for recording this meeting
            (required before the session can start).
          </span>
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {!liveActive ? (
            <button
              onClick={() => startSession.mutate()}
              disabled={!canRecord || !meetingId || !consent || startSession.isPending}
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 transition disabled:opacity-60"
            >
              {startSession.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              Start session
            </button>
          ) : (
            <>
              {liveSession?.status === 'active' ? (
                <button
                  onClick={() => pauseSession.mutate()}
                  disabled={pauseSession.isPending || stoppingSession}
                  className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-background transition disabled:opacity-60"
                >
                  <Pause className="h-4 w-4" />
                  Pause
                </button>
              ) : (
                <button
                  onClick={() => resumeSession.mutate()}
                  disabled={resumeSession.isPending || stoppingSession}
                  className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 transition disabled:opacity-60"
                >
                  <Play className="h-4 w-4" />
                  Resume
                </button>
              )}
              <button
                onClick={() => void finalizeSession(liveSession)}
                disabled={stoppingSession || stopSession.isPending}
                className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-background transition disabled:opacity-60"
              >
                <Square className="h-4 w-4" />
                Stop &amp; finalize
              </button>
            </>
          )}
        </div>
        {liveActive && (
          <div className="space-y-2">
            <p className="text-sm text-primary">
              Elapsed {formatTimestamp(elapsedSeconds * 1000)} · session{' '}
              {liveSession?.status} · {chunkUploads.confirmed}/
              {chunkUploads.sent} chunks uploaded ·{' '}
              {bytesLabel(chunkUploads.bytes)} captured
            </p>
            {chunkUploads.sent > 0 && (
              <div className="h-2 w-full overflow-hidden rounded bg-gray-200">
                <div
                  className="h-full bg-primary transition-all"
                  style={{
                    width: `${chunkUploads.sent === 0 ? 0 : Math.round((chunkUploads.confirmed / chunkUploads.sent) * 100)}%`,
                  }}
                />
              </div>
            )}
          </div>
        )}
      </section>

      <section className="bg-surface rounded-xl border border-border p-5 space-y-4">
        <h2 className="text-base font-semibold text-primary">
          Upload an existing recording
        </h2>
        <input
          type="file"
          accept={UPLOAD_ACCEPT}
          onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
          disabled={!canRecord || !meetingId || uploadRecording.isPending}
          className="block w-full text-sm text-primary"
        />
        <button
          onClick={() => uploadFile && uploadRecording.mutate(uploadFile)}
          disabled={!canRecord || !meetingId || !uploadFile || uploadRecording.isPending}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 transition disabled:opacity-60"
        >
          {uploadRecording.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
          Upload recording
        </button>
        {uploadProgress !== null && (
          <div className="h-2 w-full overflow-hidden rounded bg-gray-200">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        )}
        {uploadResult && (
          <div className="space-y-2 rounded-lg border border-border bg-background p-3">
            <div className="flex items-center gap-2">
              <StatusBadge status={uploadResult.recording.processing_status ?? uploadResult.recording.processingStatus ?? 'pending'} />
              <span className="text-xs text-textMuted">
                scanner {uploadResult.scan.provider} · configured{' '}
                {String(uploadResult.scan.configured)}
              </span>
            </div>
            {!uploadResult.scan.configured && (
              <MockProviderBanner provider="Malware scanner (noop)" />
            )}
          </div>
        )}
      </section>

      {actionError && <p className="text-sm text-danger">{actionError}</p>}

      {meetingId ? (
        renderListBody()
      ) : (
        <EmptyState
          icon={Mic}
          title="Select a meeting"
          description="Choose a meeting to load its recording sessions, recordings and transcription jobs."
        />
      )}

      <div className="text-xs text-textMuted">
        {originals.length} finalized/partial recording rows are listed for the
        selected meeting.{' '}
        <Link href="/meetings" className="underline">
          Back to meetings
        </Link>
      </div>
    </div>
  );
}
