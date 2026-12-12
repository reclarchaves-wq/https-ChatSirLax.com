import { PromoAudience, PromoVideoScript } from '../../lib/promoPresets';
import { getApiBaseUrl } from './chatService';

const CLOUD_RUN_API_URL = 'https://ais-pre-zny3pqynnj3ze7qcc35dln-843808826475.asia-east1.run.app';

function getCandidateEndpoints(routePath: string): string[] {
  const primaryBase = getApiBaseUrl();
  const endpoints = [`${primaryBase}${routePath}`];
  if (primaryBase !== '' && typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    endpoints.push(routePath);
  } else if (
    primaryBase === '' &&
    typeof window !== 'undefined' &&
    window.location.origin !== CLOUD_RUN_API_URL &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    endpoints.push(`${CLOUD_RUN_API_URL}${routePath}`);
  }
  return endpoints;
}

export interface PromoVoiceClips {
  fullAudioBase64?: string;
  introAudioBase64?: string;
  featuresAudioBase64?: string;
  outroAudioBase64?: string;
  mimeType: string;
  modelUsed?: string;
}

async function postJsonWithFallback<T>(routePath: string, body: unknown, timeoutMs = 45000): Promise<T> {
  const endpoints = getCandidateEndpoints(routePath);
  const payload = JSON.stringify(body);
  let lastError: Error | null = null;

  for (let i = 0; i < endpoints.length; i++) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetch(endpoints[i], {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller?.signal,
        body: payload,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 404 && !data?.error && i < endpoints.length - 1) {
          lastError = new Error(`Endpoint ${endpoints[i]} returned 404`);
          continue;
        }
        throw new Error(data?.error || `Server returned status ${res.status}`);
      }
      return data as T;
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        lastError = new Error('AI request timed out. Please try again.');
      } else {
        lastError = new Error(err?.message || 'Unable to connect to AI server.');
      }
      if (i < endpoints.length - 1 && !err?.message?.includes('not configured')) {
        continue;
      }
      throw lastError;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  throw lastError || new Error('Unable to reach AI server.');
}

export async function fetchPromoVoiceClips(script: PromoVideoScript): Promise<PromoVoiceClips> {
  const featuresText = script.slides.map((s) => s.spokenLine).join(' ');
  return postJsonWithFallback<PromoVoiceClips>(
    '/api/promo-voice',
    {
      introText: script.introSpeech,
      featuresText,
      outroText: script.outroSpeech,
    },
    60000
  );
}

export async function fetchCustomVisionScript(params: {
  audience: PromoAudience;
  placeName: string;
  language: 'english' | 'taglish';
}): Promise<PromoVideoScript> {
  const data = await postJsonWithFallback<{ script: PromoVideoScript }>(
    '/api/promo-script',
    params,
    30000
  );
  return data.script;
}
