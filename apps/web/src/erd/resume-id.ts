/**
 * Legacy screens still store generated demo resumes with short IDs (for example
 * `R-...`) while API-backed resumes use UUIDs. Only API-backed IDs may be sent
 * to the Selection and Payment endpoints.
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isApiBackedResumeId(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}
