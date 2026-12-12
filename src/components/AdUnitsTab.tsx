import React from 'react';
import { CommunityStats } from '../types';
import { OFFICIAL_OWNER } from '../config/ownerConfig';
import { GovernanceDocTab } from './LegalGovernanceModal';
import { getNativeAdMobConfig } from '../services/admobService';
import {
  PlayCircle,
  ShieldCheck,
  Smartphone,
  Cpu,
  HeartHandshake,
  BookOpen,
  Sparkles,
  Lock,
  Mail,
} from 'lucide-react';

interface AdUnitsTabProps {
  stats: CommunityStats;
  onWatchAdToFeed: () => void;
  onTestContinueChatAd?: () => void;
  onOpenGovernance?: (tab: GovernanceDocTab) => void;
}

export const AdUnitsTab: React.FC<AdUnitsTabProps> = ({
  stats,
  onWatchAdToFeed,
  onTestContinueChatAd,
  onOpenGovernance,
}) => {
  const admobCfg = getNativeAdMobConfig();

  return (
    <div className="max-w-5xl mx-auto py-4 px-3 sm:px-4 space-y-6">
      {/* Hero */}
      <div className="bg-gradient-to-r from-amber-700 via-yellow-700 to-stone-900 rounded-3xl text-white p-6 sm:p-7 shadow-lg">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-white/20 uppercase tracking-wider">
              <HeartHandshake size={14} className="text-yellow-300" /> Non-Profit &bull; Free Forever
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-600 text-white">
              <Smartphone size={12} />
              {admobCfg.isNativeAndroid
                ? admobCfg.usingTestBanner && admobCfg.usingTestRewarded
                  ? 'Android AdMob SDK Wired (Test Units)'
                  : 'Android AdMob SDK Active (Production)'
                : 'Web AdSense + Android AdMob Ready'}
            </span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-black font-['Fredoka',sans-serif] tracking-tight">
            How Chat Sir Lax Stays 100% Free for All Students
          </h2>
          <p className="mt-2 text-amber-100 text-xs sm:text-sm font-medium leading-relaxed">
            Chat Sir Lax is a <strong>non-commercial community social service</strong>. There are zero tuition fees,
            zero paid subscriptions, and zero in-app donations. Optional Google ads help cover AI tutoring server
            hosting costs so underserved learners can study freely anytime.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              onClick={onWatchAdToFeed}
              className="bg-yellow-400 hover:bg-yellow-300 text-stone-900 font-black text-xs sm:text-sm px-5 py-2.5 rounded-2xl shadow-md transition transform hover:scale-105 flex items-center gap-2 cursor-pointer"
            >
              <PlayCircle size={17} />
              <span>Watch Support Ad &rarr; Support Free AI</span>
            </button>
            {onTestContinueChatAd && (
              <button
                type="button"
                onClick={onTestContinueChatAd}
                className="bg-white/15 hover:bg-white/25 text-white border border-white/30 font-black text-xs sm:text-sm px-4 py-2.5 rounded-2xl shadow-sm transition flex items-center gap-2 cursor-pointer"
              >
                <Sparkles size={16} className="text-yellow-300" />
                <span>Unlock Extra AI Chat Turns</span>
              </button>
            )}
            <span className="text-xs text-amber-200">
              {stats.adSponsoredMeals.toLocaleString()} community ad views recorded!
            </span>
          </div>
        </div>
      </div>

      {/* Sustainability Pillars */}
      <div className="bg-stone-50 rounded-3xl border border-stone-200 p-6 sm:p-7">
        <h3 className="text-lg font-black text-stone-900 font-['Fredoka',sans-serif] mb-2">
          Non-Profit Educational Social Service Model
        </h3>
        <p className="text-xs text-stone-600 mb-4 leading-relaxed">
          Every feature in Chat Sir Lax is built for pupils, parents, and working college youth without paywalls:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-emerald-200">
            <div className="flex items-center justify-between">
              <span className="text-base font-black text-emerald-700 font-['Fredoka',sans-serif]">Zero Cost</span>
              <BookOpen size={20} className="text-emerald-600" />
            </div>
            <div className="font-bold text-stone-900 text-sm mt-1">
              100% Free Tutoring &amp; Offline Packs
            </div>
            <p className="text-xs text-stone-500 mt-1">
              All grade levels, voice reading, study packs, and DIY guides are free with zero paid upgrades.
            </p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-amber-200">
            <div className="flex items-center justify-between">
              <span className="text-base font-black text-amber-700 font-['Fredoka',sans-serif]">AI Hosting</span>
              <Cpu size={20} className="text-amber-600" />
            </div>
            <div className="font-bold text-stone-900 text-sm mt-1">
              Keeps AI Tutor Online 24/7
            </div>
            <p className="text-xs text-stone-500 mt-1">
              Non-intrusive Google AdSense placements help pay cloud hosting and AI API costs.
            </p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-rose-200">
            <div className="flex items-center justify-between">
              <span className="text-base font-black text-rose-700 font-['Fredoka',sans-serif]">No Checkouts</span>
              <ShieldCheck size={20} className="text-rose-600" />
            </div>
            <div className="font-bold text-stone-900 text-sm mt-1">
              Zero In-App Donations or Purchases
            </div>
            <p className="text-xs text-stone-500 mt-1">
              No payment forms, wallets, or cash fundraising prompts exist anywhere inside the app.
            </p>
          </div>
        </div>
      </div>

      {/* Founder & Privacy Bar */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-stone-900 text-amber-400 flex items-center justify-center shrink-0">
            <ShieldCheck size={20} />
          </div>
          <div className="text-xs text-stone-700 space-y-1">
            <div className="font-black text-stone-900">
              Founder &amp; Non-Profit Steward: {OFFICIAL_OWNER.fullName}
            </div>
            <p>{OFFICIAL_OWNER.policies.conflictOfInterest}</p>
            <a
              href={`mailto:${OFFICIAL_OWNER.email}?subject=Chat%20Sir%20Lax%20-%20Support%20or%20Inquiry`}
              className="inline-flex items-center gap-1 text-amber-800 font-bold underline"
            >
              <Mail size={12} /> {OFFICIAL_OWNER.email}
            </a>
          </div>
        </div>
        {onOpenGovernance && (
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenGovernance('owner')}
              className="px-3 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition cursor-pointer"
            >
              Non-Profit Charter
            </button>
            <button
              type="button"
              onClick={() => onOpenGovernance('privacy')}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-stone-100 text-stone-900 border border-stone-300 text-xs font-bold transition cursor-pointer"
            >
              <Lock size={12} className="text-emerald-600" /> Privacy Policy
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
