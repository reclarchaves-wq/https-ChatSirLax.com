import { PromoVoiceClips } from './promoService';

export interface DecodedPromoVoice {
  fullBuffer?: AudioBuffer;
  introBuffer?: AudioBuffer;
  featuresBuffer?: AudioBuffer;
  outroBuffer?: AudioBuffer;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function decodePromoVoiceClips(
  ctx: AudioContext,
  clips: PromoVoiceClips
): Promise<DecodedPromoVoice> {
  const decodeOne = async (b64: string): Promise<AudioBuffer> => {
    const bytes = base64ToUint8Array(b64);
    const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    return ctx.decodeAudioData(arrayBuffer);
  };

  if (clips.fullAudioBase64) {
    const fullBuffer = await decodeOne(clips.fullAudioBase64);
    return { fullBuffer };
  }

  if (clips.introAudioBase64 && clips.featuresAudioBase64 && clips.outroAudioBase64) {
    const [introBuffer, featuresBuffer, outroBuffer] = await Promise.all([
      decodeOne(clips.introAudioBase64),
      decodeOne(clips.featuresAudioBase64),
      decodeOne(clips.outroAudioBase64),
    ]);
    return { introBuffer, featuresBuffer, outroBuffer };
  }

  throw new Error('No playable voice audio returned.');
}

export interface ScheduledSoundtrackHandle {
  stop: () => void;
}

/**
 * Schedules a warm, inspiring 20-second acoustic/marimba-piano underscore
 * plus synchronized Gemini AI narration clips (intro 0-3s, features 3-17s, outro 17-20s).
 */
export function scheduleTwentySecondAudio(params: {
  ctx: AudioContext;
  destination: AudioNode;
  voice?: DecodedPromoVoice | null;
  includeMusic?: boolean;
  startOffsetSec?: number;
}): ScheduledSoundtrackHandle {
  const { ctx, destination, voice = null, includeMusic = true, startOffsetSec = 0 } = params;
  const nodes: AudioNode[] = [];
  const sources: AudioScheduledSourceNode[] = [];

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.95, ctx.currentTime);
  masterGain.connect(destination);
  nodes.push(masterGain);

  const now = ctx.currentTime;
  const totalDuration = 20.0;
  const remaining = Math.max(0.1, totalDuration - startOffsetSec);

  const registerSource = (src: AudioScheduledSourceNode) => {
    sources.push(src);
  };

