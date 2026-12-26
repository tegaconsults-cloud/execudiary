'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Plus, Users2 } from 'lucide-react';
import { get, isForbidden, apiErrorMessage } from '@/lib/api-client';
import { hasPermission } from '@/lib/auth';
import { useAuth } from '@/contexts/AuthContext';
import PageHeader from '@/components/ui/PageHeader';
import DataTable from '@/components/ui/DataTable';
import StatusBadge from '@/components/ui/StatusBadge';
import ConfidentialityBadge from '@/components/ui/ConfidentialityBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';
import { formatDateTime } from '@/lib/utils';
import type { Meeting } from '@/types';

const MEETING_TYPES = [
  'exco',
  'cabinet',
  'committee',
  'bilateral',
  'emergency',
  'adhoc',
];
const MEETING_STATUSES = [
  'draft',
  'scheduled',
  'in_progress',
  'completed',
  'cancelled',
  'postponed',
];
const PAGE_SIZE = 10;

const selectClass =
  'rounded-lg border border-border px-3 py-2 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-primary/30 transition';

function meetingStart(meeting: Meeting): string {
  return meeting.scheduled_start ?? meeting.scheduledStart ?? '';
}
function meetingEnd(meeting: Meeting): string {
  return meeting.scheduled_end ?? meeting.scheduledEnd ?? '';
}

export default function MeetingsListPage() {
  const { user } = useAuth();
  const permissions = user?.permissions ?? [];
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const meetingsQuery = useQuery<Meeting[]>({
    queryKey: [
      'meetings',
      'list',
      typeFilter,
      statusFilter,
    ],
    queryFn: () => {
      const params = new URLSearchParams({ page: '1', page_size: '200' });
      if (typeFilter) params.set('meeting_type', typeFilter);
      if (statusFilter) params.set('status', statusFilter);
      return get<Meeting[]>(`/api/meetings?${params.toString()}`);
    },
  });

  const filtered = useMemo(() => {
    const fromTime = dateFrom ? new Date(dateFrom).getTime() : null;
    const toTime = dateTo ? new Date(dateTo).getTime() : null;
    const needle = search.trim().toLowerCase();
    return (meetingsQuery.data ?? []).filter((meeting) => {
      const start = meetingStart(meeting);
      const startMs = start ? new Date(start).getTime() : null;
      if (fromTime !== null && (startMs === null || startMs < fromTime)) return false;
      if (toTime !== null && (startMs === null || startMs > toTime)) return false;
      if (needle) {
        const haystack = `${meeting.reference_number ?? ''} ${meeting.title}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [meetingsQuery.data, dateFrom, dateTo, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const columns = [
    {
      key: 'reference_number',
      header: 'Reference',
      render: (meeting: Meeting) => (
        <Link
          href={`/meetings/${meeting.id}`}
          className="text-sm font-medium text-accent hover:underline"
        >
          {meeting.reference_number ?? meeting.referenceNumber ?? '—'}
        </Link>
      ),
    },
    {
      key: 'title',
      header: 'Title',
      render: (meeting: Meeting) => (
        <Link href={`/meetings/${meeting.id}`} className="text-sm text-primary hover:underline">
          {meeting.title}
        </Link>
      ),
    },
    {
      key: 'meeting_type',
      header: 'Type',
      render: (meeting: Meeting) =>
        meeting.meeting_type ?? meeting.meetingType ?? '—',
    },
    {
      key: 'scheduled_start',
      header: 'Scheduled',
      render: (meeting: Meeting) => {
        const start = meetingStart(meeting);
        const end = meetingEnd(meeting);
        return (
          <span className="text-sm text-primary">
            {start ? formatDateTime(start) : '—'}
            {end ? ` — ${formatDateTime(end)}` : ''}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (meeting: Meeting) =>
        meeting.status ? <StatusBadge status={meeting.status} /> : '—',
    },
    {
      key: 'confidentiality',
      header: 'Confidentiality',
      render: (meeting: Meeting) =>
        meeting.confidentiality ? (
          <ConfidentialityBadge level={meeting.confidentiality} />
        ) : (
          '—'
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Meetings"
        description="All meetings with type, status and date-range filters."
        actions={
          hasPermission(permissions, 'meeting.create') ? (
            <Link
              href="/meetings/new"
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 transition"
            >
              <Plus className="h-4 w-4" />
              New meeting
            </Link>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-end gap-3 bg-surface border border-border rounded-xl p-4">
        <div>
          <label className="block text-xs font-medium text-textMuted mb-1">
            Type
          </label>
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className={selectClass}
          >
            <option value="">All types</option>
            {MEETING_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-textMuted mb-1">
            Status
          </label>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className={selectClass}
          >
            <option value="">All statuses</option>
            {MEETING_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-textMuted mb-1">
            From
          </label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            className={selectClass}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-textMuted mb-1">
            To
          </label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            className={selectClass}
          />
        </div>
      </div>

      {meetingsQuery.isLoading ? (
        <DataTable
          columns={columns}
          data={[]}
          isLoading
          pagination={{
            page: 1,
            pageSize: PAGE_SIZE,
            total: 0,
            onPageChange: () => undefined,
          }}
        />
      ) : meetingsQuery.isError && isForbidden(meetingsQuery.error) ? (
        <NotAuthorized onRetry={() => meetingsQuery.refetch()} />
      ) : meetingsQuery.isError ? (
        <ErrorState
          message={apiErrorMessage(meetingsQuery.error)}
          onRetry={() => meetingsQuery.refetch()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users2}
          title="No meetings match these filters"
          description="Adjust the type, status or date-range filters, or create a new meeting."
        />
      ) : (
        <DataTable
          columns={columns}
          data={pageRows}
          searchValue={search}
          onSearch={(value) => {
            setSearch(value);
            setPage(1);
          }}
          pagination={{
            page: currentPage,
            pageSize: PAGE_SIZE,
            total: filtered.length,
            onPageChange: setPage,
          }}
        />
      )}
    </div>
  );
}
