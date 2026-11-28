export type ConceptId =
  | 'sorted_array'
  | 'search_boundaries'
  | 'pivot_selection'
  | 'comparison_logic'
  | 'range_update'
  | 'termination'
  | 'edge_cases';

export type ConceptStatus =
  | 'unknown'
  | 'gap_detected'
  | 'developing'
  | 'demonstrated'
  | 'verified';

export type SessionStatus = 'active' | 'paused' | 'completed';

export type HintLevel = 0 | 1 | 2 | 3 | 4 | 5;

export interface PublicConcept {
  slot: number;
  concept_id: ConceptId | null;
  label: string;
  status: ConceptStatus;
}

export interface Progress {
  completed: number;
  total: 2 | 7;
}

export interface PublicTaskSpec {
  topic_id?: string | null;
  task_id: string;
  statement: string;
  array: number[];
  target: number;
}

export interface TutorMessage {
  message_id: string;
  reply: string;
}

export interface ProgressResponse {
  session_id: string;
  current_concept: ConceptId | null;
  hint_level: number;
  status: SessionStatus;
  progress: Progress;
  concepts: PublicConcept[];
  revision: number;
}

export interface SessionResponse extends ProgressResponse {
  task: PublicTaskSpec;
  first_message: TutorMessage;
}

export interface SecuritySummary {
  redirected: boolean;
}

export interface MessageResponse extends ProgressResponse {
  message_id: string;
  reply: string;
  security: SecuritySummary;
}

export interface HistoryItem {
  message_id: string;
  role: 'student' | 'tutor';
  text: string;
  created_at: string;
}

export interface HistoryResponse {
  session_id: string;
  messages: HistoryItem[];
  next_cursor: string | null;
}

export interface ErrorDetail {
  code: string;
  message: string;
  current_revision?: number | null;
}

export interface ErrorResponse {
  error: ErrorDetail;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly currentRevision: number | null;
  public readonly refreshedSession?: { data: SessionResponse; etag: string | null };

  constructor(
    status: number,
    code: string,
    message: string,
    currentRevision: number | null = null,
    refreshedSession?: { data: SessionResponse; etag: string | null },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.currentRevision = currentRevision;
    this.refreshedSession = refreshedSession;
  }
}

export function generateClientMessageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function resolveEtag(res: Response, revision?: number): string | null {
  if (typeof revision === 'number') {
    return `"${revision}"`;
  }
  const headerEtag = res.headers.get('etag');
  if (headerEtag) {
    return headerEtag.replace(/^W\//i, '').trim();
  }
  return null;
}

export async function throwApiError(
  res: Response,
  refreshedSession?: { data: SessionResponse; etag: string | null },
): Promise<never> {
  let code = 'http_error';
  let message = `Ошибка запроса (${res.status})`;
  let currentRevision: number | null = null;

  try {
    const payload = (await res.json()) as Partial<ErrorResponse> & { detail?: unknown };
    if (payload && payload.error) {
      code = payload.error.code || code;
      message = payload.error.message || message;
      currentRevision =
        payload.error.current_revision !== undefined ? payload.error.current_revision : null;
    } else if (typeof payload?.detail === 'string') {
      message = payload.detail;
    }
  } catch {
    // Non-JSON error body
  }

  throw new ApiError(res.status, code, message, currentRevision, refreshedSession);
}

export async function createSession(
  seed?: number,
  topicId?: string,
): Promise<{ data: SessionResponse; etag: string | null }> {
  const bodyPayload = { seed, topic_id: topicId };
  const res = await fetch('/api/sessions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(bodyPayload),
  });

  if (!res.ok) {
    await throwApiError(res);
  }

  const data = (await res.json()) as SessionResponse;
  return {
    data,
    etag: resolveEtag(res, data.revision),
  };
}

export async function getSession(
  sessionId: string,
  signal?: AbortSignal,
): Promise<{ data: SessionResponse; etag: string | null }> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'GET',
    signal,
    headers: {
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    await throwApiError(res);
  }

  const data = (await res.json()) as SessionResponse;
  return {
    data,
    etag: resolveEtag(res, data.revision),
  };
}

export async function getMessages(
  sessionId: string,
  limit = 100,
): Promise<HistoryResponse> {
  const safeLimit = Math.max(1, Math.min(100, limit));
  const res = await fetch(
    `/api/sessions/${encodeURIComponent(sessionId)}/messages?limit=${safeLimit}`,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    },
  );

  if (!res.ok) {
    await throwApiError(res);
  }

  return (await res.json()) as HistoryResponse;
}

async function sendPostMessageOnce(
  sessionId: string,
  message: string,
  clientMessageId: string,
  etag?: string | null,
): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (etag) {
    headers['If-Match'] = etag;
  }

  return fetch(`/api/sessions/${encodeURIComponent(sessionId)}/messages`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      message,
      client_message_id: clientMessageId,
    }),
  });
}

export async function postMessage(
  sessionId: string,
  message: string,
  clientMessageId: string,
  etag?: string | null,
): Promise<{ data: MessageResponse; etag: string | null }> {
  const res = await sendPostMessageOnce(sessionId, message, clientMessageId, etag);

  if (res.ok) {
    const data = (await res.json()) as MessageResponse;
    return {
      data,
      etag: resolveEtag(res, data.revision),
    };
  }

  if (res.status === 412 || res.status === 409) {
    let parsedError: Partial<ErrorResponse> | null = null;
    try {
      parsedError = (await res.clone().json()) as Partial<ErrorResponse>;
    } catch {
      parsedError = null;
    }

    const errorCode = parsedError?.error?.code;
    if (res.status === 412 || errorCode === 'revision_conflict') {
      // Re-read canonical snapshot once on revision conflict so UI never hangs
      const refreshed = await getSession(sessionId);

      if (refreshed.data.status === 'active') {
        const retryRes = await sendPostMessageOnce(
          sessionId,
          message,
          clientMessageId,
          refreshed.etag,
        );
        if (retryRes.ok) {
          const retryData = (await retryRes.json()) as MessageResponse;
          return {
            data: retryData,
            etag: resolveEtag(retryRes, retryData.revision),
          };
        }
        return await throwApiError(retryRes, refreshed);
      }

      throw new ApiError(
        res.status,
        errorCode || 'revision_conflict',
        parsedError?.error?.message || 'Сессия была обновлена. Загружен актуальный снимок.',
        refreshed.data.revision,
        refreshed,
      );
    }
  }

  return await throwApiError(res);
}
