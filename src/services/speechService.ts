// Natural Human Voice & Speech Recognition Service for Chat Sir Lax
import { getApiBaseUrl } from './chatService';

const CLOUD_RUN_API_URL = 'https://ais-pre-zny3pqynnj3ze7qcc35dln-843808826475.asia-east1.run.app';

export class SpeechService {
  private static synth: SpeechSynthesis | null =
    typeof window !== 'undefined' ? window.speechSynthesis : null;
  private static currentUtterance: SpeechSynthesisUtterance | null = null;
  private static currentAudio: HTMLAudioElement | null = null;
  private static activeFetchController: AbortController | null = null;
  private static wavCache = new Map<string, string>();
  private static speakToken = 0;

  private static readonly FEMALE_VOICE_PATTERNS = [
    /\bfemale\b/i,
    /\bwoman\b/i,
    /\bgirl\b/i,
    /\bzira\b/i,
    /\bsamantha\b/i,
    /\bvictoria\b/i,
    /\bkaren\b/i,
    /\bmoira\b/i,
    /\btessa\b/i,
    /\bfiona\b/i,
    /\bserena\b/i,
    /\bkate\b/i,
    /\bjenny\b/i,
    /\baria\b/i,
    /\bsara\b/i,
    /\bmichelle\b/i,
    /\bmonica\b/i,
    /\bana\b/i,
    /\bemma\b/i,
    /\blibby\b/i,
    /\bsonia\b/i,
    /\bnatasha\b/i,
    /\bclara\b/i,
    /\bneerja\b/i,
    /\bblessica\b/i,
    /\brosa\b/i,
    /\bava\b/i,
    /\ballison\b/i,
    /\bsusan\b/i,
    /\bhazel\b/i,
    /\bheera\b/i,
    /\bveena\b/i,
    /\bgoogle us english\b/i,
    /\bgoogle uk english female\b/i,
    /\ben-us-x-sfg\b/i,
    /\ben-gb-x-gba\b/i,
  ];

  private static readonly MALE_VOICE_PATTERNS = [
    /\bmale\b/i,
    /\bman\b/i,
    /\bangelo\b/i,
    /\bjames\b/i,
    /\bdavid\b/i,
    /\bmark\b/i,
    /\bguy\b/i,
    /\bdaniel\b/i,
    /\balex\b/i,
    /\bryan\b/i,
    /\bchristopher\b/i,
    /\beric\b/i,
    /\broger\b/i,
    /\bsteffan\b/i,
    /\btony\b/i,
    /\bdavis\b/i,
    /\bjason\b/i,
    /\bbrandon\b/i,
    /\bandrew\b/i,
    /\bbrian\b/i,
    /\bmatthew\b/i,
    /\bbenjamin\b/i,
    /\bgeorge\b/i,
    /\barthur\b/i,
    /\boliver\b/i,
    /\baaron\b/i,
    /\bfred\b/i,
    /\brishi\b/i,
    /\bprabhat\b/i,
    /\bwilliam\b/i,
    /\bcarlos\b/i,
    /\bmiguel\b/i,
    /\bgoogle uk english male\b/i,
    /\ben-us-x-iom\b/i,
    /\ben-us-x-tpd\b/i,
    /\ben-gb-x-gbd\b/i,
    /\ben-gb-x-rjs\b/i,
  ];

  public static isSpeechSynthesisSupported(): boolean {
    return typeof window !== 'undefined' && ('Audio' in window || 'speechSynthesis' in window);
  }

