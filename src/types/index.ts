export interface Organization {
  id: string;
  name: string;
  state: string;
  logoUrl?: string;
  isActive: boolean;
}

export interface Department {
  id: string;
  organizationId: string;
  name: string;
  code?: string;
  parentId?: string;
  children?: Department[];
}

export interface User {
  id: string;
  organizationId: string;
  email: string;
  firstName: string;
  lastName: string;
  middleName?: string;
  title?: string;
  phone?: string;
  avatarUrl?: string;
  isActive: boolean;
  isVerified: boolean;
  mfaEnabled: boolean;
  roles?: Role[];
  permissions?: string[];
}

export interface Role {
  id: string;
  name: string;
  code: string;
  isSystemRole: boolean;
}

export interface Permission {
  id: string;
  code: string;
  name: string;
  module: string;
}

export interface TokenResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  requiresMfa: boolean;
}

export interface DiaryEvent {
  id: string;
  organizationId: string;
  organization_id?: string;
  creatorId?: string;
  creator_id?: string;
  ownerId?: string;
  owner_id?: string;
  title: string;
  eventType: string;
  event_type?: string | null;
  category?: string | null;
  priority: string;
  startDatetime: string;
  endDatetime: string;
  start_datetime: string;
  end_datetime: string;
  status: string;
  confidentiality: string;
  location?: string | null;
  virtualLink?: string | null;
  virtual_link?: string | null;
  description?: string | null;
  isAllDay?: boolean;
  is_all_day?: boolean;
  isRecurring?: boolean;
  is_recurring?: boolean;
  isPrivate?: boolean;
  is_private?: boolean;
  requiresApproval?: boolean;
  requires_approval?: boolean;
  recurrenceRule?: string | null;
  recurrence_rule?: string | null;
  recurrenceEndDate?: string | null;
  recurrence_end_date?: string | null;
  recurrenceRootId?: string | null;
  recurrence_root_id?: string | null;
  approvedBy?: string | null;
  approved_by?: string | null;
  approvedAt?: string | null;
  approved_at?: string | null;
  notes?: string | null;
  meetingId?: string | null;
  meeting_id?: string | null;
}

export interface EventParticipantRow {
  id: string;
  event_id: string;
  user_id: string;
  role: string;
  invitation_status: string;
  notified_at?: string | null;
  response_at?: string | null;
  response_note?: string | null;
}

export interface DiaryConflictEvent {
  id: string;
  title: string;
  owner_id: string;
  start_datetime: string;
  end_datetime: string;
  status?: string;
  confidentiality?: string;
  is_private?: boolean;
}

export interface AvailabilityRuleRow {
  id: string;
  user_id: string;
  rule_type: string;
  start_datetime: string;
  end_datetime: string;
  reason?: string | null;
}

export interface DiaryConflictsResponse {
  events: DiaryConflictEvent[];
  blocking_rules: AvailabilityRuleRow[];
}

export interface SuggestedSlot {
  start_datetime: string;
  end_datetime: string;
}

export interface SuggestSlotsResponse {
  slots: SuggestedSlot[];
}

export interface DiaryEventMutationResponse {
  event: DiaryEvent;
  occurrences: DiaryEvent[];
  reminders_created?: number;
  notifications_enqueued?: number;
}

export interface Meeting {
  id: string;
  organizationId: string;
  organization_id?: string;
  referenceNumber: string;
  reference_number?: string;
  title: string;
  meetingType: string;
  meeting_type?: string;
  scheduledStart: string;
  scheduled_start?: string;
  scheduledEnd: string;
  scheduled_end?: string;
  actualStart?: string | null;
  actual_start?: string | null;
  actualEnd?: string | null;
  actual_end?: string | null;
  status: string;
  confidentiality: string;
  location?: string;
  venue?: string | null;
  description?: string;
  notes?: string | null;
  chairpersonId?: string | null;
  chairperson_id?: string | null;
  secretaryId?: string | null;
  secretary_id?: string | null;
  quorumRequired?: number | null;
  quorum_required?: number | null;
  quorumMet?: boolean | null;
  quorum_met?: boolean | null;
  isEmergency?: boolean;
  is_emergency?: boolean;
  emergencyReason?: string | null;
  emergency_reason?: string | null;
  diaryEventId?: string | null;
  diary_event_id?: string | null;
  createdBy?: string | null;
  created_by?: string | null;
  createdAt?: string;
  created_at?: string;
}

export interface MeetingMutationResponse {
  meeting: Meeting;
  notifications_enqueued?: number;
}

export interface MeetingAttendanceRow {
  id: string;
  meeting_id: string;
  user_id: string;
  attendance_status?: string | null;
  rsvp_status?: string | null;
  arrival_time?: string | null;
  departure_time?: string | null;
  proxy_user_id?: string | null;
  recorded_by?: string | null;
  recorded_at?: string | null;
}

