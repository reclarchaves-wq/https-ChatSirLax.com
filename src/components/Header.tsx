import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { SIR_LAX_AVATAR } from '../data/mockData';
import {
  Wifi,
  WifiOff,
  Sparkles,
  HeartHandshake,
  ShieldCheck,
  Download,
  Trophy,
  Flame,
  UserCheck,
  Share2,
  Check,
} from 'lucide-react';
import { LanguageMode } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface HeaderProps {
  isOffline: boolean;
  geminiReady?: boolean;
  studentName?: string;
  isSignedIn?: boolean;
  onOpenRegister?: () => void;
  language: LanguageMode;
  setLanguage: (lang: LanguageMode) => void;
  onOpenAdUnits: () => void;
  onOpenFeedModal: () => void;
  onOpenInstallModal: () => void;
  onOpenAchievements?: () => void;
  unlockedBadgesCount?: number;
  currentStreak?: number;
  solvedToday?: boolean;
  fontSize: 'normal' | 'large' | 'huge';
  setFontSize: (size: 'normal' | 'large' | 'huge') => void;
  mealsCount: number;
  playStoreCleanMode?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  isOffline,
  geminiReady = true,
  studentName,
  isSignedIn = false,
  onOpenRegister,
  language,
  setLanguage,
  onOpenAdUnits,
  onOpenFeedModal,
  onOpenInstallModal,
  onOpenAchievements,
  unlockedBadgesCount = 0,
  currentStreak = 0,
  solvedToday = false,
  fontSize,
  setFontSize,
  mealsCount,
  playStoreCleanMode = false,
}) => {
  const { isInstallable, isInstalled } = usePWAInstall();
  const [shareFeedback, setShareFeedback] = useState<'idle' | 'shared' | 'copied'>('idle');
  const firstName = studentName ? studentName.trim().split(/\s+/)[0] : '';

  const handleShareApp = async () => {
    let shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
    try {
      if (Capacitor.isNativePlatform()) {
        shareUrl = 'https://ais-pre-zny3pqynnj3ze7qcc35dln-843808826475.asia-east1.run.app';
      }
    } catch {}

    const shareData = {
      title: 'Chat Sir Lax',
      text: 'Free AI tutor, homework helper & offline study packs for Filipino students! Try Chat Sir Lax:',
      url: shareUrl,
    };

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share(shareData);
        setShareFeedback('shared');
        window.setTimeout(() => setShareFeedback('idle'), 2500);
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          return;
        }
        // Fall through to clipboard fallback if Web Share fails
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard && shareUrl) {
      try {
        await navigator.clipboard.writeText(`${shareData.text} ${shareUrl}`);
        setShareFeedback('copied');
        window.setTimeout(() => setShareFeedback('idle'), 2500);
      } catch {
        // Ignore clipboard denial
      }
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-gradient-to-r from-amber-500 via-amber-600 to-yellow-600 text-white shadow-md border-b-4 border-amber-300 [@media(max-height:480px)]:static">
      {/* Top micro bar for live online alert status & feeding announcement */}
      <div className="bg-amber-800/80 px-2.5 sm:px-3 py-1 text-xs flex flex-wrap items-center justify-between text-amber-100 gap-1.5 border-b border-amber-700/50 [@media(max-height:480px)]:hidden">
        <div className="flex items-center gap-2 font-medium">
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-amber-950 uppercase tracking-wide">
            {playStoreCleanMode ? 'Social Service' : 'APK Mission'}
          </span>
          <span className="truncate">
            &ldquo;EDUCATION IS THE KEY FOR CHANGE!&rdquo; 🇵🇭 Free for all pupils &amp; college youth
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold shadow-xs ${
              isOffline
                ? 'bg-rose-500 text-white'
                : 'bg-emerald-600 text-white border border-emerald-300/60'
            }`}
            title={
              isOffline
                ? 'No internet connection detected'
                : 'Live online monitor active — Sir Lax AI stays ready at all times'
            }
          >
            {isOffline ? (
              <WifiOff size={12} />
            ) : (
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-200 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-100"></span>
              </span>
            )}
            {isOffline
              ? 'Offline • Waiting for Internet'
              : geminiReady
              ? 'Online • Gemini AI Alert'
              : 'Online • AI Ready'}
          </span>

          {!isInstalled && !playStoreCleanMode && (
            <button
              onClick={onOpenInstallModal}
              className={`inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded transition cursor-pointer font-semibold ${
                isInstallable
                  ? 'bg-amber-400 hover:bg-amber-300 text-amber-950 shadow-sm'
                  : 'bg-white/20 hover:bg-white/30 text-white'
              }`}
            >
              <Download size={12} /> {isInstallable ? 'Install App' : 'Install / APK'}
            </button>
          )}
        </div>
      </div>

      {/* Main header body */}
      <div className="max-w-7xl mx-auto px-2.5 sm:px-4 py-2 sm:py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3">
        {/* Brand identity */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div
            className={`relative group shrink-0 ${playStoreCleanMode ? '' : 'cursor-pointer'}`}
            onClick={playStoreCleanMode ? undefined : onOpenInstallModal}
          >
            <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-2xl overflow-hidden border-2 border-white shadow-md bg-white p-0.5 transform transition group-hover:scale-105">
              <img
                src={SIR_LAX_AVATAR}
                alt="Chat Sir Lax Avatar"
                className="w-full h-full object-cover rounded-xl"
              />
            </div>
            <span className="absolute -bottom-1 -right-1 bg-yellow-400 text-amber-950 text-[8px] sm:text-[9px] font-extrabold px-1 sm:px-1.5 py-0.2 rounded-full border border-amber-900 shadow">
              APK
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-2xl font-black tracking-tight text-white drop-shadow-sm font-['Fredoka',sans-serif] truncate">
                Chat Sir Lax
              </h1>
              <span className="hidden md:inline-flex items-center gap-1 text-[11px] bg-amber-400/30 text-amber-100 px-2 py-0.5 rounded-full border border-amber-200/40 shrink-0">
                <ShieldCheck size={12} /> Verified Teacher Bot
              </span>
            </div>
            <p className="text-[11px] sm:text-sm text-amber-100 font-medium line-clamp-1">
              Easy English &bull; Homework &bull; DIY &bull; Voice
            </p>
          </div>
        </div>

        {/* Action controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 flex-wrap sm:flex-nowrap justify-end ml-auto">
          {/* Font Size Accessibility Toggler */}
          <div className="hidden lg:flex items-center bg-amber-700/60 rounded-xl p-0.5 border border-amber-500/50 text-xs">
            <button
              onClick={() => setFontSize('normal')}
              className={`px-2 py-1 rounded-lg transition font-semibold ${
                fontSize === 'normal' ? 'bg-white text-amber-900 shadow' : 'text-amber-100 hover:text-white'
              }`}
              title="Normal Text"
            >
              A
            </button>
            <button
              onClick={() => setFontSize('large')}
              className={`px-2 py-1 rounded-lg transition font-bold text-sm ${
                fontSize === 'large' ? 'bg-white text-amber-900 shadow' : 'text-amber-100 hover:text-white'
              }`}
              title="Large Text for Easy Reading"
            >
              A+
            </button>
            <button
              onClick={() => setFontSize('huge')}
              className={`px-2 py-1 rounded-lg transition font-extrabold text-base ${
                fontSize === 'huge' ? 'bg-white text-amber-900 shadow' : 'text-amber-100 hover:text-white'
              }`}
              title="Extra Large Text for Kids"
            >
              A++
            </button>
          </div>

          {/* Language Selector */}
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as LanguageMode)}
            className="bg-amber-700/90 hover:bg-amber-700 text-white text-[11px] sm:text-sm font-semibold rounded-xl px-2 sm:px-2.5 py-1.5 border border-amber-400/50 focus:outline-none focus:ring-2 focus:ring-yellow-300 shadow-sm cursor-pointer max-w-[118px] sm:max-w-none"
          >
            <option value="simple-english">🌟 Simple English</option>
            <option value="filipino">🇵🇭 Tagalog / Filipino</option>
            <option value="bilingual">📖 Bilingual (EN + TL)</option>
          </select>

          {/* Daily Study Streak Counter */}
          {onOpenAchievements && (
            <button
              onClick={onOpenAchievements}
              className={`flex items-center gap-1 text-xs sm:text-sm font-black px-2.5 py-1.5 rounded-xl shadow-sm transition transform hover:scale-105 cursor-pointer border ${
                solvedToday
                  ? 'bg-orange-500 hover:bg-orange-400 text-white border-orange-300'
                  : 'bg-amber-800/70 hover:bg-amber-800 text-amber-100 border-amber-500/60'
              }`}
              title={
                solvedToday
                  ? `${currentStreak}-day study streak! Problem solved today.`
                  : 'Solve 1 problem today to continue your Daily Study Streak!'
              }
            >
              <Flame
                size={15}
                className={solvedToday ? 'text-yellow-200 fill-yellow-300' : 'text-amber-300'}
              />
              <span>{currentStreak}d</span>
              <span className="hidden xl:inline text-[11px] font-bold opacity-90">Streak</span>
            </button>
          )}

          {/* Achievements Button */}
          {onOpenAchievements && (
            <button
              onClick={onOpenAchievements}
              className="flex items-center gap-1.5 bg-yellow-400 hover:bg-yellow-300 text-stone-950 font-black text-xs sm:text-sm px-2.5 sm:px-3 py-1.5 rounded-xl shadow-md transition transform hover:scale-105 cursor-pointer border border-yellow-200"
              title="View Student Achievements & Badges"
            >
              <Trophy size={15} className="text-amber-700 fill-amber-700" />
              <span className="hidden md:inline">Badges</span>
              <span className="bg-amber-950 text-yellow-300 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold">
                {unlockedBadgesCount}
              </span>
            </button>
          )}

          {/* Student Registration & Memory button */}
          {onOpenRegister && (
            <button
              onClick={onOpenRegister}
              className={`flex items-center gap-1.5 text-xs sm:text-sm font-bold px-2.5 sm:px-3 py-1.5 rounded-xl shadow-sm transition transform hover:scale-105 cursor-pointer border ${
                isSignedIn
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-300'
                  : 'bg-amber-800/75 hover:bg-amber-800 text-amber-100 border-amber-400/50'
              }`}
              title={
                isSignedIn
                  ? `Signed in as ${studentName || 'Registered Student'} — Sir Lax remembers you`
                  : 'Register so Sir Lax remembers your name, grade & chat history'
              }
            >
              <UserCheck size={15} className={isSignedIn ? 'text-emerald-100' : 'text-yellow-300'} />
              <span className="hidden md:inline">
                {firstName || (isSignedIn ? 'Profile' : 'Register')}
              </span>
            </button>
          )}

          {/* Quick Sponsor Meal button (hidden in Play Store Clean Mode) */}
          {!playStoreCleanMode && (
            <button
              onClick={onOpenFeedModal}
              className="flex items-center gap-1.5 bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-600 hover:to-amber-600 text-white font-bold text-xs sm:text-sm px-3 py-1.5 rounded-xl shadow-md transition transform hover:scale-105 cursor-pointer border border-rose-300"
            >
              <HeartHandshake size={15} className="text-yellow-200 animate-pulse" />
              <span className="hidden sm:inline">Feed Students</span>
              <span className="bg-black/25 px-1.5 py-0.5 rounded-full text-[11px]">
                {mealsCount.toLocaleString()}
              </span>
            </button>
          )}

          {/* Share App button (Web Share API + clipboard fallback) */}
          <button
            type="button"
            onClick={handleShareApp}
            className="flex items-center gap-1.5 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs sm:text-sm px-2.5 sm:px-3 py-1.5 rounded-xl shadow-md transition transform hover:scale-105 cursor-pointer border border-sky-300/80"
            title="Share Chat Sir Lax with classmates"
            aria-label="Share App"
          >
            {shareFeedback !== 'idle' ? (
              <Check size={15} className="text-emerald-200" />
            ) : (
              <Share2 size={15} className="text-sky-100" />
            )}
            <span className="hidden sm:inline">
              {shareFeedback === 'shared'
                ? 'Shared!'
                : shareFeedback === 'copied'
                ? 'Copied!'
                : 'Share App'}
            </span>
          </button>

          {/* Secret Key & Ad Units Config button */}
          <button
            onClick={onOpenAdUnits}
            className="p-1.5 sm:px-2.5 sm:py-1.5 bg-amber-900/60 hover:bg-amber-900 text-amber-100 hover:text-white rounded-xl border border-amber-600 transition text-xs font-semibold flex items-center gap-1 cursor-pointer"
            title="Secret Ad Units & Monetization Setup"
          >
            <Sparkles size={14} className="text-yellow-300" />
            <span className="hidden xl:inline">Ad Units Key</span>
          </button>
        </div>
      </div>
    </header>
  );
};
