'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckSquare, FileText, Loader2, Stamp, XCircle } from 'lucide-react';
import { get, post, apiErrorMessage, isForbidden } from '@/lib/api-client';
import { useAuth } from '@/contexts/AuthContext';
import PageHeader from '@/components/ui/PageHeader';
import DataTable, { type ColumnDef } from '@/components/ui/DataTable';
import StatusBadge from '@/components/ui/StatusBadge';
import ConfidentialityBadge from '@/components/ui/ConfidentialityBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';
import type { ApprovalQueueItem, ApprovalQueueResponse } from '@/types';

interface QueueRow extends ApprovalQueueItem {
  /** Composite DataTable key: queue ids repeat across item types. */
  rowKey: string;
}

type RowAction = 'approve' | 'reject' | 'return';

export default function ApprovalsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const permissions = user?.permissions ?? [];
  const [actionError, setActionError] = useState<string | null>(null);

  const queueQuery = useQuery<ApprovalQueueResponse>({
    queryKey: ['approvals', 'pending'],
    queryFn: () => get<ApprovalQueueResponse>('/api/approvals/pending'),
  });

  const queue = queueQuery.data;
  const rows: QueueRow[] = [
    ...(queue?.minutes ?? []).map((item) => ({
      ...item,
      type: 'minutes' as const,
      rowKey: `minutes-${item.id}`,
    })),
    ...(queue?.documents ?? []).map((item) => ({
      ...item,
      type: 'document' as const,
      rowKey: `document-${item.id}`,
    })),
    ...(queue?.briefings ?? []).map((item) => ({
      ...item,
      type: 'briefing' as const,
      rowKey: `briefing-${item.id}`,
    })),
  ];

  const actOnQueueItem = useMutation({
    mutationFn: (input: { row: QueueRow; action: RowAction }) => {
      const { row, action } = input;
      if (row.type === 'minutes') {
        // The approvals module exposes approve/reject; "return" is the minutes
        // module transition that sends the draft back to the author.
        return post(
          action === 'return'
            ? `/api/minutes/${row.id}/return`
            : `/api/approvals/minutes/${row.id}/${action}`
        );
      }
      return post(`/api/approvals/${row.type}s/${row.id}/${action}`);
    },
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({
        queryKey: ['approvals', 'pending'],
      });
    },
    onError: (error: unknown) => {
      setActionError(
        isForbidden(error)
          ? 'Not authorized. The matching approval permission is required for this action.'
          : apiErrorMessage(error, 'The approval action failed.')
      );
    },
  });

  const canActOn = (row: QueueRow): boolean => {
    if (row.type === 'minutes') return permissions.includes('minutes.approve');
    if (row.type === 'document') return permissions.includes('document.verify');
    return permissions.includes('briefing.approve');
  };

  const columns: ColumnDef<QueueRow>[] = [
    {
      key: 'type',
      header: 'Item',
      render: (row) => (
        <span className="text-sm font-medium text-primary">
          {row.type === 'minutes' ? 'Minutes' : row.type === 'document' ? 'Document' : 'Briefing'}
        </span>
      ),
    },
    {
      key: 'reference',
      header: 'Reference',
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate text-sm text-primary">{row.reference}</p>
          {row.type === 'minutes' && row.meeting_id ? (
            <Link
              href={`/meetings/${row.meeting_id}/minutes`}
              className="text-xs text-primary underline"
            >
              Open minutes editor
            </Link>
          ) : null}
        </div>
      ),
    },
    {
      key: 'classification',
      header: 'Classification',
      render: (row) =>
        row.classification ? (
          <ConfidentialityBadge level={row.classification} />
        ) : (
          <span className="text-xs text-textMuted">—</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => actOnQueueItem.mutate({ row, action: 'approve' })}
            disabled={!canActOn(row) || actOnQueueItem.isPending}
            className="flex items-center gap-1 rounded border border-border px-2 py-1 text-xs font-medium text-primary hover:bg-background transition disabled:opacity-50"
          >
            <CheckSquare className="h-3.5 w-3.5" />
            Approve
          </button>
          <button
            onClick={() => actOnQueueItem.mutate({ row, action: 'reject' })}
            disabled={!canActOn(row) || actOnQueueItem.isPending}
            className="flex items-center gap-1 rounded border border-border px-2 py-1 text-xs font-medium text-danger hover:bg-background transition disabled:opacity-50"
          >
            <XCircle className="h-3.5 w-3.5" />
            Reject
          </button>
          {row.type === 'minutes' && (
            <button
              onClick={() => actOnQueueItem.mutate({ row, action: 'return' })}
              disabled={!canActOn(row) || actOnQueueItem.isPending}
              className="flex items-center gap-1 rounded border border-border px-2 py-1 text-xs font-medium text-primary hover:bg-background transition disabled:opacity-50"
            >
              <Stamp className="h-3.5 w-3.5" />
              Return
            </button>
          )}
        </div>
      ),
    },
  ];

  const renderBody = () => {
    if (queueQuery.isLoading) {
      return (
        <div className="bg-surface rounded-xl border border-border p-4">
          <div className="h-4 w-1/3 animate-pulse rounded bg-gray-200" />
          <div className="mt-3 h-4 w-2/3 animate-pulse rounded bg-gray-200" />
        </div>
      );
    }
    if (queueQuery.isError && isForbidden(queueQuery.error)) {
      return <NotAuthorized onRetry={() => queueQuery.refetch()} />;
    }
    if (queueQuery.isError) {
      return (
        <ErrorState
          message={apiErrorMessage(queueQuery.error)}
          onRetry={() => queueQuery.refetch()}
        />
      );
    }
    if (rows.length === 0) {
      return (
        <EmptyState
          icon={CheckSquare}
          title="Approval queue is empty"
          description="No minutes, documents or briefings are currently waiting for your action."
        />
      );
    }
    return (
      <DataTable
        columns={columns}
        data={rows.map((row) => ({ ...row, id: row.rowKey }))}
        pagination={{
          page: 1,
          pageSize: rows.length,
          total: rows.length,
          onPageChange: () => undefined,
        }}
      />
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approvals center"
        description="Minutes, documents and briefings awaiting action by the current user."
        actions={
          actOnQueueItem.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin text-textMuted" />
          ) : (
            <FileText className="h-4 w-4 text-textMuted" />
          )
        }
      />
      {actionError && (
        <p className="text-sm text-danger" role="alert">
          {actionError}
        </p>
      )}
      {queue ? (
        <p className="text-xs text-textMuted">
          {queue.total} item(s) pending — {queue.minutes.length} minutes,{' '}
          {queue.documents.length} documents, {queue.briefings.length}{' '}
          briefings.
        </p>
      ) : null}
      {renderBody()}
    </div>
  );
}