export interface MeetingAgendaRow {
  id: string;
  meeting_id: string;
  version: number;
  is_final?: boolean;
  created_by?: string | null;
  approved_by?: string | null;
  approved_at?: string | null;
  created_at?: string;
}

export interface QuorumResponse {
  present_count: number;
  virtual_count: number;
  counted_present: number;
  quorum_required: number | null;
  quorum_met: boolean;
}

export interface MemorandumRow {
  id: string;
  document_file_id: string;
  title: string;
  classification: string;
  agenda_item_id: string | null;
}

export interface UserSummary {
  id: string;
  organization_id: string;
  email: string;
  first_name: string;
  last_name: string;
  title?: string | null;
  is_active: boolean;
}

export interface UserListResponse {
  items: UserSummary[];
  total: number;
  page: number;
  page_size: number;
}

export interface AgendaItem {
  id: string;
  meetingId?: string;
  meeting_id?: string;
  agendaId?: string;
  agenda_id?: string;
  title: string;
  itemNumber?: string | null;
  item_number?: string | null;
  itemType?: string | null;
  item_type?: string | null;
  orderIndex?: number | null;
  order_index?: number | null;
  status?: string;
  presenterId?: string | null;
  presenter_id?: string | null;
  durationMinutes?: number | null;
  allocated_minutes?: number | null;
  allocatedMinutes?: number | null;
  deferredToMeetingId?: string | null;
  deferred_to_meeting_id?: string | null;
  description?: string | null;
  notes?: string | null;
}

