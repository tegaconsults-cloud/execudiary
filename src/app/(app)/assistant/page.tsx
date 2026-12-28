'use client';

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Brain, Loader2, Send } from 'lucide-react';
import { get, post, apiErrorMessage } from '@/lib/api-client';
import PageHeader from '@/components/ui/PageHeader';

interface Citation { resource_type: string; reference: string; label: string }
interface AssistantAnswer {
  answer: string;
  citations: Citation[];
  mock: boolean;
  intent_requires_confirmation?: { message?: string; detected_intent?: string };
  conversation_id: string;
}

export default function AssistantPage() {
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<AssistantAnswer[]>([]);

  const suggested = useQuery<{ queries?: string[] }>({
    queryKey: ['assistant', 'suggested'],
    queryFn: () => get<{ queries?: string[] }>('/api/assistant/suggested-queries'),
  });

  const ask = useMutation({
    mutationFn: (q: string) => post<AssistantAnswer>('/api/assistant/query', { query: q }),
    onSuccess: (data) => setHistory((prev) => [...prev, data]),
  });

  const submit = (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setQuery('');
    ask.mutate(trimmed);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="AI executive assistant" description="Ask questions about meetings, resolutions and action items. Answers cite the records they are based on." actions={<Brain className="h-4 w-4 text-textMuted" />} />
      {ask.isError && <p className="text-sm text-danger" role="alert">{apiErrorMessage(ask.error, 'The assistant request failed.')}</p>}
      <div className="rounded-xl border border-border bg-surface p-4">
        <div className="flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') submit(query); }}
            placeholder="e.g. What meetings does the Governor have tomorrow?"
            className="w-full rounded border border-border px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <button onClick={() => submit(query)} disabled={ask.isPending || !query.trim()} className="flex items-center gap-1 rounded bg-primary px-3 py-2 text-xs font-medium text-white disabled:opacity-50">
            {ask.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Ask
          </button>
        </div>
        {suggested.data?.queries?.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {suggested.data.queries.slice(0, 6).map((q) => (
              <button key={q} onClick={() => submit(q)} className="rounded-full border border-border px-3 py-1 text-xs text-primary hover:bg-background">{q}</button>
            ))}
          </div>
        ) : null}
      </div>
      {history.length === 0 ? (
        <p className="text-sm text-textMuted">No questions asked yet in this session.</p>
      ) : (
        <div className="space-y-4">
          {[...history].reverse().map((item, idx) => (
            <div key={`${item.conversation_id}-${idx}`} className="rounded-xl border border-border bg-surface p-4">
              {item.mock ? (
                <p className="mb-2 rounded border border-warning/40 bg-warning/10 px-2 py-1 text-xs text-warning">This integration requires configuration; output is mock data.</p>
              ) : null}
              {item.intent_requires_confirmation ? (
                <p className="text-sm font-medium text-warning">{item.intent_requires_confirmation.message ?? 'This action requires confirmation through the system interface.'}</p>
              ) : (
                <p className="whitespace-pre-wrap text-sm text-primary">{item.answer}</p>
              )}
              {item.citations?.length ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {item.citations.map((c, ci) => (
                    <span key={`${c.reference}-${ci}`} className="rounded border border-border px-2 py-1 text-xs text-textMuted">{c.label} ({c.resource_type})</span>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
