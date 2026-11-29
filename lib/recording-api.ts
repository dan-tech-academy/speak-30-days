export type FeedbackSummary = {
  status: "processing" | "ready" | "failed";
  rate: number | null;
  rate_unit: "wpm" | "cpm" | null;
  target_rate: number | null;
  filler_count: number | null;
  script_coverage: number | null;
};

/** A recording's columns joined with its plan, day, clean-up version and feedback. */
export type RecordingRow = {
  id: string;
  plan_id: string;
  day_number: number;
  kind: "audio" | "video";
  mime_type: string;
  size_bytes: number;
  duration_ms: number | null;
  created_at: number;
  cleaned_id: string | null;
  cleaned_status: string | null;
  cleaned_size_bytes: number | null;
  cleaned_updated_at: number | null;
  feedback_status: FeedbackSummary["status"] | null;
  feedback_metrics_json: string | null;
  day_title: string | null;
  plan_status: string;
  plan_language: string;
};

export function feedbackSummary(status: FeedbackSummary["status"] | null, metricsJson: string | null): FeedbackSummary | null {
  if (!status) return null;
  let metrics: { rate?: number; rate_unit?: "wpm" | "cpm"; target_rate?: number; filler_count?: number; script_coverage?: number } = {};
  try { metrics = JSON.parse(metricsJson || "{}"); } catch { /* malformed metrics are omitted */ }
  return {
    status,
    rate: metrics.rate ?? null,
    rate_unit: metrics.rate_unit ?? null,
    target_rate: metrics.target_rate ?? null,
    filler_count: metrics.filler_count ?? null,
    script_coverage: metrics.script_coverage ?? null,
  };
}

/**
 * A recording as GET /api/recordings and GET /api/plan return it: every joined column plus the `feedback`,
 * `cleaned` and `media_available` summaries. API clients rely on these keys, so only add to them.
 */
export function apiRecording(row: RecordingRow, mediaAvailable: boolean) {
  return {
    ...row,
    media_available: mediaAvailable,
    feedback: feedbackSummary(row.feedback_status, row.feedback_metrics_json),
    cleaned: row.cleaned_status ? { status: row.cleaned_status, size_bytes: row.cleaned_size_bytes } : null,
  };
}