  public static isSpeechRecognitionSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
    );
  }

  private static cleanForSpeech(text: string): string {
    return text
      .replace(/[*#_~`]/g, '')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
      .replace(/\n+/g, ' ... ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private static base64ToBlobUrl(base64: string, mimeType = 'audio/wav'): string {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mimeType });
    return URL.createObjectURL(blob);
  }

  private static async fetchFounderVoiceUrl(cleanText: string, signal: AbortSignal): Promise<string | null> {
    const cacheKey = cleanText.slice(0, 1500);
    const cached = this.wavCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const primaryBase = getApiBaseUrl();
    const endpoints = [`${primaryBase}/api/speak`];
    if (primaryBase !== '' && typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
      endpoints.push('/api/speak');
    } else if (
      primaryBase === '' &&
      typeof window !== 'undefined' &&
      window.location.origin !== CLOUD_RUN_API_URL &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
    ) {
      endpoints.push(`${CLOUD_RUN_API_URL}/api/speak`);
    }

    for (const endpoint of endpoints) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({ text: cacheKey }),
        });
        if (!res.ok) continue;
        const data = await res.json().catch(() => null);
        if (data?.audioBase64) {
          const url = this.base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
          this.wavCache.set(cacheKey, url);
          return url;
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') throw err;
      }
    }
    return null;
  }

  private static selectMaleVoice(voices: SpeechSynthesisVoice[]): {
    voice: SpeechSynthesisVoice | null;
    isConfirmedMale: boolean;
  } {
    if (!voices || voices.length === 0) {
      return { voice: null, isConfirmedMale: false };
    }

    let bestVoice: SpeechSynthesisVoice | null = null;
    let bestScore = -Infinity;
    let bestIsConfirmedMale = false;

    for (const v of voices) {
      const name = v.name || '';
      const lang = (v.lang || '').toLowerCase();

      const isEnglishOrFilipino =
        lang.startsWith('en') || lang.startsWith('fil') || lang.startsWith('tl');
      if (!isEnglishOrFilipino) continue;

      const isExplicitFemale = this.FEMALE_VOICE_PATTERNS.some((rx) => rx.test(name));
      const isExplicitMale =
        !isExplicitFemale && this.MALE_VOICE_PATTERNS.some((rx) => rx.test(name));

      let score = 0;
      if (isExplicitMale) score += 200;
      if (isExplicitFemale) score -= 200;

      if (lang.includes('en-ph') || lang.startsWith('fil') || lang.startsWith('tl')) {
        score += 320;
      } else if (lang.includes('en-us')) {
        score += 25;
      } else if (lang.includes('en-gb')) {
        score += 20;
      } else {
        score += 10;
      }

      if (/natural|neural|online|enhanced/i.test(name)) {
        score += 15;
      }

      if (score > bestScore) {
        bestScore = score;
        bestVoice = v;
        bestIsConfirmedMale = isExplicitMale;
      }
    }

    return { voice: bestVoice, isConfirmedMale: bestIsConfirmedMale };
  }

  private static getVoicesAsync(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
    const existing = synth.getVoices();
    if (existing.length > 0) {
      return Promise.resolve(existing);
    }

    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        synth.removeEventListener?.('voiceschanged', finish);
        resolve(synth.getVoices());
      };
      synth.addEventListener?.('voiceschanged', finish);
      setTimeout(finish, 180);
    });
  }

  private static speakBrowserFallback(
    cleanText: string,
    token: number,
    onStart?: () => void,
    onEnd?: () => void,
    onError?: () => void
  ) {
    if (!this.synth) {
      if (onError) onError();
      return;
    }
    const synth = this.synth;
    this.getVoicesAsync(synth).then((voices) => {
      if (!this.synth || token !== this.speakToken) return;

      const utterance = new SpeechSynthesisUtterance(cleanText);
      const { voice, isConfirmedMale } = this.selectMaleVoice(voices);

      if (voice) {
        utterance.voice = voice;
      }

      // Calm, deep, unhurried male mentor cadence
      utterance.rate = 0.86;
      utterance.pitch = isConfirmedMale ? 0.84 : 0.72;

      utterance.onstart = () => {
        if (onStart) onStart();
      };

      utterance.onend = () => {
        this.currentUtterance = null;
        if (onEnd) onEnd();
      };

      utterance.onerror = () => {
        this.currentUtterance = null;
        if (onError) onError();
      };

      this.currentUtterance = utterance;
      synth.speak(utterance);
    });
  }

  public static speak(
    text: string,
    onStart?: () => void,
    onEnd?: () => void,
    onError?: () => void
  ): void {
    this.stopSpeaking();
    const token = ++this.speakToken;

    const cleanText = this.cleanForSpeech(text);
    if (!cleanText) {
      if (onEnd) onEnd();
      return;
    }

    const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
    if (!isOnline || typeof Audio === 'undefined') {
      this.speakBrowserFallback(cleanText, token, onStart, onEnd, onError);
      return;
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    this.activeFetchController = controller;
    if (onStart) onStart();

    (async () => {
      try {
        const timeoutId = controller ? window.setTimeout(() => controller.abort(), 24000) : null;
        const audioUrl = await this.fetchFounderVoiceUrl(
          cleanText,
          controller ? controller.signal : (undefined as any)
        ).finally(() => {
          if (timeoutId) window.clearTimeout(timeoutId);
        });

        if (token !== this.speakToken) return;

        if (audioUrl) {
          const audio = new Audio(audioUrl);
          this.currentAudio = audio;
          audio.onended = () => {
            if (this.currentAudio === audio) this.currentAudio = null;
            if (token === this.speakToken && onEnd) onEnd();
          };
          audio.onerror = () => {
            if (this.currentAudio === audio) this.currentAudio = null;
            if (token === this.speakToken) {
              this.speakBrowserFallback(cleanText, token, onStart, onEnd, onError);
            }
          };
          await audio.play();
          return;
        }
      } catch (err: any) {
        if (err?.name === 'AbortError' && token !== this.speakToken) {
          return;
        }
      }

      if (token === this.speakToken) {
        this.speakBrowserFallback(cleanText, token, onStart, onEnd, onError);
      }
    })();
  }

  public static stopSpeaking(): void {
    this.speakToken += 1;
    if (this.activeFetchController) {
      try {
        this.activeFetchController.abort();
      } catch {
        // ignore
      }
      this.activeFetchController = null;
    }
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.currentAudio = null;
    }
    if (this.synth) {
      this.synth.cancel();
      this.currentUtterance = null;
    }
  }

  public static createSpeechRecognition(
    onResult: (transcript: string) => void,
    onEnd?: () => void,
    onError?: (err: any) => void
  ): any {
    if (!this.isSpeechRecognitionSupported()) return null;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      onResult(transcript);
    };

    recognition.onend = () => {
      if (onEnd) onEnd();
    };

    recognition.onerror = (event: any) => {
      if (onError) onError(event);
    };

    return recognition;
  }
}
