import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { getConfiguredGeminiApiKey } from './tutorEngine';
import {
  PROMO_PRESET_SCRIPTS,
  PromoAudience,
  PromoVideoScript,
} from './promoPresets';

export class PromoApiError extends Error {
  statusCode: number;
  constructor(message: string, statusCode: number = 502) {
    super(message);
    this.name = 'PromoApiError';
    this.statusCode = statusCode;
  }
}

function createV1BetaClient(): GoogleGenAI {
  const apiKey = getConfiguredGeminiApiKey();
  if (!apiKey) {
    throw new PromoApiError(
      'Sir Lax Voice Engine is not configured on this server.',
      503
    );
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function createStandardClient(): GoogleGenAI {
  const apiKey = getConfiguredGeminiApiKey();
  if (!apiKey) {
    throw new PromoApiError(
      'Sir Lax Script Engine is not configured on this server.',
      503
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

let cachedTtsClient: GoogleGenAI | null = null;
function getTtsClient(): GoogleGenAI {
  if (!cachedTtsClient) {
    cachedTtsClient = createV1BetaClient();
  }
  return cachedTtsClient;
}

function formatGeminiError(err: any): { message: string; statusCode: number } {
  if (err instanceof PromoApiError) {
    return { message: err.message, statusCode: err.statusCode };
  }
  const statusCode =
    typeof err?.status === 'number'
      ? err.status
      : typeof err?.statusCode === 'number'
      ? err.statusCode
      : 502;
  const raw = typeof err?.message === 'string' ? err.message : '';

  if (statusCode === 400 || statusCode === 403 || raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED')) {
    return {
      message: 'Sir Lax Voice server key is missing permissions. Please contact the administrator.',
      statusCode,
    };
  }
  if (statusCode === 429 || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      message: 'Sir Lax Voice engine is temporarily busy. Please wait a moment and try again.',
      statusCode: 429,
    };
  }
  return {
    message: raw || 'Unable to generate Sir Lax voice or script right now.',
    statusCode,
  };
}

async function synthesizeTtsClip(
  text: string,
  style: string,
  model: 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts' = 'gemini-3.8-flash-lite-tts',
  maxChars = 1500
): Promise<string> {
  const ttsAi = getTtsClient();
  const cleanText = text.replace(/\s+/g, ' ').trim().slice(0, maxChars);
  if (!cleanText) {
    throw new PromoApiError('Narration text is empty.', 400);
  }

  const response = await ttsAi.models.generateContent({
    model,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: cleanText,
            speechMetadata: {
              style,
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Charon' },
        },
      },
    },
  });

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  for (const part of parts) {
    if (part.inlineData?.data) {
      return part.inlineData.data;
    }
  }

  throw new PromoApiError('Sir Lax Voice engine did not return audio data.', 502);
}

const SIR_LAX_FOUNDER_VOICE_STYLE =
  'Authentic native Filipino male teacher born and raised in Mindanao, Philippines, speaking in a genuine Philippine Tagalog and Philippine-English accent—never American or British. Pronounce Tagalog naturally with pure vowels (a, e, i, o, u), soft tapped r, crisp unaspirated p/t/k, and native Tagalog "ng" (as in "lahat ng bagay ay may paraan at may dahilan"). Warm, humble, calm, conversational paternal voice talking gently beside a student, with natural human breaths, soft emotional warmth, and unhurried pauses—never stiff or announcer-like.';

function formatNaturalSpeechText(text: string, includeBreathTags: boolean): string {
  const base = text
    .replace(/[*#_~`]/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\n{2,}/g, includeBreathTags ? ' <breath> ' : ' ... ')
    .replace(/\n+/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!includeBreathTags) return base;

  // Insert subtle natural breath pauses between longer sentences for human delivery
  const sentences = base.split(/(?<=[.!?])\s+/);
  return sentences
    .map((s, idx) => (idx > 0 && idx % 2 === 0 ? `<breath> ${s}` : s))
    .join(' ');
}

export async function synthesizeSirLaxSpeech(text: string): Promise<{
  audioBase64: string;
  mimeType: string;
  modelUsed: string;
}> {
  const rawCheck = formatNaturalSpeechText(text, false);
  if (!rawCheck) {
    throw new PromoApiError('Speech text is empty.', 400);
  }

  // Flagship gemini-3.8-flash-tts supports Voice Design & <breath> for authentic non-robotic Filipino speech
  const models: Array<'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts'> = [
    'gemini-3.8-flash-tts',
    'gemini-3.8-flash-lite-tts',
  ];

  let lastError: any = null;
  for (const model of models) {
    try {
      const prepared = formatNaturalSpeechText(text, model === 'gemini-3.8-flash-tts');
      const audioBase64 = await synthesizeTtsClip(
        prepared,
        SIR_LAX_FOUNDER_VOICE_STYLE,
        model,
        1500
      );
      return {
        audioBase64,
        mimeType: 'audio/wav',
        modelUsed: model,
      };
    } catch (err: any) {
      lastError = err;
      const status = typeof err?.status === 'number' ? err.status : err?.statusCode;
      const msg = String(err?.message || '');
      if (status === 429 || status === 503 || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('UNAVAILABLE')) {
        continue;
      }
      break;
    }
  }

  const formatted = formatGeminiError(lastError);
  throw new PromoApiError(formatted.message, formatted.statusCode);
}

export async function generatePromoVoiceSegments(input: {
  introText: string;
  featuresText: string;
  outroText: string;
}): Promise<{
  fullAudioBase64: string;
  mimeType: string;
  modelUsed: string;
}> {
  const combinedParts = [input.introText, input.featuresText, input.outroText]
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const models: Array<'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts'> = [
    'gemini-3.8-flash-tts',
    'gemini-3.8-flash-lite-tts',
  ];

  let lastError: any = null;
  for (const model of models) {
    try {
      const scriptText = combinedParts.join(model === 'gemini-3.8-flash-tts' ? ' <breath> ' : ' ... ');
      const fullAudioBase64 = await synthesizeTtsClip(
        scriptText,
        SIR_LAX_FOUNDER_VOICE_STYLE,
        model,
        800
      );
      return {
        fullAudioBase64,
        mimeType: 'audio/wav',
        modelUsed: model,
      };
    } catch (err: any) {
      lastError = err;
      const status = typeof err?.status === 'number' ? err.status : err?.statusCode;
      const msg = String(err?.message || '');
      if (status === 429 || status === 503 || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('UNAVAILABLE')) {
        continue;
      }
      break;
    }
  }

  const formatted = formatGeminiError(lastError);
  throw new PromoApiError(formatted.message, formatted.statusCode);
}

export async function generateCustomVisionScript(input: {
  audience?: PromoAudience;
  placeName?: string;
  language?: 'english' | 'taglish';
}): Promise<PromoVideoScript> {
  const audience: PromoAudience =
    input.audience === 'barangay' || input.audience === 'ofw' ? input.audience : 'principal';
  const placeName = (input.placeName || 'Kabacan, North Cotabato').trim().slice(0, 60) || 'Kabacan, North Cotabato';
  const languageNote =
    input.language === 'taglish'
      ? 'Use warm, natural Taglish (blend of Filipino and simple English) suitable for a Philippine school and barangay.'
      : 'Use warm, simple, heartfelt English with Filipino warmth ("Mabuhay") easy for everyone to understand.';

  const audienceGoal =
    audience === 'principal'
      ? 'Presenting Monday morning to a school principal and teachers so they see how Chat Sir Lax helps struggling students academically and alerts leaders about hungry or at-risk learners.'
      : audience === 'barangay'
      ? 'Introducing Chat Sir Lax to barangay captains, parents, and neighbors so families download it and support local feeding outreach.'
      : 'Inspiring OFWs and community sponsors to download, share, and help turn app views and micro-support into meals for students.';

  try {
    const ai = createStandardClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Create a tight, deeply inspiring 20-second video script for "Chat Sir Lax" in ${placeName}.
Audience goal: ${audienceGoal}
${languageNote}

Exact 20-second pacing rules (STRICT word limits so it fits 20 seconds cleanly):
- introSpeech (0s-3s): MAX 13 words. Sir Lax introduces himself and the app warmly for ${placeName}.
- slides: EXACTLY 4 slides covering 3s-17s (3.5s per slide):
  1) Free 24/7 AI Tutor (Grades 1 to College, Simple English/Tagalog)
  2) Offline Study Packs & Zero-Cost DIY Projects (works even without load)
  3) Ads & Community Support Turn Into Hot Student Meals (arroz caldo & feeding drives)
  4) Urgent Hunger/Danger Distress Alerts (helps school/founder care for students in need)
  Each slide: headline (max 5 words), subtitle (max 10 words), spokenLine (max 11 words).
- outroSpeech (17s-20s): MAX 13 words. Sir Lax invites everyone to download Chat Sir Lax and help the community ("small walks go far").`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            introHeadline: { type: Type.STRING },
            introSubtitle: { type: Type.STRING },
            introSpeech: { type: Type.STRING },
            slides: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  badge: { type: Type.STRING },
                  headline: { type: Type.STRING },
                  subtitle: { type: Type.STRING },
                  spokenLine: { type: Type.STRING },
                },
                required: ['badge', 'headline', 'subtitle', 'spokenLine'],
              },
            },
            outroHeadline: { type: Type.STRING },
            outroSubtitle: { type: Type.STRING },
            outroSpeech: { type: Type.STRING },
          },
          required: [
            'introHeadline',
            'introSubtitle',
            'introSpeech',
            'slides',
            'outroHeadline',
            'outroSubtitle',
            'outroSpeech',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim());
    const fallback = PROMO_PRESET_SCRIPTS[audience];
    const photoKeys: Array<'elementary' | 'highschool' | 'feeding' | 'college'> = [
      'elementary',
      'highschool',
      'feeding',
      'college',
    ];

    const normalizedSlides = Array.from({ length: 4 }, (_, idx) => {
      const candidate = Array.isArray(parsed.slides) ? parsed.slides[idx] : null;
      const base = fallback.slides[idx];
      return {
        id: base.id,
        badge: String(candidate?.badge || base.badge).slice(0, 20),
        headline: String(candidate?.headline || base.headline).slice(0, 48),
        subtitle: String(candidate?.subtitle || base.subtitle).slice(0, 80),
        spokenLine: String(candidate?.spokenLine || base.spokenLine).slice(0, 120),
        photoKey: photoKeys[idx],
      };
    });

    return {
      audience,
      placeName,
      introHeadline: String(parsed.introHeadline || fallback.introHeadline).slice(0, 48),
      introSubtitle: String(parsed.introSubtitle || fallback.introSubtitle).slice(0, 72),
      introSpeech: String(parsed.introSpeech || fallback.introSpeech).slice(0, 140),
      slides: normalizedSlides,
      outroHeadline: String(parsed.outroHeadline || fallback.outroHeadline).slice(0, 48),
      outroSubtitle: String(parsed.outroSubtitle || fallback.outroSubtitle).slice(0, 72),
      outroSpeech: String(parsed.outroSpeech || fallback.outroSpeech).slice(0, 140),
    };
  } catch (err: any) {
    const formatted = formatGeminiError(err);
    throw new PromoApiError(formatted.message, formatted.statusCode);
  }
}
