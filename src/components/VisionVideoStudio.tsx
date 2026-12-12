import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Wand2,
  Edit3,
  CheckCircle2,
  AlertCircle,
  Monitor,
  Smartphone,
  HardDrive,
  ExternalLink,
  Film,
} from 'lucide-react';
import {
  connectGoogleDrive,
  getAccessToken,
  saveVisionVideoToDrive,
} from '../services/driveService';
import {
  PROMO_AUDIENCE_LABELS,
  PROMO_PRESET_SCRIPTS,
  PromoAudience,
  PromoVideoScript,
} from '../../lib/promoPresets';
import { SIR_LAX_AVATAR } from '../data/mockData';
import phElementaryChildrenImg from '../assets/images/ph_elementary_children_1795703285063.jpg';
import phHighschoolStudentsImg from '../assets/images/ph_highschool_students_1795703287012.jpg';
import phCollegeScholarsImg from '../assets/images/ph_college_scholars_1795703286889.jpg';
import phBarangayFeedingImg from '../assets/images/ph_barangay_feeding_1795703286990.jpg';
import {
  fetchCustomVisionScript,
  fetchPromoVoiceClips,
  PromoVoiceClips,
} from '../services/promoService';
import {
  DecodedPromoVoice,
  decodePromoVoiceClips,
  scheduleTwentySecondAudio,
  ScheduledSoundtrackHandle,
} from '../services/promoAudioEngine';

const TOTAL_DURATION_SEC = 20.0;
const INTRO_END_SEC = 3.0;
const OUTRO_START_SEC = 17.0;

type AspectMode = '16:9' | '9:16';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  zoom = 1.0
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / Math.max(1, h);
  let drawW = w * zoom;
  let drawH = h * zoom;
  if (imgRatio > boxRatio) {
    drawH = h * zoom;
    drawW = drawH * imgRatio;
  } else {
    drawW = w * zoom;
    drawH = drawW / Math.max(0.01, imgRatio);
  }
  const dx = x + (w - drawW) / 2;
  const dy = y + (h - drawH) / 2;
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

