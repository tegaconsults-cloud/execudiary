'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  ArrowLeft,
  Bold,
  FileDown,
  FileText,
  GitCompare,
  Heading2,
  Italic,
  List,
  Loader2,
  MessageSquare,
  Send,
  Stamp,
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
import ConfidentialityBadge from '@/components/ui/ConfidentialityBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';
import MockProviderBanner from '@/components/integration/MockProviderBanner';
import { downloadExport } from '@/lib/downloads';
import {
  ANALYSIS_SECTION_NAMES,
  ANALYSIS_SECTION_TITLES,
} from '@/lib/sections';
import { formatDateTime } from '@/lib/utils';
import type {
  AnalysisSectionPayload,
  Meeting,
  MinuteApprovalRow,
  MinuteCommentRow,
  MinuteContentBlock,
  MinuteDiffResponse,
  MinuteVersionRow,
  MinutesRow,
} from '@/types';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Section scaffolding HTML seeded into the TipTap editor from draft content. */
function scaffoldHtml(content: MinuteContentBlock | null | undefined): string {
  const blocks: string[] = [];
  const meeting = (content?.meeting ?? {}) as Record<string, unknown>;
  blocks.push(
    `<h1>${escapeHtml(
      `${String(meeting.reference_number ?? '')} ${String(meeting.title ?? 'Minutes')}`.trim()
    )}</h1>`
  );

  const attendance = content?.attendance ?? [];
  blocks.push('<h2>Attendance</h2>');
  blocks.push(
    attendance.length
      ? `<ul>${attendance
          .map((row) => {
            const record = row as Record<string, unknown>;
            return `<li>${escapeHtml(
              `${String(record.user ?? '')} — ${String(record.attendance_status ?? '')}`.trim()
            )}</li>`;
          })
          .join('')}</ul>`
      : '<p>No attendance rows recorded.</p>'
  );

  const agenda = content?.agenda ?? [];
  blocks.push('<h2>Agenda Items</h2>');
  blocks.push(
    agenda.length
      ? `<ul>${agenda
          .map((row) => {
            const record = row as Record<string, unknown>;
            return `<li>${escapeHtml(
              `${String(record.item_number ?? record.order_index ?? '')} ${String(
                record.title ?? ''
              )}`.trim()
            )}</li>`;
          })
          .join('')}</ul>`
      : '<p>No agenda items recorded.</p>'
  );

  for (const name of ANALYSIS_SECTION_NAMES) {
    const section = content?.sections?.[name];
    blocks.push(`<h2>${escapeHtml(ANALYSIS_SECTION_TITLES[name])}</h2>`);
    const entries = section?.entries ?? [];
    blocks.push(
      entries.length
        ? `<ul>${entries
            .map((entry) => `<li>${escapeHtml(entry)}</li>`)
            .join('')}</ul>`
        : '<p>No entries for this section.</p>'
    );
  }

  return blocks.join('');
}

const TITLE_TO_SECTION: Record<string, string> = Object.fromEntries(
  ANALYSIS_SECTION_NAMES.map(
    (name) => [ANALYSIS_SECTION_TITLES[name].toLowerCase(), name]
  )
);

/** Merge manual edits from the editor HTML back into the 12 sections. */
function sectionsFromHtml(
  html: string,
  previous: Record<string, AnalysisSectionPayload> | undefined
): Record<string, AnalysisSectionPayload> {
  const merged: Record<string, AnalysisSectionPayload> = {};
  for (const name of ANALYSIS_SECTION_NAMES) {
    merged[name] = {
      entries: previous?.[name]?.entries ?? [],
      evidence_segment_ids: previous?.[name]?.evidence_segment_ids ?? [],
      requires_verification: previous?.[name]?.requires_verification ?? true,
    };
  }
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return merged;
  }
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const headings = Array.from(parsed.querySelectorAll('h2'));
  for (const heading of headings) {
    const key =
      TITLE_TO_SECTION[(heading.textContent ?? '').trim().toLowerCase()];
    if (!key) continue;
    const entries: string[] = [];
    let node = heading.nextElementSibling;
    while (node && node.tagName !== 'H2') {
      if (node.tagName === 'UL') {
        node.querySelectorAll('li').forEach((li) => {
          const text = (li.textContent ?? '').trim();
          if (text) entries.push(text);
        });
      }
      node = node.nextElementSibling;
    }
    merged[key] = {
      entries,
      evidence_segment_ids: previous?.[key]?.evidence_segment_ids ?? [],
      requires_verification: true,
    };
  }
  return merged;
}

