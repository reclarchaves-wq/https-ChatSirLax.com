import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Sparkles, HeartHandshake, CheckCircle2, RefreshCw } from 'lucide-react';
import {
  isNativeAdMobPlatform,
  prepareAndShowNativeRewardedAd,
} from '../services/admobService';

interface RewardedAdModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCompleted: () => void;
  purpose?: 'feed' | 'continue-chat';
}

export const RewardedAdModal: React.FC<RewardedAdModalProps> = ({
  isOpen,
  onClose,
  onCompleted,
  purpose = 'feed',
}) => {
  const isNativeAndroid = isNativeAdMobPlatform();
  const [countdown, setCountdown] = useState(6);
  const [adFinished, setAdFinished] = useState(false);
  const [nativeLoading, setNativeLoading] = useState(false);
  const [fallbackNote, setFallbackNote] = useState<string | null>(null);

  const isContinueChat = purpose === 'continue-chat';
  const durationSeconds = isContinueChat ? 6 : 8;

  const celebrateReward = () => {
    try {
      confetti({
        particleCount: 90,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#f59e0b', '#10b981', '#ef4444', '#3b82f6'],
      });
    } catch (_) {}
  };

  useEffect(() => {
    if (!isOpen) {
      setCountdown(durationSeconds);
      setAdFinished(false);
      setNativeLoading(false);
      setFallbackNote(null);
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    const startFallbackTimer = () => {
      setCountdown(durationSeconds);
      timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            if (timer) clearInterval(timer);
            setAdFinished(true);
            celebrateReward();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    };

    setAdFinished(false);
    setFallbackNote(null);

    if (isNativeAndroid) {
      setNativeLoading(true);
      prepareAndShowNativeRewardedAd().then((res) => {
        if (cancelled) return;
        setNativeLoading(false);
        if (res.rewarded) {
          setAdFinished(true);
          celebrateReward();
        } else {
          setFallbackNote(
            res.error || 'Video ad was skipped or unavailable right now. Completing quick support timer...'
          );
          startFallbackTimer();
        }
      });
    } else {
      startFallbackTimer();
    }

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [isOpen, isNativeAndroid, durationSeconds]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-stone-900 rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border-2 border-amber-400 text-white animate-in zoom-in-95 duration-200">
        {/* Top status */}
        <div className="bg-amber-600 px-4 py-2.5 flex items-center justify-between text-xs font-bold">
          <div className="flex items-center gap-1.5">
            <Sparkles size={14} className="text-yellow-200" />
            <span>
              {isContinueChat
                ? 'Quick Sponsor Message — Continue Chatting'
                : 'Community Support Ad in Progress'}
            </span>
          </div>
          {adFinished ? (
            <button
              onClick={() => {
                onCompleted();
                onClose();
              }}
              className="bg-white text-stone-900 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold cursor-pointer hover:bg-amber-100"
            >
              {isContinueChat ? 'Continue Chatting' : 'Done'} &times;
            </button>
          ) : nativeLoading ? (
            <span className="bg-black/40 px-2 py-0.5 rounded text-[11px]">
              Loading AdMob...
            </span>
          ) : (
            <span className="bg-black/40 px-2 py-0.5 rounded text-[11px]">
              {isContinueChat ? `Unlock in: ${countdown}s` : `Ready in: ${countdown}s`}
            </span>
          )}
        </div>

        {/* Message */}
        <div className="p-6 text-center space-y-4">
          {nativeLoading ? (
            <>
              <div className="w-16 h-16 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto border border-amber-400/30">
                <RefreshCw size={28} className="animate-spin" />
              </div>
              <div>
                <h4 className="text-lg font-black font-['Fredoka',sans-serif]">
                  Preparing Google AdMob Video...
                </h4>
                <p className="text-xs text-stone-300 mt-2 leading-relaxed">
                  Watch this short sponsor video to keep Chat Sir Lax free and support our community mission.
                </p>
              </div>
            </>
          ) : !adFinished ? (
            <>
              <div className="w-16 h-16 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto border border-amber-400/30">
                <HeartHandshake size={32} />
              </div>

              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-amber-300">
                  Keeping Education Free
                </span>
                <h4 className="text-lg font-black mt-1 font-['Fredoka',sans-serif]">
                  {isContinueChat
                    ? 'Keeping AI Homework Help Free for Students'
                    : 'Supporting Free AI Tutoring & Community Outreach'}
                </h4>
                <p className="text-xs text-stone-300 mt-2 leading-relaxed">
                  {fallbackNote
                    ? fallbackNote
                    : isContinueChat
                    ? 'This short break unlocks your next free Sir Lax AI study session while helping cover server hosting costs.'
                    : 'Thank you for supporting free access! Ad views help keep Chat Sir Lax online at zero cost to pupils and families.'}
                </p>
              </div>

              <div className="w-full bg-stone-800 h-2.5 rounded-full overflow-hidden p-0.5 border border-stone-700">
                <div
                  className="bg-amber-400 h-full rounded-full transition-all duration-1000"
                  style={{ width: `${((durationSeconds - countdown) / durationSeconds) * 100}%` }}
                ></div>
              </div>

              {isContinueChat && (
                <button
                  type="button"
                  onClick={onClose}
                  className="text-[11px] text-stone-400 hover:text-stone-200 underline cursor-pointer"
                >
                  Close for now
                </button>
              )}
            </>
          ) : (
            <>
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-400/40">
                <CheckCircle2 size={36} />
              </div>

              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-emerald-400">
                  {isContinueChat ? 'Chats Unlocked!' : 'Thank You!'}
                </span>
                <h4 className="text-xl font-black mt-1 text-white font-['Fredoka',sans-serif]">
                  {isContinueChat
                    ? 'Ready! +2 Free Sir Lax Chats Unlocked!'
                    : 'Thank You for Supporting Free Education!'}
                </h4>
                <p className="text-xs text-stone-300 mt-2">
                  Maraming salamat! Your support helps keep AI homework tutoring free and accessible for learners.
                </p>
              </div>

              <button
                onClick={() => {
                  onCompleted();
                  onClose();
                }}
                className="w-full py-3 bg-amber-500 hover:bg-amber-600 text-stone-900 font-black rounded-2xl text-sm transition transform hover:scale-102 cursor-pointer shadow-md"
              >
                {isContinueChat ? 'Continue Chatting with Sir Lax' : 'Return to Chat Sir Lax'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
