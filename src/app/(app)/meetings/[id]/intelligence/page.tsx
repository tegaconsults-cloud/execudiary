'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Brain,
  Link2,
  Loader2,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import {
  get,
  post,
  apiErrorMessage,
  isForbidden,
  isNotFound,
} from '@/lib/api-client';
import { useAuth } from '@/contexts/AuthContext';
import PageHeader from '@/components/ui/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';
import MockProviderBanner from '@/components/integration/MockProviderBanner';
import {
  ANALYSIS_SECTION_NAMES,
  ANALYSIS_SECTION_TITLES,
} from '@/lib/sections';
import type {
  AiAnalysisResponse,
  AiAnalysisVersionRow,
  AnalyzeMeetingResponse,
  AnalysisSectionPayload,
  Meeting,
} from '@/types';

export default function IntelligencePage() {
  const params = useParams<{ id: string }>();
  const meetingId = params?.id ?? '';
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const permissions = user?.permissions ?? [];
  const canGenerate = permissions.includes('minutes.create');
  const [actionError, setActionError] = useState<string | null>(null);
  const [providerStatus, setProviderStatus] = useState<{
    provider: string;
    configured: boolean;
  } | null>(null);

  const meetingQuery = useQuery<Meeting>({
    queryKey: ['meetings', 'detail', meetingId],
    queryFn: () => get<Meeting>(`/api/meetings/${meetingId}`),
    enabled: Boolean(meetingId),
  });

  const analysisQuery = useQuery<AiAnalysisResponse>({
    queryKey: ['ai', 'meetings', meetingId, 'analysis'],
    queryFn: () =>
      get<AiAnalysisResponse>(`/api/ai/meetings/${meetingId}/analysis`),
    enabled: Boolean(meetingId),
  });

  const analyzeMeeting = useMutation({
    mutationFn: () =>
      post<AnalyzeMeetingResponse>(`/api/ai/meetings/${meetingId}/analyze`),
    onSuccess: async (result) => {
      setActionError(null);
      setProviderStatus(result.provider_status);
      await queryClient.invalidateQueries({
        queryKey: ['ai', 'meetings', meetingId, 'analysis'],
      });
    },
    onError: (error: unknown) => {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. minutes.create is required to request an analysis.'
          : apiErrorMessage(error, 'Could not request the analysis.')
      );
    },
  });

  const meeting = meetingQuery.data;
  const analysis = analysisQuery.data?.analysis;
  const versions = analysisQuery.data?.versions ?? [];
  const latestVersion: AiAnalysisVersionRow | null =
    versions.length > 0 ? versions[versions.length - 1] : null;
  const payload = latestVersion?.structured_output_json ?? null;
  const sections: Record<string, AnalysisSectionPayload> =
    payload?.sections ?? {};

  const analysisMissing =
    analysisQuery.isError && isNotFound(analysisQuery.error);
  const analysisMock =
    payload?.mock === true ||
    payload?.provider === 'mock' ||
    providerStatus?.configured === false;

  const openEvidenceSegment = (segmentId: string) => {
    router.push(`/meetings/${meetingId}/transcription?segment=${segmentId}`);
  };

  const renderBody = () => {
    if (meetingQuery.isLoading || analysisQuery.isLoading) {
      return (
        <div className="space-y-3">
          <div className="h-6 w-1/3 animate-pulse rounded bg-gray-200" />
          {ANALYSIS_SECTION_NAMES.map((name) => (
            <div
              key={name}
              className="h-20 w-full animate-pulse rounded bg-gray-200"
            />
          ))}
        </div>
      );
    }
    if (meetingQuery.isError && isForbidden(meetingQuery.error)) {
      return <NotAuthorized onRetry={() => meetingQuery.refetch()} />;
    }
    if (meetingQuery.isError) {
      return (
        <ErrorState
          message={apiErrorMessage(meetingQuery.error)}
          onRetry={() => meetingQuery.refetch()}
        />
      );
    }
    if (analysisQuery.isError && isForbidden(analysisQuery.error)) {
      return <NotAuthorized onRetry={() => analysisQuery.refetch()} />;
    }
    if (analysisQuery.isError && !analysisMissing) {
      return (
        <ErrorState
          message={apiErrorMessage(analysisQuery.error)}
          onRetry={() => analysisQuery.refetch()}
        />
      );
    }

    return (
      <>
        {analysisMock && (
          <MockProviderBanner
            provider={
              payload?.provider === 'openai' || providerStatus?.provider === 'openai'
                ? 'AI analysis provider (OpenAI key absent)'
                : 'AI analysis provider (mock)'
            }
          />
        )}

        {analysis ? (
          <section className="bg-surface rounded-xl border border-border p-5 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={analysis.status} />
              <span className="text-xs text-textMuted">
                analysis_type {analysis.analysis_type}
                {analysis.model_used ? ` · model ${analysis.model_used}` : ''}
                {analysis.prompt_version
                  ? ` · prompt ${analysis.prompt_version}`
                  : ''}
                {latestVersion?.version_number != null
                  ? ` · version ${latestVersion.version_number}`
                  : ''}
              </span>
              {analysis.is_human_verified ? (
                <span className="text-xs font-medium text-emerald-700">
                  human-verified
                </span>
              ) : null}
            </div>
          </section>
        ) : null}

        {!analysis || analysisMissing || !payload ? (
          <EmptyState
            icon={Brain}
            title="No analysis yet"
            description={
              canGenerate
                ? 'Request the 12-section structured analysis for this meeting.'
                : 'An analysis has not been generated for this meeting; minutes.create is required to request one.'
            }
            action={
              canGenerate
                ? { label: 'Generate analysis', onClick: () => analyzeMeeting.mutate() }
                : undefined
            }
          />
        ) : (
          <section className="space-y-4">
            {ANALYSIS_SECTION_NAMES.map((name) => {
              const section = sections[name] ?? {
                entries: [],
                evidence_segment_ids: [],
                requires_verification: true,
              };
              return (
                <article
                  key={name}
                  className="bg-surface rounded-xl border border-border p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-primary">
                      {ANALYSIS_SECTION_TITLES[name] ?? name}
                    </h2>
                    {section.requires_verification && (
                      <span className="flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-medium text-orange-700">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Requires verification
                      </span>
                    )}
                  </div>
                  {section.entries.length === 0 ? (
                    <p className="text-sm text-textMuted">
                      No entries were produced for this section.
                    </p>
                  ) : (
                    <ul className="space-y-1">
                      {section.entries.map((entry, index) => (
                        <li
                          key={`${name}-${index}`}
                          className="text-sm text-primary"
                        >
                          {entry}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-textMuted">
                      Evidence segments:
                    </span>
                    {section.evidence_segment_ids.length === 0 ? (
                      <span className="text-xs text-textMuted">none</span>
                    ) : (
                      section.evidence_segment_ids.map((segmentId) => (
                        <button
                          key={segmentId}
                          onClick={() => openEvidenceSegment(segmentId)}
                          className="flex items-center gap-1 rounded border border-border px-2 py-0.5 text-xs font-medium text-primary hover:bg-background transition"
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          {segmentId.slice(0, 8)}
                        </button>
                      ))
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Meeting intelligence${meeting ? ` — ${meeting.title}` : ''}`}
        description="The 12-section structured analysis with verification flags and evidence links into the transcript."
        actions={
          <div className="flex items-center gap-2">
            {analysis && canGenerate && (
              <button
                onClick={() => analyzeMeeting.mutate()}
                disabled={analyzeMeeting.isPending}
                className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-background transition disabled:opacity-60"
              >
                {analyzeMeeting.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Re-run analysis
              </button>
            )}
            <Link
              href={`/meetings/${meetingId}`}
              className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-background transition"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to meeting
            </Link>
          </div>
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
