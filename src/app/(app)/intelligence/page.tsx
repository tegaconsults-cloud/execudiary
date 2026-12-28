'use client';

import Link from 'next/link';
import { Brain } from 'lucide-react';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';

export default function IntelligencePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Meeting intelligence"
        description="AI-powered analysis of council proceedings — decisions, proposals, action items and matters requiring attention."
        actions={<Brain className="h-4 w-4 text-textMuted" />}
      />
      <EmptyState
        icon={Brain}
        title="Open a meeting to view intelligence"
        description="AI analysis and the 12-section intelligence report are generated per meeting. Open a meeting then navigate to its Intelligence tab."
      />
      <div className="rounded-xl border border-border bg-surface p-6">
        <h3 className="text-sm font-semibold text-primary">How to use</h3>
        <ol className="mt-3 space-y-2 text-sm text-textMuted list-decimal list-inside">
          <li>Open a meeting from the <Link href="/meetings" className="text-primary underline">Meetings list</Link>.</li>
          <li>Navigate to the <span className="font-medium text-primary">Intelligence</span> tab on the meeting detail page.</li>
          <li>Click <span className="font-medium text-primary">Generate analysis</span> — the AI processes the verified transcript, agenda items and secretariat notes.</li>
          <li>Review the 12 sections: summary, agenda discussions, decisions, proposals, action items, unresolved matters and more.</li>
          <li>Items marked <span className="font-medium text-warning">Requires verification</span> must be confirmed by an authorized officer before they enter the official record.</li>
          <li>Once verified, generate draft minutes from the analysis via the <Link href="/minutes" className="text-primary underline">Minutes</Link> workflow.</li>
        </ol>
        <p className="mt-4 text-xs text-textMuted">The AI never fabricates decisions or statements. If the transcript lacks evidence for a claim, it is flagged for human verification rather than asserted as fact.</p>
      </div>
    </div>
  );
}