  // Warm inspiring background soundtrack (Cadd9 -> G/B -> Am7 -> Fmaj7)
  if (includeMusic) {
    const musicBus = ctx.createGain();
    const normalMusicVol = voice ? 0.21 : 0.36;
    const swellVol = voice ? 0.3 : 0.44;
    musicBus.gain.setValueAtTime(0.001, now);
    musicBus.gain.linearRampToValueAtTime(normalMusicVol, now + 0.35);

    // Gentle swell on final invite card (17s-20s)
    const outroRel = 17.0 - startOffsetSec;
    if (outroRel > 0.4) {
      musicBus.gain.setValueAtTime(normalMusicVol, now + outroRel - 0.15);
      musicBus.gain.linearRampToValueAtTime(swellVol, now + outroRel + 0.35);
    }
    const endRel = remaining;
    if (endRel > 0.6) {
      musicBus.gain.setValueAtTime(swellVol, now + endRel - 0.55);
      musicBus.gain.linearRampToValueAtTime(0.001, now + endRel);
    }
    musicBus.connect(masterGain);
    nodes.push(musicBus);

    // Gentle low-pass filter so music stays warm behind voices
    const warmthFilter = ctx.createBiquadFilter();
    warmthFilter.type = 'lowpass';
    warmthFilter.frequency.setValueAtTime(2600, now);
    warmthFilter.connect(musicBus);
    nodes.push(warmthFilter);

    // 4-bar chord progression (5 seconds per cycle across 20s)
    const chords: Array<{ bass: number; pad: number[]; arp: number[] }> = [
      // C major warm
      { bass: 130.81, pad: [261.63, 329.63, 392.0], arp: [523.25, 659.25, 587.33, 659.25, 783.99, 659.25] },
      // G/B warm
      { bass: 123.47, pad: [246.94, 293.66, 392.0], arp: [493.88, 587.33, 659.25, 587.33, 783.99, 587.33] },
      // Am7 hopeful
      { bass: 110.0, pad: [220.0, 261.63, 392.0], arp: [440.0, 523.25, 659.25, 523.25, 783.99, 659.25] },
      // Fmaj7 uplifting
      { bass: 87.31, pad: [220.0, 261.63, 349.23], arp: [440.0, 523.25, 659.25, 698.46, 659.25, 523.25] },
    ];

    const chordDuration = 2.5; // 8 chords across 20s (2 cycles)
    const totalSlots = Math.ceil(totalDuration / chordDuration);

    for (let slot = 0; slot < totalSlots; slot += 1) {
      const slotStart = slot * chordDuration;
      const slotEnd = Math.min(totalDuration, slotStart + chordDuration);
      if (slotEnd <= startOffsetSec) continue;

      const chord = chords[slot % chords.length];
      const relStart = Math.max(0, slotStart - startOffsetSec);
      const dur = slotEnd - Math.max(slotStart, startOffsetSec);

      // Warm bass + chord pad
      [chord.bass, ...chord.pad].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + relStart);
        const targetAmp = idx === 0 ? 0.14 : 0.055;
        g.gain.setValueAtTime(0.0001, now + relStart);
        g.gain.linearRampToValueAtTime(targetAmp, now + relStart + 0.18);
        g.gain.setValueAtTime(targetAmp * 0.85, now + relStart + Math.max(0.2, dur - 0.25));
        g.gain.linearRampToValueAtTime(0.0001, now + relStart + dur);
        osc.connect(g);
        g.connect(warmthFilter);
        osc.start(now + relStart);
        osc.stop(now + relStart + dur + 0.03);
        registerSource(osc);
      });

      // Gentle marimba/kalimba melody plucks
      const stepDur = chordDuration / chord.arp.length;
      chord.arp.forEach((noteFreq, stepIdx) => {
        const noteAbsStart = slotStart + stepIdx * stepDur;
        if (noteAbsStart < startOffsetSec - 0.05 || noteAbsStart >= totalDuration - 0.2) return;
        const relNote = Math.max(0, noteAbsStart - startOffsetSec);
        const pluck = ctx.createOscillator();
        const pg = ctx.createGain();
        pluck.type = 'sine';
        pluck.frequency.setValueAtTime(noteFreq, now + relNote);
        pg.gain.setValueAtTime(0.0001, now + relNote);
        pg.gain.linearRampToValueAtTime(0.11, now + relNote + 0.02);
        pg.gain.exponentialRampToValueAtTime(0.0008, now + relNote + 0.55);
        pluck.connect(pg);
        pg.connect(warmthFilter);
        pluck.start(now + relNote);
        pluck.stop(now + relNote + 0.6);
        registerSource(pluck);
      });
    }

    // Gentle hopeful final chime at 17.0s (Outro Sir Lax invite) and 19.3s
    [17.0, 19.0].forEach((chimeTime, idx) => {
      if (chimeTime < startOffsetSec) return;
      const rel = chimeTime - startOffsetSec;
      const chime = ctx.createOscillator();
      const cg = ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(idx === 0 ? 783.99 : 1046.5, now + rel);
      cg.gain.setValueAtTime(0.0001, now + rel);
      cg.gain.linearRampToValueAtTime(0.12, now + rel + 0.02);
      cg.gain.exponentialRampToValueAtTime(0.0008, now + rel + 0.9);
      chime.connect(cg);
      cg.connect(masterGain);
      chime.start(now + rel);
      chime.stop(now + rel + 0.95);
      registerSource(chime);
    });
  }

  // Schedule Gemini TTS narration clips cleanly within 0-3s, 3-17s, 17-20s
  if (voice) {
    const scheduleClip = (
      buffer: AudioBuffer,
      cueStartSec: number,
      maxWindowSec: number
    ) => {
      const cueEndSec = cueStartSec + maxWindowSec;
      if (cueEndSec <= startOffsetSec) return;

      const src = ctx.createBufferSource();
      src.buffer = buffer;

      // Gently fit clip inside its exact scene slot without cutting off the outro
      const idealRate = buffer.duration > maxWindowSec ? Math.min(1.45, buffer.duration / maxWindowSec) : 1.0;
      src.playbackRate.setValueAtTime(idealRate, now);

      const vg = ctx.createGain();
      vg.gain.setValueAtTime(1.05, now);
      src.connect(vg);
      vg.connect(masterGain);

      if (startOffsetSec <= cueStartSec) {
        src.start(now + (cueStartSec - startOffsetSec));
      } else {
        const bufferOffset = (startOffsetSec - cueStartSec) * idealRate;
        if (bufferOffset < buffer.duration) {
          src.start(now, bufferOffset);
        }
      }
      registerSource(src);
    };

    if (voice.fullBuffer) {
      scheduleClip(voice.fullBuffer, 0.1, 19.65);
    } else {
      if (voice.introBuffer) scheduleClip(voice.introBuffer, 0.05, 2.9);
      if (voice.featuresBuffer) scheduleClip(voice.featuresBuffer, 3.1, 13.6);
      if (voice.outroBuffer) scheduleClip(voice.outroBuffer, 17.0, 2.95);
    }
  }

  return {
    stop: () => {
      sources.forEach((src) => {
        try {
          src.stop();
        } catch {
          // ignore already stopped
        }
      });
      nodes.forEach((n) => {
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      });
    },
  };
}
