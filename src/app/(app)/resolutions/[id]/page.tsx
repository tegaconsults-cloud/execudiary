'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Stamp } from 'lucide-react';
import { get, apiErrorMessage, isForbidden, isNotFound } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import ErrorState from '@/components/ui/ErrorState';
import NotAuthorized from '@/components/ui/NotAuthorized';

interface ResolutionDetail {
  id: string;
  reference_number: string;
  title: string;
  description?: string;
  status: string;
  resolution_type?: string;
  meeting_id?: string;
  minutes_id?: string;
  adopted_at?: string;
  effective_date?: string;
}

export default function ResolutionDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const detail = useQuery<ResolutionDetail>({
    queryKey: ['resolutions', 'detail', id],
    queryFn: () => get<ResolutionDetail>(`/api/resolutions/${id}`),
    enabled: Boolean(id),
  });

  const data = detail.data;

  return (
    <div className="space-y-6">
      <PageHeader title={data ? `Resolution ${data.reference_number}` : 'Resolution'} description="Provenance, status and amendment history for this council resolution." actions={<Stamp className="h-4 w-4 text-textMuted" />} />
      {detail.isLoading ? (
        <div className="bg-surface rounded-xl border border-border p-4"><div className="h-4 w-1/3 animate-pulse rounded bg-gray-200" /></div>
      ) : detail.isError && isForbidden(detail.error) ? (
        <NotAuthorized onRetry={() => detail.refetch()} />
      ) : detail.isError && isNotFound(detail.error) ? (
        <ErrorState message="Resolution not found." onRetry={() => detail.refetch()} />
      ) : detail.isError ? (
        <ErrorState message={apiErrorMessage(detail.error)} onRetry={() => detail.refetch()} />
      ) : data ? (
        <div className="space-y-4 rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center gap-3">
            <StatusBadge status={data.status} />
            <span className="text-xs text-textMuted">{data.resolution_type ?? 'resolution'}</span>
          </div>
          <h2 className="text-lg font-semibold text-primary">{data.title}</h2>
          {data.description ? <p className="text-sm text-textMuted">{data.description}</p> : null}
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-xs uppercase text-textMuted">Originating meeting</dt><dd className="text-primary">{data.meeting_id ?? '—'}</dd></div>
            <div><dt className="text-xs uppercase text-textMuted">Source minutes</dt><dd className="text-primary">{data.minutes_id ?? '—'}</dd></div>
            <div><dt className="text-xs uppercase text-textMuted">Adopted at</dt><dd>{data.adopted_at ?? '—'}</dd></div>
            <div><dt className="text-xs uppercase text-textMuted">Effective date</dt><dd>{data.effective_date ?? '—'}</dd></div>
          </dl>
          <p className="text-xs text-textMuted">Action items created from this resolution are listed under Actions with their ACT references.</p>
        </div>
      ) : null}
    </div>
  );
}
