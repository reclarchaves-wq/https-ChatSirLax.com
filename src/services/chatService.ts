import { ChatMessage, EducationCourseTrack, GradeLevel, LanguageMode, ModeType, StudentProfile } from '../types';
import { detectDistressSignal, DistressSignalResult } from '../../lib/distressDetector';

const CLOUD_RUN_API_URL = 'https://ais-pre-zny3pqynnj3ze7qcc35dln-843808826475.asia-east1.run.app';

function normalizeApiBaseUrl(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim().replace(/\/+$/, '').replace(/\/api(?:\/chat)?$/i, '');
  // Ignore Vercel dashboard URLs accidentally pasted as VITE_API_BASE_URL
  if (trimmed.includes('vercel.com/')) return '';
  if (!/^https?:\/\//i.test(trimmed)) return '';
  return trimmed;
}

export function getApiBaseUrl(): string {
  const configured = normalizeApiBaseUrl(import.meta.env.VITE_API_BASE_URL);
  if (configured) return configured;

  if (typeof window !== 'undefined') {
    const isCapacitor =
      window.location.protocol === 'capacitor:' ||
      !!(window as any).Capacitor?.isNativePlatform?.();
    if (isCapacitor) {
      return CLOUD_RUN_API_URL;
    }
  }
  return '';
}

export interface ServerHealthStatus {
  online: boolean;
  geminiConfigured: boolean;
  geminiAwake: boolean;
  openaiConfigured: boolean;
  checkedAt: string;
}

export async function checkServerHealth(
  timeoutMs: number = 10000,
  warm: boolean = false
): Promise<ServerHealthStatus> {
  const effectiveTimeout = warm ? Math.max(timeoutMs, 10000) : timeoutMs;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), effectiveTimeout) : null;

  try {
    const query = warm ? '?warm=1' : '';
    const res = await fetch(`${getApiBaseUrl()}/api/health${query}`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller?.signal,
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return {
        online: false,
        geminiConfigured: false,
        geminiAwake: false,
        openaiConfigured: false,
        checkedAt: new Date().toISOString(),
      };
    }
    const data = await res.json().catch(() => ({}));
    return {
      online: true,
      geminiConfigured: Boolean(data?.geminiConfigured),
      geminiAwake: Boolean(data?.geminiAwake),
      openaiConfigured: Boolean(data?.openaiConfigured),
      checkedAt: new Date().toISOString(),
    };
  } catch {
    return {
      online: false,
      geminiConfigured: false,
      geminiAwake: false,
      openaiConfigured: false,
      checkedAt: new Date().toISOString(),
    };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export async function checkServerOnline(timeoutMs: number = 4000): Promise<boolean> {
  const health = await checkServerHealth(timeoutMs, false);
  return health.online;
}

async function postChatOnce(
  endpoint: string,
  payloadBody: string,
  timeoutMs: number = 45000
): Promise<{ ok: boolean; status: number; data: any }> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller?.signal,
      body: payloadBody,
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export async function sendChatMessage(
  message: string,
  mode: ModeType,
  gradeLevel: GradeLevel,
  language: LanguageMode,
  history: ChatMessage[],
  courseTrack: EducationCourseTrack = 'all-subjects',
  studentProfile?: Partial<StudentProfile> | null
): Promise<{ text: string; source: 'ai' | 'chatgpt'; distressSignal: DistressSignalResult }> {
  const primaryBase = getApiBaseUrl();
  const endpoints = [`${primaryBase}/api/chat`];

  if (primaryBase !== '' && typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    endpoints.push('/api/chat');
  } else if (
    primaryBase === '' &&
    typeof window !== 'undefined' &&
    window.location.origin !== CLOUD_RUN_API_URL &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    endpoints.push(`${CLOUD_RUN_API_URL}/api/chat`);
  }

  const cleanStudentProfile = studentProfile
    ? {
        displayName: studentProfile.displayName,
        gradeLevel: studentProfile.gradeLevel,
        courseTrack: studentProfile.courseTrack,
        preferredLanguage: studentProfile.preferredLanguage,
        schoolName: studentProfile.schoolName,
        learningGoal: studentProfile.learningGoal,
      }
    : undefined;

  const payloadBody = JSON.stringify({
    message,
    mode,
    gradeLevel,
    courseTrack,
    language,
    studentProfile: cleanStudentProfile,
    history: history
      .filter((m) => !m.isError)
      .slice(-6)
      .map((m) => ({ sender: m.sender, text: m.text })),
  });

  let lastError: Error | null = null;

  for (let i = 0; i < endpoints.length; i++) {
    const endpoint = endpoints[i];

    try {
      let attempt = await postChatOnce(endpoint, payloadBody, 55000);

      // If server returned a transient cold-start/busy 502/503/504 without missing-key error,
      // wake /api/health and automatically retry once before surfacing an error.
      const errText = String(attempt.data?.error || '');
      const isMissingKey = errText.includes('not configured') || errText.includes('missing GEMINI_API_KEY');
      if (
        !attempt.ok &&
        !isMissingKey &&
        (attempt.status === 502 || attempt.status === 503 || attempt.status === 504)
      ) {
        await checkServerHealth(4000).catch(() => null);
        await new Promise((r) => setTimeout(r, 400));
        attempt = await postChatOnce(endpoint, payloadBody, 55000);
      }

      if (!attempt.ok) {
        if (attempt.status === 404 && !attempt.data?.error && i < endpoints.length - 1) {
          lastError = new Error(`Chat API route not found at ${endpoint} (404).`);
          continue;
        }
        throw new Error(
          attempt.data?.error ||
            `Sir Lax Tutor server returned status ${attempt.status}. Please try again.`
        );
      }

      if (!attempt.data?.reply) {
        throw new Error('Sir Lax Tutor did not return an answer. Please try again.');
      }

      return {
        text: attempt.data.reply,
        source: attempt.data.source === 'chatgpt' ? 'chatgpt' : 'ai',
        distressSignal: attempt.data.distressSignal || detectDistressSignal(message),
      };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        lastError = new Error('Request timed out waiting for Sir Lax Tutor. Please tap Retry.');
      } else {
        lastError = new Error(
          err?.message ||
            'Unable to connect to Sir Lax Tutor right now. Please check your internet connection and tap Retry.'
        );
      }
      if (i < endpoints.length - 1 && !err?.message?.includes('not configured')) {
        continue;
      }
      throw lastError;
    }
  }

  throw lastError || new Error('Unable to reach Sir Lax Tutor right now. Please tap Retry.');
}