export interface MeetingMinutes {
  id: string;
  meetingId: string;
  referenceNumber: string;
  status: string;
  confidentiality: string;
  content?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Resolution {
  id: string;
  meetingId: string;
  referenceNumber: string;
  title: string;
  resolutionType: string;
  status: string;
  confidentiality: string;
  adoptedAt?: string;
  description?: string;
}

export interface ActionItem {
  id: string;
  resolutionId: string;
  referenceNumber: string;
  title: string;
  priority: string;
  deadline?: string;
  status: string;
  completionPercentage: number;
  assignedTo?: string;
  description?: string;
}

export interface Recording {
  id: string;
  meetingId?: string;
  meeting_id?: string;
  sessionId?: string;
  session_id?: string;
  organizationId?: string;
  organization_id?: string;
  fileKey?: string;
  file_key?: string;
  file_hash_sha256?: string | null;
  file_size_bytes?: number | null;
  mime_type?: string | null;
  durationSeconds?: number | null;
  duration_seconds?: number | null;
  sequence_number?: number | null;
  upload_status?: string | null;
  is_original?: boolean;
  is_partial?: boolean;
  processingStatus: string;
  processing_status?: string;
  uploaded_by?: string | null;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
}

export interface RecordingSessionRow {
  id: string;
  meeting_id: string;
  organization_id?: string;
  started_by?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  status: string;
  recording_type: string;
  total_duration_seconds?: number | null;
  last_heartbeat_at?: string | null;
  participant_consent_obtained?: boolean;
  created_at?: string;
}

export interface TranscriptionJobRow {
  id: string;
  recording_id: string;
  meeting_id: string;
  provider: string;
  status: string;
  started_at?: string | null;
  completed_at?: string | null;
  error_message?: string | null;
  segments_count?: number | null;
  word_count?: number | null;
  language_detected?: string | null;
  provider_job_id?: string | null;
  retry_count?: number;
  created_at?: string;
}

export interface SpeakerRow {
  id: string;
  meeting_id: string;
  organization_id?: string;
  label: string;
  user_id?: string | null;
  verified_by?: string | null;
  verified_at?: string | null;
  verification_confidence?: number | null;
  is_verified: boolean;
}

export interface ScanResult {
  provider: string;
  configured: boolean;
  status?: string | null;
  detail?: string | null;
}

export interface PlaybackUrlResponse {
  url: string;
  expires_minutes: number;
  storage_provider: string;
}

export interface RecordingUploadResponse {
  recording: Recording;
  scan: ScanResult;
  storage?: { provider: string };
}

export interface StopSessionResponse {
  session: RecordingSessionRow;
  recording: Recording;
  transcription_job: { id: string; status: string; provider: string };
  transcription_enqueued?: boolean;
}

export interface RecoverSessionResponse {
  recording: Recording;
  chunks_recovered: number;
}

export interface SegmentSearchRow {
  id: string;
  meeting_id: string;
  recording_id: string;
  start_time_ms: number | null;
  end_time_ms: number | null;
  text: string | null;
  confidence_score: number | null;
  is_edited: boolean;
}

export interface AnalysisSectionPayload {
  entries: string[];
  evidence_segment_ids: string[];
  requires_verification: boolean;
}

export interface AiStructuredOutput {
  mock?: boolean;
  provider?: string;
  prompt_version?: string;
  sections: Record<string, AnalysisSectionPayload>;
}

export interface AiAnalysisRow {
  id: string;
  meeting_id: string;
  analysis_type: string;
  model_used?: string | null;
  prompt_version?: string | null;
  status: string;
  is_human_verified?: boolean;
  verified_by?: string | null;
  verified_at?: string | null;
  input_tokens?: number | null;
  output_tokens?: number | null;
}

export interface AiAnalysisVersionRow {
  id: string;
  analysis_id: string;
  version_number?: number | null;
  structured_output_json?: AiStructuredOutput | null;
  requires_verification_flags_json?: Record<string, boolean> | null;
  created_at?: string | null;
}

export interface AiAnalysisResponse {
  analysis: AiAnalysisRow;
  versions: AiAnalysisVersionRow[];
  sections: string[];
}

export interface AnalyzeMeetingResponse {
  analysis: AiAnalysisRow;
  version: AiAnalysisVersionRow;
  sections: string[];
  provider_status: { provider: string; configured: boolean };
  task_enqueued?: boolean;
}

export interface MinutesRow {
  id: string;
  meeting_id: string;
  organization_id?: string;
  reference_number: string;
  current_version_id?: string | null;
  status: string;
  confidentiality: string;
  created_by?: string | null;
  created_at?: string | null;
}

export interface MinuteContentBlock {
  meeting?: Record<string, unknown>;
  attendance?: Array<Record<string, unknown>>;
  agenda?: Array<Record<string, unknown>>;
  sections?: Record<string, AnalysisSectionPayload>;
  analysis?: {
    source?: string;
    mock?: boolean;
    provider?: string;
    analysis_version_id?: string;
    requires_verification_flags?: Record<string, boolean>;
  };
  rich_text_html?: string;
  [key: string]: unknown;
}

export interface MinuteVersionRow {
  id: string;
  minutes_id: string;
  version_number?: number | null;
  content_json?: MinuteContentBlock | null;
  change_summary?: string | null;
  is_locked: boolean;
  created_by?: string | null;
  created_at?: string | null;
}

export interface MinuteApprovalRow {
  id: string;
  minutes_id: string;
  version_id: string;
  workflow_step?: number | null;
  approver_id: string;
  action: string;
  comments?: string | null;
  actioned_at?: string | null;
}

export interface MinuteCommentRow {
  id: string;
  minutes_id: string;
  version_id?: string | null;
  comments: string;
  created_by?: string | null;
  created_at?: string | null;
}

export interface MinuteDiffChange {
  field: string;
  change: 'added' | 'removed' | 'changed' | string;
  from: unknown;
  to: unknown;
}

export interface MinuteDiffResponse {
  fields_changed: number;
  changes: MinuteDiffChange[];
  version_a: number;
  version_b: number;
}

export interface ApprovalQueueItem {
  id: string;
  type: 'minutes' | 'document' | 'briefing' | string;
  reference: string;
  meeting_id?: string | null;
  status: string;
  current_version_id?: string | null;
  title?: string | null;
  classification?: string | null;
  report_type?: string | null;
  recipient_id?: string | null;
}

export interface ApprovalQueueResponse {
  minutes: ApprovalQueueItem[];
  documents: ApprovalQueueItem[];
  briefings: ApprovalQueueItem[];
  total: number;
}

export interface TranscriptSegment {
  id: string;
  recordingId?: string;
  recording_id?: string;
  meetingId?: string;
  meeting_id?: string;
  speakerId?: string | null;
  speaker_id?: string | null;
  speakerLabel?: string;
  speaker_label?: string;
  startTimeMs?: number | null;
  start_time_ms?: number | null;
  endTimeMs?: number | null;
  end_time_ms?: number | null;
  text: string;
  confidence?: number | null;
  confidence_score?: number | null;
  is_edited?: boolean;
  edited_by?: string | null;
  edited_at?: string | null;
  original_text?: string | null;
  language_code?: string | null;
  agenda_item_id?: string | null;
  createdAt?: string;
  created_at?: string;
}

export interface AuditLog {
  id: string;
  userId?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  riskLevel: string;
  createdAt: string;
  ipAddress?: string;
  details?: Record<string, unknown>;
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  channel: string;
  isRead: boolean;
  createdAt: string;
  type?: string;
  resourceId?: string;
  resourceType?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ApiError {
  detail: string;
  status: number;
}

export interface AdminStats {
  userCount: number;
  activeSessions: number;
  storageUsageBytes: number;
  storageUsageGb: number;
}

export interface BackgroundJob {
  id: string;
  name: string;
  status: string;
  lastRunAt?: string;
  nextRunAt?: string;
  errorMessage?: string;
}

export interface Transcription {
  id: string;
  recordingId: string;
  status: string;
  createdAt: string;
  completedAt?: string;
  language?: string;
}

export interface Document {
  id: string;
  organizationId: string;
  title: string;
  fileKey: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  createdAt: string;
  confidentiality: string;
}

export interface DiaryConflict {
  event1Id: string;
  event2Id: string;
  event1Title: string;
  event2Title: string;
  overlapStart: string;
  overlapEnd: string;
}

export interface CountResponse {
  count: number;
}
