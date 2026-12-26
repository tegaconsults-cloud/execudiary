/**
 * The 12 structured analysis sections produced by the AI intelligence service.
 * Mirrors backend/app/services/ai/sections.py (SECTION_NAMES / SECTION_TITLES).
 */
export const ANALYSIS_SECTION_NAMES = [
  'summary',
  'agenda_discussions',
  'issues_raised',
  'proposals',
  'recommendations',
  'questions_and_answers',
  'confirmed_decisions',
  'unresolved_matters',
  'proposed_actions',
  'responsible_ministries',
  'proposed_deadlines',
  'matters_requiring_attention',
] as const;

export const ANALYSIS_SECTION_TITLES: Record<string, string> = {
  summary: 'Summary',
  agenda_discussions: 'Agenda Discussions',
  issues_raised: 'Issues Raised',
  proposals: 'Proposals',
  recommendations: 'Recommendations',
  questions_and_answers: 'Questions and Answers',
  confirmed_decisions: 'Confirmed Decisions',
  unresolved_matters: 'Unresolved Matters',
  proposed_actions: 'Proposed Actions',
  responsible_ministries: 'Responsible Ministries / Departments',
  proposed_deadlines: 'Proposed Deadlines',
  matters_requiring_attention: 'Matters Requiring Executive Attention',
};

export function formatTimestamp(ms: number | null | undefined): string {
  const totalSeconds = Math.max(0, Math.floor((ms ?? 0) / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