export const VisionVideoStudio: React.FC = () => {
  const [audience, setAudience] = useState<PromoAudience>('principal');
  const [placeName, setPlaceName] = useState<string>('Kabacan, North Cotabato');
  const [scriptLang, setScriptLang] = useState<'english' | 'taglish'>('english');
  const [script, setScript] = useState<PromoVideoScript>(() => PROMO_PRESET_SCRIPTS.principal);
  const [aspectMode, setAspectMode] = useState<AspectMode>('16:9');
  const [musicEnabled, setMusicEnabled] = useState<boolean>(true);
  const [showEditor, setShowEditor] = useState<boolean>(false);

  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);

  const [isGeneratingVoice, setIsGeneratingVoice] = useState<boolean>(false);
  const [isGeneratingScript, setIsGeneratingScript] = useState<boolean>(false);
  const [voiceClips, setVoiceClips] = useState<PromoVoiceClips | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSavingToDrive, setIsSavingToDrive] = useState<boolean>(false);
  const [driveSavedLink, setDriveSavedLink] = useState<string | null>(null);
  const [showMp4Preview, setShowMp4Preview] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imagesRef = useRef<Record<string, HTMLImageElement>>({});
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioHandleRef = useRef<ScheduledSoundtrackHandle | null>(null);
  const rafRef = useRef<number | null>(null);
  const playbackStartMsRef = useRef<number>(0);
  const playbackOffsetRef = useRef<number>(0);
  const spokenCueRef = useRef<Set<string>>(new Set());
  const voiceCacheRef = useRef<Record<string, PromoVoiceClips>>({});
  const didAutoGenerateRef = useRef<boolean>(false);

  const getScriptVoiceKey = useCallback((s: PromoVideoScript) => {
    return `${s.introSpeech}::${s.slides.map((x) => x.spokenLine).join('|')}::${s.outroSpeech}`;
  }, []);

  // Preload bundled community images and Sir Lax portrait
  useEffect(() => {
    const entries: Array<[string, string]> = [
      ['sirlax', SIR_LAX_AVATAR],
      ['elementary', phElementaryChildrenImg],
      ['highschool', phHighschoolStudentsImg],
      ['feeding', phBarangayFeedingImg],
      ['college', phCollegeScholarsImg],
    ];
    entries.forEach(([key, src]) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        imagesRef.current[key] = img;
      };
      img.src = src;
    });
  }, []);

  const stopAudioAndSpeech = useCallback(() => {
    if (audioHandleRef.current) {
      audioHandleRef.current.stop();
      audioHandleRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    spokenCueRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      stopAudioAndSpeech();
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [stopAudioAndSpeech]);

  const drawFrame = useCallback(
    (tSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = canvas.width;
      const H = canvas.height;
      const isPortrait = H > W;
      const clampedT = Math.max(0, Math.min(TOTAL_DURATION_SEC, tSec));

      ctx.clearRect(0, 0, W, H);

      const sirLaxImg = imagesRef.current['sirlax'];

      if (clampedT < INTRO_END_SEC) {
        // ============================================================
        // 0.0s - 3.0s: INTRO — Sir Lax introduces the app
        // ============================================================
        const p = clampedT / INTRO_END_SEC;
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, '#451a03');
        grad.addColorStop(0.5, '#78350f');
        grad.addColorStop(1, '#1c1917');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Warm sunrise glow behind Sir Lax
        const glowX = W / 2;
        const glowY = isPortrait ? H * 0.34 : H * 0.38;
        const radial = ctx.createRadialGradient(glowX, glowY, 20, glowX, glowY, W * 0.45);
        radial.addColorStop(0, 'rgba(251, 191, 36, 0.35)');
        radial.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = radial;
        ctx.fillRect(0, 0, W, H);

        // Animated voice pulse ring + Sir Lax portrait
        const avatarRadius = isPortrait ? 132 : 112;
        const avatarY = isPortrait ? H * 0.32 : H * 0.34;
        const pulse = 1 + 0.05 * Math.sin(clampedT * 12);

        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(W / 2, avatarY, avatarRadius * pulse + 14, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(W / 2, avatarY, avatarRadius, 0, Math.PI * 2);
        ctx.clip();
        if (sirLaxImg) {
          drawCoverImage(
            ctx,
            sirLaxImg,
            W / 2 - avatarRadius,
            avatarY - avatarRadius,
            avatarRadius * 2,
            avatarRadius * 2,
            1.02 + p * 0.06
          );
        } else {
          ctx.fillStyle = '#d97706';
          ctx.fillRect(W / 2 - avatarRadius, avatarY - avatarRadius, avatarRadius * 2, avatarRadius * 2);
        }
        ctx.restore();

        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(W / 2, avatarY, avatarRadius, 0, Math.PI * 2);
        ctx.stroke();

        // Kicker & Main Intro Copy
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde68a';
        ctx.font = `700 ${isPortrait ? 24 : 20}px system-ui, sans-serif`;
        ctx.fillText(
          `${script.placeName.toUpperCase()}  •  CHAT SIR LAX`,
          W / 2,
          avatarY + avatarRadius + (isPortrait ? 64 : 48)
        );

        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${isPortrait ? 58 : 54}px "Fredoka", system-ui, sans-serif`;
        ctx.fillText(script.introHeadline, W / 2, avatarY + avatarRadius + (isPortrait ? 132 : 108));

        ctx.fillStyle = '#fed7aa';
        ctx.font = `600 ${isPortrait ? 30 : 26}px system-ui, sans-serif`;
        ctx.fillText(script.introSubtitle, W / 2, avatarY + avatarRadius + (isPortrait ? 180 : 150));

        // Lower-third spoken caption bar
        const capW = W * 0.86;
        const capX = (W - capW) / 2;
        const capY = H - (isPortrait ? 220 : 128);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
        drawRoundedRect(ctx, capX, capY, capW, isPortrait ? 120 : 76, 18);
        ctx.fill();

        ctx.fillStyle = '#fef3c7';
        ctx.font = `600 ${isPortrait ? 26 : 22}px system-ui, sans-serif`;
        const lines = wrapCanvasText(ctx, `“${script.introSpeech}”`, capW - 48);
        lines.slice(0, 2).forEach((line, idx) => {
          ctx.fillText(line, W / 2, capY + (lines.length === 1 ? (isPortrait ? 68 : 46) : (isPortrait ? 48 : 32) + idx * (isPortrait ? 34 : 28)));
        });
      } else if (clampedT < OUTRO_START_SEC) {
        // ============================================================
        // 3.0s - 17.0s: 4 FEATURE SCENES (3.5s each) WITH WORDS + PHOTOS
        // ============================================================
        const bodyElapsed = clampedT - INTRO_END_SEC;
        const bodyDuration = OUTRO_START_SEC - INTRO_END_SEC; // 14s
        const slideCount = Math.max(1, script.slides.length);
        const slideDur = bodyDuration / slideCount;
        const slideIdx = Math.min(slideCount - 1, Math.floor(bodyElapsed / slideDur));
        const slideProgress = (bodyElapsed - slideIdx * slideDur) / slideDur;
        const slide = script.slides[slideIdx];

        const photo = imagesRef.current[slide.photoKey];
        if (photo) {
          drawCoverImage(ctx, photo, 0, 0, W, H, 1.04 + slideProgress * 0.08);
        } else {
          ctx.fillStyle = '#292524';
          ctx.fillRect(0, 0, W, H);
        }

        // High-contrast warm dark scrim for easy reading
        const scrim = ctx.createLinearGradient(0, 0, 0, H);
        scrim.addColorStop(0, 'rgba(12, 10, 9, 0.55)');
        scrim.addColorStop(0.45, 'rgba(12, 10, 9, 0.32)');
        scrim.addColorStop(1, 'rgba(12, 10, 9, 0.90)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, W, H);

        // Top Header + Small Sir Lax Narrator Corner Avatar
        const pad = isPortrait ? 44 : 56;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#fbbf24';
        ctx.font = `800 ${isPortrait ? 24 : 20}px system-ui, sans-serif`;
        ctx.fillText(
          `${slide.badge.toUpperCase()}  •  ${script.placeName.toUpperCase()}`,
          pad,
          pad + 20
        );

        // Sir Lax corner narrator badge
        const miniR = isPortrait ? 48 : 42;
        const miniX = W - pad - miniR;
        const miniY = pad + miniR - 4;
        ctx.save();
        ctx.beginPath();
        ctx.arc(miniX, miniY, miniR, 0, Math.PI * 2);
        ctx.clip();
        if (sirLaxImg) {
          drawCoverImage(ctx, sirLaxImg, miniX - miniR, miniY - miniR, miniR * 2, miniR * 2, 1.04);
        }
        ctx.restore();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(miniX, miniY, miniR, 0, Math.PI * 2);
        ctx.stroke();

        // Main Kinetic Feature Text Block
        const contentTop = isPortrait ? H * 0.54 : H * 0.48;
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${isPortrait ? 58 : 56}px "Fredoka", system-ui, sans-serif`;
        const headlineLines = wrapCanvasText(ctx, slide.headline, W - pad * 2);
        headlineLines.slice(0, 2).forEach((line, idx) => {
          ctx.fillText(line, pad, contentTop + idx * (isPortrait ? 66 : 62));
        });

        const subTop = contentTop + headlineLines.slice(0, 2).length * (isPortrait ? 66 : 62) + 12;
        ctx.fillStyle = '#fde68a';
        ctx.font = `600 ${isPortrait ? 31 : 28}px system-ui, sans-serif`;
        const subLines = wrapCanvasText(ctx, slide.subtitle, W - pad * 2);
        subLines.slice(0, 2).forEach((line, idx) => {
          ctx.fillText(line, pad, subTop + idx * (isPortrait ? 40 : 36));
        });

        // Spoken Caption Card
        const capY = H - (isPortrait ? 190 : 120);
        ctx.fillStyle = 'rgba(28, 25, 23, 0.84)';
        drawRoundedRect(ctx, pad, capY, W - pad * 2, isPortrait ? 112 : 68, 16);
        ctx.fill();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#fafaf9';
        ctx.font = `600 ${isPortrait ? 25 : 21}px system-ui, sans-serif`;
        const spokenLines = wrapCanvasText(ctx, `Sir Lax: “${slide.spokenLine}”`, W - pad * 2 - 36);
        spokenLines.slice(0, 2).forEach((line, idx) => {
          ctx.fillText(line, pad + 20, capY + (spokenLines.length === 1 ? (isPortrait ? 64 : 42) : (isPortrait ? 46 : 29) + idx * (isPortrait ? 32 : 26)));
        });
      } else {
        // ============================================================
        // 17.0s - 20.0s: OUTRO — Sir Lax invites community to download & help
        // ============================================================
        const p = (clampedT - OUTRO_START_SEC) / (TOTAL_DURATION_SEC - OUTRO_START_SEC);
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, '#064e3b');
        grad.addColorStop(0.5, '#065f46');
        grad.addColorStop(1, '#451a03');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        const avatarR = isPortrait ? 124 : 104;
        const avatarY = isPortrait ? H * 0.27 : H * 0.29;
        ctx.save();
        ctx.beginPath();
        ctx.arc(W / 2, avatarY, avatarR, 0, Math.PI * 2);
        ctx.clip();
        if (sirLaxImg) {
          drawCoverImage(
            ctx,
            sirLaxImg,
            W / 2 - avatarR,
            avatarY - avatarR,
            avatarR * 2,
            avatarR * 2,
            1.02 + p * 0.06
          );
        }
        ctx.restore();
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(W / 2, avatarY, avatarR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#a7f3d0';
        ctx.font = `700 ${isPortrait ? 24 : 20}px system-ui, sans-serif`;
        ctx.fillText(
          `JOIN THE MISSION  •  ${script.placeName.toUpperCase()}`,
          W / 2,
          avatarY + avatarR + (isPortrait ? 56 : 44)
        );

        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${isPortrait ? 58 : 54}px "Fredoka", system-ui, sans-serif`;
        ctx.fillText(script.outroHeadline, W / 2, avatarY + avatarR + (isPortrait ? 124 : 102));

        ctx.fillStyle = '#fde68a';
        ctx.font = `600 ${isPortrait ? 30 : 26}px system-ui, sans-serif`;
        ctx.fillText(script.outroSubtitle, W / 2, avatarY + avatarR + (isPortrait ? 174 : 144));

        // Download & Website CTA Box
        const boxW = W * 0.84;
        const boxX = (W - boxW) / 2;
        const boxY = H - (isPortrait ? 290 : 178);
        const boxH = isPortrait ? 190 : 122;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 20);
        ctx.fill();
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#ecfdf5';
        ctx.font = `700 ${isPortrait ? 25 : 22}px system-ui, sans-serif`;
        const outroLines = wrapCanvasText(ctx, `“${script.outroSpeech}”`, boxW - 44);
        outroLines.slice(0, 2).forEach((line, idx) => {
          ctx.fillText(line, W / 2, boxY + (isPortrait ? 56 : 40) + idx * (isPortrait ? 34 : 28));
        });

        ctx.fillStyle = '#fbbf24';
        ctx.font = `800 ${isPortrait ? 23 : 20}px system-ui, sans-serif`;
        ctx.fillText(
          'https://https-chat-sir-lax-com.vercel.app  •  Android APK Ready',
          W / 2,
          boxY + boxH - (isPortrait ? 34 : 22)
        );
      }

      // Bottom 20-second timeline progress bar
      const barH = 8;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(0, H - barH, W, barH);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(0, H - barH, (clampedT / TOTAL_DURATION_SEC) * W, barH);

      // 3s and 17s chapter markers
      ctx.fillStyle = '#ffffff';
      ctx.fillRect((INTRO_END_SEC / TOTAL_DURATION_SEC) * W - 1, H - barH, 3, barH);
      ctx.fillRect((OUTRO_START_SEC / TOTAL_DURATION_SEC) * W - 1, H - barH, 3, barH);
    },
    [script]
  );

  // Redraw canvas whenever time, aspect mode, or script changes while paused
  useEffect(() => {
    drawFrame(currentTime);
  }, [currentTime, aspectMode, script, drawFrame]);

  const speakFallbackCueIfNeeded = useCallback(
    (tSec: number, hasAiVoice: boolean) => {
      if (hasAiVoice) return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

      const speakLine = (key: string, text: string) => {
        if (spokenCueRef.current.has(key)) return;
        spokenCueRef.current.add(key);
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(text);
          utter.rate = 1.08;
          utter.pitch = 1.0;
          window.speechSynthesis.speak(utter);
        } catch {
          // ignore
        }
      };

      if (tSec < INTRO_END_SEC) {
        speakLine('intro', script.introSpeech);
      } else if (tSec < OUTRO_START_SEC) {
        const bodyElapsed = tSec - INTRO_END_SEC;
        const slideIdx = Math.min(
          script.slides.length - 1,
          Math.floor(bodyElapsed / ((OUTRO_START_SEC - INTRO_END_SEC) / script.slides.length))
        );
        speakLine(`slide-${slideIdx}`, script.slides[slideIdx]?.spokenLine || '');
      } else {
        speakLine('outro', script.outroSpeech);
      }
    },
    [script]
  );

  const ensureAudioContext = useCallback((): AudioContext => {
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const pausePlayback = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    stopAudioAndSpeech();
    setIsPlaying(false);
  }, [stopAudioAndSpeech]);

  const startPlayback = useCallback(
    async (fromTimeSec?: number) => {
      if (isExporting) return;
      setErrorMessage(null);

      const startAt =
        typeof fromTimeSec === 'number'
          ? fromTimeSec
          : currentTime >= TOTAL_DURATION_SEC - 0.1
          ? 0
          : currentTime;

      stopAudioAndSpeech();
      const ctx = ensureAudioContext();

      let decodedVoice: DecodedPromoVoice | null = null;
      if (voiceClips) {
        try {
          decodedVoice = await decodePromoVoiceClips(ctx, voiceClips);
        } catch {
          decodedVoice = null;
        }
      }

      audioHandleRef.current = scheduleTwentySecondAudio({
        ctx,
        destination: ctx.destination,
        voice: decodedVoice,
        includeMusic: musicEnabled,
        startOffsetSec: startAt,
      });

      playbackOffsetRef.current = startAt;
      playbackStartMsRef.current = performance.now();
      setIsPlaying(true);

      const tick = (nowMs: number) => {
        const elapsed = playbackOffsetRef.current + (nowMs - playbackStartMsRef.current) / 1000;
        if (elapsed >= TOTAL_DURATION_SEC) {
          setCurrentTime(TOTAL_DURATION_SEC);
          drawFrame(TOTAL_DURATION_SEC);
          stopAudioAndSpeech();
          setIsPlaying(false);
          return;
        }
        setCurrentTime(elapsed);
        drawFrame(elapsed);
        speakFallbackCueIfNeeded(elapsed, Boolean(decodedVoice));
        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    },
    [
      isExporting,
      currentTime,
      stopAudioAndSpeech,
      ensureAudioContext,
      voiceClips,
      musicEnabled,
      drawFrame,
      speakFallbackCueIfNeeded,
    ]
  );

  const handleGenerateAiVoice = useCallback(async () => {
    const cacheKey = getScriptVoiceKey(script);
    if (voiceCacheRef.current[cacheKey]) {
      setVoiceClips(voiceCacheRef.current[cacheKey]);
      setStatusMessage('Sir Lax AI voice is ready! Press Play or Download 20s Video.');
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);
    setIsGeneratingVoice(true);
    try {
      const clips = await fetchPromoVoiceClips(script);
      voiceCacheRef.current[cacheKey] = clips;
      setVoiceClips(clips);
      setStatusMessage('Sir Lax AI voice is ready! Press Play or Download 20s Video.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to generate Sir Lax AI voice right now.');
    } finally {
      setIsGeneratingVoice(false);
    }
  }, [getScriptVoiceKey, script]);

  // Pre-generate Sir Lax narration once on first studio open when online
  useEffect(() => {
    if (didAutoGenerateRef.current) return;
    didAutoGenerateRef.current = true;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    handleGenerateAiVoice().catch(() => {});
  }, [handleGenerateAiVoice]);

  const handleAiRewriteScript = async (
    nextAudience: PromoAudience = audience,
    nextPlace: string = placeName,
    nextLang: 'english' | 'taglish' = scriptLang
  ) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsGeneratingScript(true);
    try {
      const custom = await fetchCustomVisionScript({
        audience: nextAudience,
        placeName: nextPlace,
        language: nextLang,
      });
      setScript(custom);
      setVoiceClips(null);
      setCurrentTime(0);
      setStatusMessage(`Customized 20-second script for ${PROMO_AUDIENCE_LABELS[nextAudience]}!`);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to rewrite script with AI right now.');
    } finally {
      setIsGeneratingScript(false);
    }
  };

  const handleSelectAudience = (nextAudience: PromoAudience) => {
    pausePlayback();
    setAudience(nextAudience);
    const preset = {
      ...PROMO_PRESET_SCRIPTS[nextAudience],
      placeName: placeName.trim() || 'Kabacan, North Cotabato',
    };
    setScript(preset);
    setVoiceClips(null);
    setCurrentTime(0);
    setStatusMessage(null);
  };

  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || isExporting) return;

    if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      setErrorMessage(
        'Video file export is not supported in this browser view. You can still play full screen in Chrome or Edge to record or present live!'
      );
      return;
    }

    pausePlayback();
    setErrorMessage(null);
    setStatusMessage('Preparing 20-second HD video & audio...');
    setIsExporting(true);
    setExportProgress(0);

    let activeVoiceClips = voiceClips;
    if (!activeVoiceClips) {
      try {
        setStatusMessage('Generating Sir Lax AI narration first...');
        activeVoiceClips = await fetchPromoVoiceClips(script);
        setVoiceClips(activeVoiceClips);
      } catch (err: any) {
        setStatusMessage(
          `AI voice unavailable (${err?.message || 'offline'}) — exporting video with background music & captions.`
        );
      }
    }

    const ctx = ensureAudioContext();
    let decodedVoice: DecodedPromoVoice | null = null;
    if (activeVoiceClips) {
      try {
        decodedVoice = await decodePromoVoiceClips(ctx, activeVoiceClips);
      } catch {
        decodedVoice = null;
      }
    }

    const canvasStream = canvas.captureStream(30);
    const audioDest = ctx.createMediaStreamDestination();
    const combinedStream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...audioDest.stream.getAudioTracks(),
    ]);

    const mimeCandidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const selectedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    const chunks: BlobPart[] = [];
    const recorder = selectedMime
      ? new MediaRecorder(combinedStream, { mimeType: selectedMime, videoBitsPerSecond: 3_000_000 })
      : new MediaRecorder(combinedStream);

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const donePromise = new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: selectedMime || 'video/webm' }));
      };
    });

    // Also route monitor playback to speakers at low volume or silently to destination
    const audioHandle = scheduleTwentySecondAudio({
      ctx,
      destination: audioDest,
      voice: decodedVoice,
      includeMusic: musicEnabled,
      startOffsetSec: 0,
    });

    drawFrame(0);
    recorder.start(250);
    setStatusMessage('Recording 20-second video... Please keep this tab open.');

    const recordStart = performance.now();
    await new Promise<void>((resolve) => {
      const step = (now: number) => {
        const elapsed = (now - recordStart) / 1000;
        const clamped = Math.min(TOTAL_DURATION_SEC, elapsed);
        setCurrentTime(clamped);
        setExportProgress(Math.round((clamped / TOTAL_DURATION_SEC) * 100));
        drawFrame(clamped);

        if (elapsed >= TOTAL_DURATION_SEC) {
          resolve();
          return;
        }
        rafRef.current = requestAnimationFrame(step);
      };
      rafRef.current = requestAnimationFrame(step);
    });

    audioHandle.stop();
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }

    const blob = await donePromise;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const slug = (placeName || 'kabacan')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    link.download = `chat-sir-lax-${slug}-20s.webm`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);

    setIsExporting(false);
    setExportProgress(100);
    setStatusMessage(
      '20-second community video downloaded! Ready to play for your Principal and Barangay in Kabacan.'
    );
  };

  const handleSaveMp4ToDrive = async () => {
    setIsSavingToDrive(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setDriveSavedLink(null);
    try {
      if (!getAccessToken()) {
        await connectGoogleDrive();
      }
      const saved = await saveVisionVideoToDrive();
      setDriveSavedLink(saved.webViewLink || null);
      setStatusMessage(
        `Saved "${saved.name}" to your Google Drive ("Chat Sir Lax - Study & Community")! Ready to share with your Principal and Barangay.`
      );
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMessage('Google sign-in popup was closed before finishing. Click "Save MP4 to Google Drive" when ready.');
      } else {
        setErrorMessage(err?.message || 'Unable to save the 20-second MP4 to Google Drive right now.');
      }
    } finally {
      setIsSavingToDrive(false);
    }
  };

  const canvasW = aspectMode === '16:9' ? 1280 : 720;
  const canvasH = aspectMode === '16:9' ? 720 : 1280;

  return (
    <section className="bg-white rounded-3xl border border-amber-200 shadow-sm overflow-hidden">
      {/* Studio Top Bar */}
      <div className="p-5 sm:p-6 border-b border-stone-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
            Community Outreach Briefing • 20 Seconds Total (3s Intro + 14s Features + 3s Invite)
          </p>
          <h3 className="text-xl sm:text-2xl font-black text-stone-900 font-['Fredoka',sans-serif] mt-1">
            Sir Lax 20-Second Vision Video Studio
          </h3>
          <p className="text-sm text-stone-600 mt-1">
            Built for Monday’s presentation to your Principal and Barangay in {placeName}: Sir Lax introduces the app, explains the mission with music, and invites the community to join.
          </p>
        </div>

        {/* Aspect ratio toggle */}
        <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-xl border border-stone-200 self-start">
          <button
            type="button"
            onClick={() => {
              pausePlayback();
              setAspectMode('16:9');
            }}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              aspectMode === '16:9'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Monitor size={14} />
            16:9 Principal / TV
          </button>
          <button
            type="button"
            onClick={() => {
              pausePlayback();
              setAspectMode('9:16');
            }}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              aspectMode === '9:16'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Smartphone size={14} />
            9:16 Reels / Messenger
          </button>
        </div>
      </div>

      {/* Main Layout: Canvas Player + Controls */}
      <div className="p-5 sm:p-6 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Video Stage */}
        <div className="xl:col-span-7 space-y-3">
          <div
            className={`relative mx-auto rounded-2xl overflow-hidden bg-stone-950 border border-stone-800 shadow-md ${
              aspectMode === '16:9' ? 'aspect-video w-full' : 'aspect-[9/16] max-h-[540px] w-auto'
            }`}
          >
            <canvas
              ref={canvasRef}
              width={canvasW}
              height={canvasH}
              className="w-full h-full object-contain block"
            />

            {isExporting && (
              <div className="absolute inset-0 bg-black/55 backdrop-blur-xs flex flex-col items-center justify-center text-white p-4 text-center">
                <Loader2 size={36} className="animate-spin text-amber-400 mb-3" />
                <p className="text-base font-black">Exporting 20s Video ({exportProgress}%)</p>
                <p className="text-xs text-stone-300 mt-1">
                  Capturing Sir Lax visuals, narration, and uplifting music...
                </p>
              </div>
            )}
          </div>

          {/* Playback Scrubber & Action Controls */}
          <div className="bg-stone-50 rounded-2xl border border-stone-200 p-4 space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono font-bold text-stone-700 w-11">
                00:{String(Math.floor(currentTime)).padStart(2, '0')}
              </span>
              <input
                type="range"
                min={0}
                max={TOTAL_DURATION_SEC}
                step={0.1}
                value={currentTime}
                disabled={isExporting}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  if (isPlaying) pausePlayback();
                  setCurrentTime(val);
                }}
                className="flex-1 accent-amber-600 cursor-pointer"
                aria-label="Video timeline"
              />
              <span className="text-xs font-mono font-bold text-stone-500 w-11 text-right">
                00:20
              </span>
            </div>

            {/* Chapter quick jumps */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    pausePlayback();
                    setCurrentTime(0);
                  }}
                  className="hover:text-amber-700 font-semibold cursor-pointer"
                >
                  0:00–0:03 Intro
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    pausePlayback();
                    setCurrentTime(3.1);
                  }}
                  className="hover:text-amber-700 font-semibold cursor-pointer"
                >
                  0:03–0:17 Features
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    pausePlayback();
                    setCurrentTime(17.1);
                  }}
                  className="hover:text-amber-700 font-semibold cursor-pointer"
                >
                  0:17–0:20 Invite
                </button>
              </div>

              <button
                type="button"
                onClick={() => setMusicEnabled((prev) => !prev)}
                className="flex items-center gap-1.5 font-semibold text-stone-700 hover:text-amber-700 cursor-pointer"
              >
                {musicEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
                <span>{musicEnabled ? 'Background Music On' : 'Music Muted'}</span>
              </button>
            </div>

            {/* Primary Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => (isPlaying ? pausePlayback() : startPlayback())}
                className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-sm font-bold shadow-xs transition cursor-pointer"
              >
                {isPlaying ? <Pause size={16} /> : <Play size={16} className="fill-white" />}
                <span>{isPlaying ? 'Pause' : 'Play 20s Video'}</span>
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={() => startPlayback(0)}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-stone-300 hover:bg-stone-100 disabled:opacity-60 text-stone-800 text-sm font-bold transition cursor-pointer"
              >
                <RotateCcw size={15} />
                <span>Restart</span>
              </button>

              <button
                type="button"
                disabled={isGeneratingVoice || isExporting}
                onClick={handleGenerateAiVoice}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition cursor-pointer border ${
                  voiceClips
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                    : 'bg-stone-900 border-stone-900 text-white hover:bg-stone-800'
                } disabled:opacity-60`}
              >
                {isGeneratingVoice ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : voiceClips ? (
                  <CheckCircle2 size={15} />
                ) : (
                  <Sparkles size={15} />
                )}
                <span>
                  {isGeneratingVoice
                    ? 'Generating Voice...'
                    : voiceClips
                    ? 'Sir Lax AI Voice Ready'
                    : 'Generate Sir Lax AI Voice'}
                </span>
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={handleExportVideo}
                className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-bold shadow-xs transition cursor-pointer ml-auto"
              >
                {isExporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                <span>{isExporting ? 'Exporting...' : 'Download 20s Video'}</span>
              </button>
            </div>
          </div>

          {/* Ready-Made HD MP4 Briefing (Instant Download + Google Drive Backup) */}
          <div className="bg-amber-50 rounded-2xl border border-amber-200 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                  <Film size={14} />
                  <span>Ready-Made 20s Kabacan HD MP4 (1280x720)</span>
                </p>
                <p className="text-xs text-stone-700 mt-0.5">
                  Includes Sir Lax voice intro, 4 features, warm background music, and Monday community invite.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMp4Preview((prev) => !prev)}
                className="self-start sm:self-center px-3 py-1.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-xs font-bold text-amber-900 transition cursor-pointer shrink-0"
              >
                {showMp4Preview ? 'Hide MP4 Player' : 'Preview MP4'}
              </button>
            </div>

            {showMp4Preview && (
              <div className="rounded-xl overflow-hidden bg-stone-950 border border-stone-800">
                <video
                  controls
                  preload="metadata"
                  src="/downloads/chat-sir-lax-kabacan-20s.mp4"
                  className="w-full max-h-[320px] block"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href="/api/download-vision-video"
                download="chat-sir-lax-kabacan-20s.mp4"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold shadow-xs transition"
              >
                <Download size={16} />
                <span>Download 20s HD MP4 Now</span>
              </a>

              <button
                type="button"
                disabled={isSavingToDrive || isExporting}
                onClick={handleSaveMp4ToDrive}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
              >
                {isSavingToDrive ? <Loader2 size={16} className="animate-spin" /> : <HardDrive size={16} />}
                <span>{isSavingToDrive ? 'Saving to Google Drive...' : 'Save MP4 to Google Drive'}</span>
              </button>

              {driveSavedLink && (
                <a
                  href={driveSavedLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-sky-300 hover:bg-sky-50 text-sky-800 text-xs font-bold transition"
                >
                  <ExternalLink size={14} />
                  <span>Open in Drive</span>
                </a>
              )}
            </div>
          </div>

          {statusMessage && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm font-semibold text-emerald-900 flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0 text-emerald-700" />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm font-semibold text-rose-900 flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0 text-rose-700" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        {/* Script Customization & Audience Switcher */}
        <div className="xl:col-span-5 space-y-4">
          <div className="bg-stone-50 rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-4">
            <div>
              <h4 className="text-sm font-extrabold text-stone-900">
                Tailor for Your Audience
              </h4>
              <p className="text-xs text-stone-600 mt-0.5">
                Pick who is watching on Monday or let Sir Lax customize the script for your community.
              </p>
            </div>

            {/* Audience segmented buttons */}
            <div className="grid grid-cols-1 gap-2">
              {(Object.keys(PROMO_AUDIENCE_LABELS) as PromoAudience[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectAudience(key)}
                  className={`text-left px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
                    audience === key
                      ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                      : 'bg-white text-stone-700 border-stone-200 hover:bg-amber-50'
                  }`}
                >
                  {PROMO_AUDIENCE_LABELS[key]}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Town / School / Barangay
                </label>
                <input
                  type="text"
                  value={placeName}
                  onChange={(e) => {
                    const nextPlace = e.target.value;
                    setPlaceName(nextPlace);
                    setScript((prev) => ({ ...prev, placeName: nextPlace || 'Kabacan, North Cotabato' }));
                  }}
                  placeholder="Kabacan, North Cotabato"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs sm:text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Video Language
                </label>
                <select
                  value={scriptLang}
                  onChange={(e) => setScriptLang(e.target.value === 'taglish' ? 'taglish' : 'english')}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs sm:text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="english">Clear Simple English</option>
                  <option value="taglish">Warm Filipino / Taglish</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isGeneratingScript || isExporting}
                onClick={() => handleAiRewriteScript(audience, placeName, scriptLang)}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white text-xs sm:text-sm font-bold transition cursor-pointer"
              >
                {isGeneratingScript ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />}
                <span>{isGeneratingScript ? 'Writing Script...' : 'AI Rewrite Script'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowEditor((prev) => !prev)}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-stone-300 hover:bg-stone-100 text-stone-800 text-xs sm:text-sm font-bold transition cursor-pointer"
              >
                <Edit3 size={14} />
                <span>{showEditor ? 'Hide Lines' : 'Edit Lines'}</span>
              </button>
            </div>
          </div>

          {/* Script Breakdown / Manual Line Editor */}
          <div className="bg-stone-50 rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-stone-600">
              20-Second Storyboard Breakdown
            </h4>

            {!showEditor ? (
              <div className="space-y-2.5 text-xs text-stone-700">
                <div className="p-3 rounded-xl bg-white border border-stone-200">
                  <p className="font-extrabold text-amber-800">0:00 – 0:03 • Sir Lax Intro</p>
                  <p className="mt-1 font-medium text-stone-800">“{script.introSpeech}”</p>
                </div>
                <div className="p-3 rounded-xl bg-white border border-stone-200 space-y-1.5">
                  <p className="font-extrabold text-amber-800">0:03 – 0:17 • Features + Music</p>
                  {script.slides.map((s, idx) => (
                    <p key={s.id} className="text-stone-700">
                      <span className="font-bold text-stone-900">{idx + 1}. {s.headline}:</span> {s.spokenLine}
                    </p>
                  ))}
                </div>
                <div className="p-3 rounded-xl bg-white border border-stone-200">
                  <p className="font-extrabold text-emerald-800">0:17 – 0:20 • Sir Lax Invite</p>
                  <p className="mt-1 font-medium text-stone-800">“{script.outroSpeech}”</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-amber-800 block mb-1">0:00–0:03 Sir Lax Intro Speech</label>
                  <input
                    type="text"
                    value={script.introSpeech}
                    onChange={(e) => {
                      setVoiceClips(null);
                      setScript((prev) => ({ ...prev, introSpeech: e.target.value }));
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-stone-900"
                  />
                </div>

                {script.slides.map((slide, idx) => (
                  <div key={slide.id} className="p-2.5 rounded-xl bg-white border border-stone-200 space-y-1.5">
                    <label className="font-bold text-stone-700 block">
                      Slide {idx + 1} Headline &amp; Spoken Line
                    </label>
                    <input
                      type="text"
                      value={slide.headline}
                      onChange={(e) => {
                        const val = e.target.value;
                        setScript((prev) => ({
                          ...prev,
                          slides: prev.slides.map((item, i) => (i === idx ? { ...item, headline: val } : item)),
                        }));
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white font-bold text-stone-900"
                    />
                    <input
                      type="text"
                      value={slide.spokenLine}
                      onChange={(e) => {
                        const val = e.target.value;
                        setVoiceClips(null);
                        setScript((prev) => ({
                          ...prev,
                          slides: prev.slides.map((item, i) => (i === idx ? { ...item, spokenLine: val } : item)),
                        }));
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-stone-700"
                    />
                  </div>
                ))}

                <div>
                  <label className="font-bold text-emerald-800 block mb-1">0:17–0:20 Sir Lax Invite Outro</label>
                  <input
                    type="text"
                    value={script.outroSpeech}
                    onChange={(e) => {
                      setVoiceClips(null);
                      setScript((prev) => ({ ...prev, outroSpeech: e.target.value }));
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-stone-900"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