export default function MinutesEditorPage() {
  const params = useParams<{ id: string }>();
  const meetingId = params?.id ?? '';
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const permissions = user?.permissions ?? [];
  const canCreate = permissions.includes('minutes.create');
  const canApprove = permissions.includes('minutes.approve');
  // Backend export routes accept document.download OR minutes.review; gate the
  // buttons the same way so an unauthorized user never reaches a 403.
  const canExport =
    permissions.includes('document.download') ||
    permissions.includes('minutes.review');

  const [actionError, setActionError] = useState<string | null>(null);
  const [changeSummary, setChangeSummary] = useState('');
  const [diffA, setDiffA] = useState('');
  const [diffB, setDiffB] = useState('');
  const [commentDraft, setCommentDraft] = useState('');
  const [editorSeed, setEditorSeed] = useState<{ versionId: string; html: string } | null>(
    null
  );

  const meetingQuery = useQuery<Meeting>({
    queryKey: ['meetings', 'detail', meetingId],
    queryFn: () => get<Meeting>(`/api/meetings/${meetingId}`),
    enabled: Boolean(meetingId),
  });

  const minutesListQuery = useQuery<MinutesRow[]>({
    queryKey: ['minutes', 'list'],
    queryFn: () => get<MinutesRow[]>('/api/minutes?page=1&page_size=200'),
  });

  const minutesRow = useMemo(
    () =>
      (minutesListQuery.data ?? []).find(
        (row) => row.meeting_id === meetingId
      ) ?? null,
    [minutesListQuery.data, meetingId]
  );

  const versionsQuery = useQuery<MinuteVersionRow[]>({
    queryKey: ['minutes', 'versions', minutesRow?.id],
    queryFn: () =>
      get<MinuteVersionRow[]>(`/api/minutes/${minutesRow?.id}/versions`),
    enabled: Boolean(minutesRow),
  });

  const commentsQuery = useQuery<MinuteCommentRow[]>({
    queryKey: ['minutes', 'comments', minutesRow?.id],
    queryFn: () =>
      get<MinuteCommentRow[]>(`/api/minutes/${minutesRow?.id}/comments`),
    enabled: Boolean(minutesRow),
  });

  const approvalsQuery = useQuery<MinuteApprovalRow[]>({
    queryKey: ['minutes', 'approvals', minutesRow?.id],
    queryFn: () =>
      get<MinuteApprovalRow[]>(`/api/minutes/${minutesRow?.id}/approvals`),
    enabled: Boolean(minutesRow),
  });

  const diffQuery = useQuery<MinuteDiffResponse>({
    queryKey: ['minutes', 'diff', minutesRow?.id, diffA, diffB],
    queryFn: () =>
      get<MinuteDiffResponse>(
        `/api/minutes/${minutesRow?.id}/versions/diff?a=${diffA}&b=${diffB}`
      ),
    enabled: Boolean(minutesRow) && Boolean(diffA) && Boolean(diffB),
  });

  const versions = versionsQuery.data ?? [];
  const currentVersion = useMemo(() => {
    if (versions.length === 0) return null;
    return (
      versions.find((version) => version.id === minutesRow?.current_version_id) ??
      versions[versions.length - 1]
    );
  }, [versions, minutesRow?.current_version_id]);

  useEffect(() => {
    if (!currentVersion) {
      setEditorSeed(null);
      return;
    }
    setEditorSeed({
      versionId: currentVersion.id,
      html: scaffoldHtml(currentVersion.content_json),
    });
  }, [currentVersion?.id, currentVersion?.content_json]);

  const editor = useEditor(
    {
      extensions: [StarterKit],
      content: editorSeed?.html ?? '',
      editable: true,
    },
    [editorSeed?.versionId]
  );

  const invalidateMinutes = async () => {
    await queryClient.invalidateQueries({ queryKey: ['minutes'] });
    await queryClient.invalidateQueries({
      queryKey: ['minutes', 'versions', minutesRow?.id],
    });
    await queryClient.invalidateQueries({
      queryKey: ['minutes', 'comments', minutesRow?.id],
    });
    await queryClient.invalidateQueries({
      queryKey: ['minutes', 'approvals', minutesRow?.id],
    });
  };

  const generateDraft = useMutation({
    mutationFn: () =>
      post(`/api/minutes/meetings/${meetingId}/generate-draft`, {}),
    onSuccess: async () => {
      setActionError(null);
      await invalidateMinutes();
    },
    onError: (error: unknown) => {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. minutes.create is required to generate a minutes draft.'
          : apiErrorMessage(error, 'Could not generate the minutes draft.')
      );
    },
  });

  const saveVersion = useMutation({
    mutationFn: () => {
      const html = editor?.getHTML() ?? '';
      const content: MinuteContentBlock = {
        ...(currentVersion?.content_json ?? {}),
        sections: sectionsFromHtml(
          html,
          currentVersion?.content_json?.sections
        ),
        rich_text_html: html,
      };
      return post(`/api/minutes/${minutesRow?.id}/versions`, {
        content_json: content,
        change_summary: changeSummary,
      });
    },
    onSuccess: async () => {
      setActionError(null);
      setChangeSummary('');
      await invalidateMinutes();
    },
    onError: (error: unknown) => {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. minutes.create is required to save minutes versions.'
          : apiErrorMessage(error, 'Could not save the new minutes version.')
      );
    },
  });

  const submitMinutes = useMutation({
    mutationFn: () => post(`/api/minutes/${minutesRow?.id}/submit`, {}),
    onSuccess: async () => {
      setActionError(null);
      await invalidateMinutes();
    },
    onError: (error: unknown) => {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. minutes.create is required to submit minutes.'
          : apiErrorMessage(error, 'Could not submit the minutes.')
      );
    },
  });

  const approvalAction = useMutation({
    mutationFn: (action: 'approve' | 'reject' | 'return') =>
      post(`/api/minutes/${minutesRow?.id}/${action}`, {}),
    onSuccess: async () => {
      setActionError(null);
      await invalidateMinutes();
    },
    onError: (error: unknown) => {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. minutes.approve is required to action minutes in review.'
          : apiErrorMessage(error, 'The approval action failed.')
      );
    },
  });

  const addComment = useMutation({
    mutationFn: () =>
      post(`/api/minutes/${minutesRow?.id}/comments`, {
        comments: commentDraft,
        version_id: currentVersion?.id ?? null,
      }),
    onSuccess: async () => {
      setActionError(null);
      setCommentDraft('');
      await invalidateMinutes();
    },
    onError: (error: unknown) => {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. minutes.create is required to comment on minutes.'
          : apiErrorMessage(error, 'Could not save the comment.')
      );
    },
  });

  const exportMinutes = async (format: 'pdf' | 'docx') => {
    if (!minutesRow) return;
    try {
      await downloadExport(
        `/api/minutes/${minutesRow.id}/export?format=${format}`,
        `${minutesRow.reference_number}.${format}`
      );
    } catch (error) {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. document.download or minutes.review is required to export minutes.'
          : apiErrorMessage(error, 'The minutes export failed.')
      );
    }
  };

  const meeting = meetingQuery.data;
  const analysisMock =
    currentVersion?.content_json?.analysis?.mock === true ||
    currentVersion?.content_json?.analysis?.provider === 'mock';
  const minutesStatus = minutesRow?.status ?? 'draft';

  const renderBody = () => {
    if (meetingQuery.isLoading || minutesListQuery.isLoading) {
      return (
        <div className="space-y-3">
          <div className="h-6 w-1/3 animate-pulse rounded bg-gray-200" />
          <div className="h-40 w-full animate-pulse rounded bg-gray-200" />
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
    if (minutesListQuery.isError && isForbidden(minutesListQuery.error)) {
      return <NotAuthorized onRetry={() => minutesListQuery.refetch()} />;
    }
    if (minutesListQuery.isError) {
      return (
        <ErrorState
          message={apiErrorMessage(minutesListQuery.error)}
          onRetry={() => minutesListQuery.refetch()}
        />
      );
    }

    if (!minutesRow) {
      return (
        <EmptyState
          icon={FileText}
          title="No minutes yet"
          description={
            canCreate
              ? 'Generate the first draft version from the meeting agenda, attendance register and AI analysis.'
              : 'Minutes have not been generated for this meeting; minutes.create is required to generate them.'
          }
          action={
            canCreate
              ? { label: 'Generate draft', onClick: () => generateDraft.mutate() }
              : undefined
          }
        />
      );
    }

    return (
      <>
        {analysisMock && (
          <MockProviderBanner provider="AI analysis feeding the minutes draft (mock)" />
        )}

        <section className="bg-surface rounded-xl border border-border p-5 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={minutesStatus} />
            <ConfidentialityBadge level={minutesRow.confidentiality} />
            <span className="text-xs text-textMuted">
              {minutesRow.reference_number}
              {currentVersion?.version_number != null
                ? ` · version ${currentVersion.version_number}`
                : ''}
              {currentVersion?.is_locked ? ' · locked by approval' : ''}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => void exportMinutes('pdf')}
              disabled={!canExport}
              className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-background transition disabled:opacity-60"
            >
              <FileDown className="h-4 w-4" />
              Export PDF
            </button>
            <button
              onClick={() => void exportMinutes('docx')}
              disabled={!canExport}
              className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-background transition disabled:opacity-60"
            >
              <FileDown className="h-4 w-4" />
              Export DOCX
            </button>
            {!canExport && (
              <span className="text-xs text-textMuted">
                Exports require document.download or minutes.review; the export
                buttons are disabled for your account.
              </span>
            )}
            {minutesStatus === 'draft' && canCreate && (
              <button
                onClick={() => submitMinutes.mutate()}
                disabled={submitMinutes.isPending}
                className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 transition disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                Submit for review
              </button>
            )}
            {minutesStatus === 'under_review' && canApprove && (
              <>
                <button
                  onClick={() => approvalAction.mutate('approve')}
                  disabled={approvalAction.isPending}
                  className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 transition disabled:opacity-60"
                >
                  <Stamp className="h-4 w-4" />
                  Approve
                </button>
                <button
                  onClick={() => approvalAction.mutate('reject')}
                  disabled={approvalAction.isPending}
                  className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-danger hover:bg-background transition disabled:opacity-60"
                >
                  Reject
                </button>
                <button
                  onClick={() => approvalAction.mutate('return')}
                  disabled={approvalAction.isPending}
                  className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-background transition disabled:opacity-60"
                >
                  Return
                </button>
              </>
            )}
          </div>
        </section>

        <section className="bg-surface rounded-xl border border-border p-5 space-y-4">
          <h2 className="text-base font-semibold text-primary">
            Rich text editor
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() =>
                editor?.chain().focus().toggleBold().run()
              }
              className="rounded border border-border p-1.5 text-primary hover:bg-background transition"
              aria-label="Bold"
            >
              <Bold className="h-4 w-4" />
            </button>
            <button
              onClick={() =>
                editor?.chain().focus().toggleItalic().run()
              }
              className="rounded border border-border p-1.5 text-primary hover:bg-background transition"
              aria-label="Italic"
            >
              <Italic className="h-4 w-4" />
            </button>
            <button
              onClick={() =>
                editor?.chain().focus().toggleHeading({ level: 2 }).run()
              }
              className="rounded border border-border p-1.5 text-primary hover:bg-background transition"
              aria-label="Section heading"
            >
              <Heading2 className="h-4 w-4" />
            </button>
            <button
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
              className="rounded border border-border p-1.5 text-primary hover:bg-background transition"
              aria-label="Bullet list"
            >
              <List className="h-4 w-4" />
            </button>
          </div>
          <div className="min-h-64 rounded-lg border border-border bg-background p-4">
            <EditorContent editor={editor} />
          </div>
          <div className="space-y-2">
            <label className="block text-xs text-textMuted">
              Change summary (mandatory for every saved version)
            </label>
            <input
              value={changeSummary}
              onChange={(e) => setChangeSummary(e.target.value)}
              className="w-full rounded-lg border border-border px-3 py-2 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-primary/30 transition"
              placeholder="Describe what changed in this version"
            />
            <button
              onClick={() => saveVersion.mutate()}
              disabled={
                !canCreate ||
                saveVersion.isPending ||
                !changeSummary.trim() ||
                !currentVersion
              }
              className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 transition disabled:opacity-60"
            >
              {saveVersion.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <GitCompare className="h-4 w-4" />
              )}
              Save as new version
            </button>
          </div>
        </section>

        <section className="bg-surface rounded-xl border border-border p-5 space-y-3">
          <h2 className="text-base font-semibold text-primary">
            Version history
          </h2>
          {versionsQuery.isLoading ? (
            <div className="h-16 w-full animate-pulse rounded bg-gray-200" />
          ) : versions.length === 0 ? (
            <p className="text-sm text-textMuted">No versions recorded yet.</p>
          ) : (
            <ul className="space-y-2">
              {versions.map((version) => (
                <li
                  key={version.id}
                  className="rounded-lg border border-border bg-background p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-primary">
                      v{version.version_number ?? '—'}
                      {version.id === currentVersion?.id ? ' (current)' : ''}
                    </span>
                    <span className="text-xs text-textMuted">
                      {version.created_at ? formatDateTime(version.created_at) : '—'}
                      {version.is_locked ? ' · locked' : ''}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-textMuted">
                    {version.change_summary ?? 'No change summary recorded.'}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
            <div>
              <label className="mb-1 block text-xs text-textMuted">
                Diff version A
              </label>
              <select
                value={diffA}
                onChange={(e) => setDiffA(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm text-primary"
              >
                <option value="">Select</option>
                {versions.map((version) => (
                  <option
                    key={version.id}
                    value={String(version.version_number ?? '')}
                  >
                    v{version.version_number ?? '—'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-textMuted">
                Diff version B
              </label>
              <select
                value={diffB}
                onChange={(e) => setDiffB(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm text-primary"
              >
                <option value="">Select</option>
                {versions.map((version) => (
                  <option
                    key={version.id}
                    value={String(version.version_number ?? '')}
                  >
                    v{version.version_number ?? '—'}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => diffQuery.refetch()}
              disabled={!diffA || !diffB}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-background transition disabled:opacity-60"
            >
              Compare
            </button>
          </div>
          {diffQuery.data && (
            <div className="space-y-2">
              <p className="text-xs text-textMuted">
                {diffQuery.data.fields_changed} field(s) changed between v
                {diffQuery.data.version_a} and v{diffQuery.data.version_b}
              </p>
              <ul className="max-h-64 space-y-1 overflow-y-auto">
                {diffQuery.data.changes.map((change) => (
                  <li
                    key={change.field}
                    className="rounded border border-border bg-background px-2 py-1 text-xs text-primary"
                  >
                    <span className="font-medium">{change.field}</span> ·{' '}
                    {change.change} · from{' '}
                    {change.from === null ? '—' : String(change.from)} to{' '}
                    {change.to === null ? '—' : String(change.to)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="bg-surface rounded-xl border border-border p-5 space-y-3">
          <h2 className="text-base font-semibold text-primary">Comments</h2>
          {commentsQuery.isLoading ? (
            <div className="h-12 w-full animate-pulse rounded bg-gray-200" />
          ) : (commentsQuery.data ?? []).length === 0 ? (
            <p className="text-sm text-textMuted">No comments yet.</p>
          ) : (
            <ul className="space-y-2">
              {(commentsQuery.data ?? []).map((comment) => (
                <li
                  key={comment.id}
                  className="rounded-lg border border-border bg-background p-3"
                >
                  <p className="text-sm text-primary">{comment.comments}</p>
                  <p className="text-xs text-textMuted">
                    {comment.created_at ? formatDateTime(comment.created_at) : '—'}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {canCreate && (
            <div className="space-y-2">
              <textarea
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                rows={2}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-primary/30 transition"
                placeholder="Add a review comment"
              />
              <button
                onClick={() => addComment.mutate()}
                disabled={addComment.isPending || !commentDraft.trim()}
                className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-background transition disabled:opacity-60"
              >
                <MessageSquare className="h-4 w-4" />
                Add comment
              </button>
            </div>
          )}
        </section>

        <section className="bg-surface rounded-xl border border-border p-5 space-y-3">
          <h2 className="text-base font-semibold text-primary">
            Approval trail
          </h2>
          {approvalsQuery.isLoading ? (
            <div className="h-12 w-full animate-pulse rounded bg-gray-200" />
          ) : (approvalsQuery.data ?? []).length === 0 ? (
            <p className="text-sm text-textMuted">
              No approval actions recorded yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {(approvalsQuery.data ?? []).map((approval) => (
                <li
                  key={approval.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background p-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-primary">
                      {approval.action}
                    </p>
                    <p className="truncate text-xs text-textMuted">
                      {approval.comments ?? 'No comment'}
                    </p>
                  </div>
                  <span className="text-xs text-textMuted">
                    {approval.actioned_at
                      ? formatDateTime(approval.actioned_at)
                      : '—'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Minutes editor${meeting ? ` — ${meeting.title}` : ''}`}
        description="TipTap rich text editing on top of versioned drafts, with change summaries, diffs, comments, approval actions and audited exports."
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
