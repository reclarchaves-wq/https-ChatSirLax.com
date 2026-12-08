import React, { useState, useEffect } from 'react';
import { CommunityStats } from '../types';
import { OFFICIAL_OWNER } from '../config/ownerConfig';
import { GovernanceDocTab } from './LegalGovernanceModal';
import {
  getAdMobConfig,
  hideNativeBannerAd,
  isNativeAdMobAvailable,
  isUsingGoogleTestAdMobIds,
  showNativeBannerAd,
} from '../services/admobService';
import {
  getAdSenseConfig,
  isValidAdSenseClientId,
  normalizeAdSenseClientId,
} from '../services/adsenseService';
import { getApiBaseUrl } from '../services/chatService';
import {
  getPlayStoreCleanMode,
  isBuildForcedCleanMode,
  setPlayStoreCleanMode as persistPlayStoreCleanMode,
} from '../services/storeComplianceService';
import confetti from 'canvas-confetti';
import {
  Key,
  PlayCircle,
  Coins,
  CheckCircle2,
  Eye,
  EyeOff,
  Save,
  ShieldCheck,
  Smartphone,
  Cpu,
  HeartHandshake,
  UtensilsCrossed,
  Globe,
  AlertTriangle,
  Copy,
  Check,
} from 'lucide-react';

interface AdUnitsTabProps {
  stats: CommunityStats;
  onWatchAdToFeed: () => void;
  onTestContinueChatAd?: () => void;
  onOpenGovernance?: (tab: GovernanceDocTab) => void;
  playStoreCleanMode?: boolean;
  onTogglePlayStoreCleanMode?: (enabled: boolean) => void;
}

export const AdUnitsTab: React.FC<AdUnitsTabProps> = ({
  stats,
  onWatchAdToFeed,
  onTestContinueChatAd,
  onOpenGovernance,
  playStoreCleanMode: cleanModeProp,
  onTogglePlayStoreCleanMode,
}) => {
  const initialConfig = getAdMobConfig();
  const initialAdSense = getAdSenseConfig();
  const [adMobEnabled, setAdMobEnabled] = useState(initialConfig.enabled);
  const [testMode, setTestMode] = useState(initialConfig.testMode);
  const [appId, setAppId] = useState(initialConfig.appId);
  const [bannerUnitId, setBannerUnitId] = useState(initialConfig.bannerUnitId);
  const [rewardedUnitId, setRewardedUnitId] = useState(initialConfig.rewardedUnitId);
  const [secretSponsorKey, setSecretSponsorKey] = useState(initialConfig.secretSponsorKey);
  const [adsenseClientId, setAdsenseClientId] = useState(initialAdSense.clientId);
  const [adsenseBannerSlot, setAdsenseBannerSlot] = useState(initialAdSense.bannerSlotId);
  const [localCleanMode, setLocalCleanMode] = useState<boolean>(() => getPlayStoreCleanMode());
  const cleanModeActive = cleanModeProp !== undefined ? cleanModeProp : localCleanMode;
  const cleanModeForcedByBuild = isBuildForcedCleanMode();

  const [showSecret, setShowSecret] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [serverAdSenseLive, setServerAdSenseLive] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'script' | 'adstxt' | null>(null);

  useEffect(() => {
    let active = true;
    const base = getApiBaseUrl();
    fetch(`${base}/api/health`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.adsenseConfigured) {
          setServerAdSenseLive(true);
          if (!adsenseClientId && typeof data.adsenseClientId === 'string') {
            setAdsenseClientId(data.adsenseClientId);
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const isNative = isNativeAdMobAvailable();
  const usingGoogleTestIds = isUsingGoogleTestAdMobIds({
    enabled: adMobEnabled,
    testMode,
    appId,
    bannerUnitId,
    rewardedUnitId,
    secretSponsorKey,
  });
  const normalizedAdSenseClient = normalizeAdSenseClientId(adsenseClientId);
  const adsensePublisherConfigured =
    adMobEnabled && isValidAdSenseClientId(adsenseClientId);
  const adsenseReadyToServe =
    adsensePublisherConfigured && adsenseBannerSlot.trim().length >= 6;

  const adsenseSnippet = normalizedAdSenseClient
    ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${normalizedAdSenseClient}" crossorigin="anonymous"></script>`
    : '';
  const adsTxtSnippet = normalizedAdSenseClient
    ? `google.com, ${normalizedAdSenseClient.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0`
    : '';

  const copyText = (kind: 'script' | 'adstxt', text: string) => {
    if (!text || typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopiedKey(kind);
      setTimeout(() => setCopiedKey(null), 2000);
    }).catch(() => {});
  };

  const notifyAdsUpdated = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('csl-ads-updated'));
    }
  };

  const handleToggleAdMob = async (nextEnabled: boolean) => {
    setAdMobEnabled(nextEnabled);
    localStorage.setItem('csl_admob_enabled', String(nextEnabled));
    notifyAdsUpdated();
    if (nextEnabled) {
      await showNativeBannerAd();
    } else {
      await hideNativeBannerAd();
    }
  };

  const handleToggleTestMode = (nextTest: boolean) => {
    setTestMode(nextTest);
    localStorage.setItem('csl_admob_test_mode', String(nextTest));
    notifyAdsUpdated();
  };

  const handleSaveKeys = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedAdSenseClient = normalizeAdSenseClientId(adsenseClientId) || adsenseClientId.trim();
    if (cleanedAdSenseClient !== adsenseClientId) {
      setAdsenseClientId(cleanedAdSenseClient);
    }
    localStorage.setItem('csl_admob_enabled', String(adMobEnabled));
    localStorage.setItem('csl_admob_test_mode', String(testMode));
    localStorage.setItem('csl_admob_app_id', appId.trim());
    localStorage.setItem('csl_admob_banner_id', bannerUnitId.trim());
    localStorage.setItem('csl_admob_rewarded_id', rewardedUnitId.trim());
    localStorage.setItem('csl_secret_sponsor_key', secretSponsorKey.trim());
    localStorage.setItem('csl_adsense_client_id', cleanedAdSenseClient);
    localStorage.setItem('csl_adsense_slot_id', adsenseBannerSlot.trim());
    notifyAdsUpdated();

    if (adMobEnabled) {
      await showNativeBannerAd();
    } else {
      await hideNativeBannerAd();
    }

    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);

    try {
      confetti({
        particleCount: 50,
        spread: 50,
        origin: { y: 0.7 },
        colors: ['#eab308', '#10b981', '#3b82f6'],
      });
    } catch (_) {}
  };

  return (
    <div className="max-w-5xl mx-auto py-4 px-3 sm:px-4 space-y-6">
      {/* Banner Hero */}
      <div className="bg-gradient-to-r from-amber-700 via-yellow-700 to-stone-900 rounded-3xl text-white p-6 sm:p-7 shadow-lg">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-white/20 uppercase tracking-wider">
              <Coins size={14} className="text-yellow-300" /> AdSense Web + AdMob APK Units
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                adMobEnabled ? 'bg-emerald-500 text-white' : 'bg-stone-700 text-stone-200'
              }`}
            >
              <Smartphone size={12} />
              {adMobEnabled
                ? isNative
                  ? usingGoogleTestIds
                    ? 'Android APK: Test AdMob Mode'
                    : 'Android APK: Live AdMob Active'
                  : adsenseReadyToServe
                  ? 'Web: AdSense Banner Armed'
                  : adsensePublisherConfigured
                  ? 'Web: AdSense Verification & Auto Ads Armed'
                  : 'Web: Sponsor Fallback (Add AdSense ID for Live Web Ads)'
                : 'Ads Paused'}
            </span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-black font-['Fredoka',sans-serif] tracking-tight">
            AdSense Web &amp; AdMob Units to Fund Gemini AI &amp; Student Meals
          </h2>
          <p className="mt-2 text-amber-100 text-xs sm:text-sm font-medium leading-relaxed">
            Chat Sir Lax stays <strong>100% free for every learner</strong>. Active Google AdSense web units
            and Android AdMob units sustain Gemini AI, creator effort, and student feeding &amp; school supplies automatically.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              onClick={onWatchAdToFeed}
              className="bg-yellow-400 hover:bg-yellow-300 text-stone-900 font-black text-xs sm:text-sm px-5 py-2.5 rounded-2xl shadow-md transition transform hover:scale-105 flex items-center gap-2 cursor-pointer"
            >
              <PlayCircle size={17} />
              <span>Test Rewarded Ad (8s) &rarr; Feed Student</span>
            </button>
            {onTestContinueChatAd && (
              <button
                type="button"
                onClick={onTestContinueChatAd}
                className="bg-white/15 hover:bg-white/25 text-white border border-white/30 font-black text-xs sm:text-sm px-4 py-2.5 rounded-2xl shadow-sm transition flex items-center gap-2 cursor-pointer"
              >
                <PlayCircle size={16} className="text-yellow-300" />
                <span>Test 2-Chat Ad Break (6s)</span>
              </button>
            )}
            <span className="text-xs text-amber-200">
              {stats.adSponsoredMeals.toLocaleString()} meals supported by ad units so far!
            </span>
          </div>
        </div>
      </div>

      {/* Activation Toggles */}
      <div className="bg-white rounded-3xl border border-amber-200 p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-base font-black text-stone-900 font-['Fredoka',sans-serif]">
            AdSense &amp; AdMob Unit Controls
          </h3>
          <p className="text-xs text-stone-600">
            Web visitors use Google AdSense (with Community Sponsor fallback); Android APK uses `@capacitor-community/admob`.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => handleToggleAdMob(!adMobEnabled)}
            className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
              adMobEnabled
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-stone-200 hover:bg-stone-300 text-stone-700'
            }`}
          >
            {adMobEnabled ? 'Ad Delivery: ACTIVATED' : 'Ad Delivery: PAUSED'}
          </button>
          <button
            type="button"
            onClick={() => handleToggleTestMode(!testMode)}
            className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
              testMode
                ? 'bg-sky-600 hover:bg-sky-700 text-white'
                : 'bg-amber-600 hover:bg-amber-700 text-white'
            }`}
          >
            {testMode ? 'AdMob Test Mode: ON' : 'Live Production Ad IDs: ON'}
          </button>
        </div>
      </div>

      {/* Play Store Clean Mode Toggle (Non-Commercial Social Service Build Compliance) */}
      <div
        className={`rounded-3xl border-2 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
          cleanModeActive
            ? 'bg-emerald-50 border-emerald-300'
            : 'bg-white border-stone-200'
        }`}
      >
        <div className="space-y-1 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck size={17} className={cleanModeActive ? 'text-emerald-700' : 'text-amber-600'} />
            <h3 className="text-base font-black text-stone-900 font-['Fredoka',sans-serif]">
              Play Store Clean Mode (Social Service Store Compliance)
            </h3>
            <span
              className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                cleanModeActive ? 'bg-emerald-600 text-white' : 'bg-stone-200 text-stone-700'
              }`}
            >
              {cleanModeActive ? 'Store-Clean ON' : 'Full Web Mode'}
            </span>
          </div>
          <p className="text-xs text-stone-600 leading-relaxed">
            Hides the floating <strong>Piso Donate Box</strong>, all in-app <strong>Sponsor / Donation checkouts</strong>,
            and external <strong>.apk sideload</strong> prompts so store builds strictly present Chat Sir Lax as a{' '}
            <strong>non-commercial community social service &amp; free educational app</strong> (with AdMob active).
            For permanent `.aab` store builds, set <code className="bg-white/80 px-1 rounded">VITE_PLAY_STORE_CLEAN_MODE=true</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={cleanModeForcedByBuild}
            onClick={() => {
              const next = !cleanModeActive;
              setLocalCleanMode(next);
              persistPlayStoreCleanMode(next);
              if (onTogglePlayStoreCleanMode) {
                onTogglePlayStoreCleanMode(next);
              }
            }}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed ${
              cleanModeActive
                ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm'
                : 'bg-stone-900 hover:bg-stone-800 text-white shadow-sm'
            }`}
          >
            {cleanModeForcedByBuild
              ? 'Locked ON by Build Flag'
              : cleanModeActive
              ? 'Play Store Clean Mode: ON'
              : 'Enable Play Store Clean Mode'}
          </button>
          {onOpenGovernance && (
            <button
              type="button"
              onClick={() => onOpenGovernance('owner')}
              className="px-3 py-2.5 rounded-xl text-xs font-bold bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 transition cursor-pointer"
            >
              Social Service Declaration
            </button>
          )}
        </div>
      </div>

      {/* Live Ad Delivery Diagnostics (Web AdSense vs Android AdMob) */}
      <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-base font-black text-stone-900 font-['Fredoka',sans-serif]">
            Google AdSense Publishing &amp; Live Ad Checklist
          </h3>
          <span className="text-[11px] font-bold text-stone-500">
            Running on: {isNative ? 'Android Native App (APK)' : 'Web Browser'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div
            className={`rounded-2xl border p-4 space-y-1.5 ${
              adsensePublisherConfigured
                ? 'bg-emerald-50 border-emerald-200'
                : 'bg-amber-50 border-amber-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-stone-900">
                <Globe size={15} className="text-amber-600" />
                Web Browser Ads (Google AdSense)
              </span>
              <span
                className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                  adsenseReadyToServe
                    ? 'bg-emerald-600 text-white'
                    : adsensePublisherConfigured
                    ? 'bg-sky-600 text-white'
                    : 'bg-amber-600 text-white'
                }`}
              >
                {adsenseReadyToServe
                  ? 'BANNER + VERIFIED'
                  : adsensePublisherConfigured
                  ? 'READY FOR REVIEW'
                  : 'NEEDS ADSENSE ID'}
              </span>
            </div>
            <p className="text-xs text-stone-700 leading-relaxed">
              {adsenseReadyToServe
                ? 'Google AdSense Publisher ID and Banner Slot are active. Live ads fill automatically once your domain is approved inside adsense.google.com.'
                : adsensePublisherConfigured
                ? 'Publisher ID (ca-pub-...) is loaded for AdSense site verification and Auto Ads. Add a Banner Slot ID below once AdSense approves your site.'
                : 'Add your Google AdSense Client ID (ca-pub-...) below or in Secrets (ADSENSE_PUBLISHER_ID / VITE_ADSENSE_CLIENT_ID) to verify the site and start AdSense publishing.'}
            </p>
          </div>

          <div
            className={`rounded-2xl border p-4 space-y-1.5 ${
              !usingGoogleTestIds
                ? 'bg-emerald-50 border-emerald-200'
                : 'bg-sky-50 border-sky-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-stone-900">
                <Smartphone size={15} className="text-sky-600" />
                Android APK Ads (Google AdMob)
              </span>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full ${
                  !usingGoogleTestIds
                    ? 'bg-emerald-600 text-white'
                    : 'bg-sky-700 text-white'
                }`}
              >
                {usingGoogleTestIds ? (
                  <>
                    <AlertTriangle size={10} /> GOOGLE TEST IDS
                  </>
                ) : (
                  'LIVE ADMOB IDS'
                )}
              </span>
            </div>
            <p className="text-xs text-stone-700 leading-relaxed">
              {usingGoogleTestIds
                ? 'Currently using Google sample test AdMob IDs (ca-app-pub-3940256099942544...) for safe testing—sample ads do not generate revenue. Replace them with your real AdMob IDs and switch off Test Mode before building the release APK.'
                : 'Production AdMob Unit IDs are saved for native Android APK builds (@capacitor-community/admob).'}
            </p>
          </div>
        </div>

        {/* AdSense Publishing Technical Checklist */}
        <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 space-y-2.5 text-xs">
          <div className="font-black text-stone-900">
            How to Publish on Google AdSense (adsense.google.com):
          </div>
          <ol className="list-decimal pl-4 space-y-1.5 text-stone-700">
            <li>
              <strong>Set Publisher Secret for Crawler Verification:</strong> Add{' '}
              <code className="bg-white px-1.5 py-0.5 rounded border border-stone-200">ADSENSE_PUBLISHER_ID</code>{' '}
              (or <code className="bg-white px-1.5 py-0.5 rounded border border-stone-200">VITE_ADSENSE_CLIENT_ID</code>) with your{' '}
              <code className="bg-white px-1.5 py-0.5 rounded border border-stone-200">ca-pub-...</code> ID in Secrets so both the HTML{' '}
              <code>&lt;head&gt;</code> tag and{' '}
              <code className="bg-white px-1.5 py-0.5 rounded border border-stone-200">/ads.txt</code>{' '}
              are served automatically (
              <span className={serverAdSenseLive ? 'text-emerald-700 font-bold' : 'text-amber-700 font-bold'}>
                {serverAdSenseLive ? 'Server /ads.txt is LIVE' : 'Server /ads.txt waiting for Secret'}
              </span>
              ).
            </li>
            <li>
              <strong>Use a Custom Domain You Own for AdSense (or AdMob for APK):</strong> Google AdSense blocks shared host URLs like <code>*.run.app</code> or <code>*.vercel.app</code> (&ldquo;URL contains restricted domain&rdquo;). To publish web AdSense ads, connect a custom domain you own (e.g. <code>chatsirlax.org</code>) to your hosting—our{' '}
              {onOpenGovernance ? (
                <button
                  type="button"
                  onClick={() => onOpenGovernance('privacy')}
                  className="text-amber-700 underline font-bold cursor-pointer"
                >
                  Privacy Policy &amp; AdSense Cookie Notice
                </button>
              ) : (
                'Privacy Policy & AdSense Cookie Notice'
              )}{' '}
              and <code>/robots.txt</code> are ready automatically. For zero-domain live ads, use <strong>Google AdMob</strong> inside the Android APK build.
            </li>
            <li>
              <strong>Turn On Auto Ads or Paste Banner Slot ID:</strong> Once you paste your <code>ca-pub-...</code> ID below and save, AdSense verification + Auto Ads activate right away; paste your Display Ad Slot ID once approved.
            </li>
          </ol>

          {normalizedAdSenseClient && (
            <div className="pt-2 border-t border-stone-200 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => copyText('script', adsenseSnippet)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-stone-100 border border-stone-200 text-stone-800 font-bold transition cursor-pointer"
              >
                {copiedKey === 'script' ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                <span>{copiedKey === 'script' ? 'Copied <head> Script!' : 'Copy AdSense <head> Snippet'}</span>
              </button>
              <button
                type="button"
                onClick={() => copyText('adstxt', adsTxtSnippet)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-stone-100 border border-stone-200 text-stone-800 font-bold transition cursor-pointer"
              >
                {copiedKey === 'adstxt' ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                <span>{copiedKey === 'adstxt' ? 'Copied ads.txt line!' : 'Copy ads.txt Line'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Rightful Owner Governance Strip */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-stone-900 text-amber-400 flex items-center justify-center shrink-0">
            <ShieldCheck size={20} />
          </div>
          <div className="text-xs text-stone-700 space-y-0.5">
            <div className="font-black text-stone-900">
              Authorized Ad &amp; Sponsorship Steward: {OFFICIAL_OWNER.fullName} ({OFFICIAL_OWNER.email})
            </div>
            <p>{OFFICIAL_OWNER.policies.conflictOfInterest}</p>
          </div>
        </div>
        {onOpenGovernance && (
          <button
            type="button"
            onClick={() => onOpenGovernance('owner')}
            className="shrink-0 px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition cursor-pointer"
          >
            Owner &amp; Governance
          </button>
        )}
      </div>

      {/* Secret Key & Ad Units Config Form */}
      <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-7 shadow-xs">
        <div className="flex items-center justify-between mb-4 border-b border-stone-100 pb-3">
          <div>
            <h3 className="text-lg sm:text-xl font-black text-stone-900 font-['Fredoka',sans-serif] flex items-center gap-2">
              <Key size={20} className="text-amber-500" />
              AdMob App ID, Banner &amp; Rewarded Ad Units
            </h3>
            <p className="text-xs text-stone-500">
              Replace the default Google test IDs with your live AdMob App &amp; Unit IDs when ready for store release.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSecret(!showSecret)}
            className="flex items-center gap-1.5 text-xs text-stone-600 hover:text-stone-900 bg-stone-100 px-3 py-1.5 rounded-xl font-bold transition cursor-pointer"
          >
            {showSecret ? <EyeOff size={14} /> : <Eye size={14} />}
            <span>{showSecret ? 'Hide IDs' : 'Reveal IDs'}</span>
          </button>
        </div>

        {savedSuccess && (
          <div className="mb-4 bg-emerald-50 border border-emerald-200 text-emerald-800 p-3 rounded-2xl text-xs font-bold flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-600" />
            <span>AdSense, AdMob &amp; Sponsor Configuration saved and synced!</span>
          </div>
        )}

        <form onSubmit={handleSaveKeys} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-3 border-b border-stone-100">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Google AdSense Client ID (Web Browser Ads)
              </label>
              <input
                type={showSecret ? 'text' : 'password'}
                value={adsenseClientId}
                onChange={(e) => setAdsenseClientId(e.target.value)}
                placeholder="ca-pub-XXXXXXXXXXXXXXXX"
                className="w-full text-xs sm:text-sm font-mono bg-amber-50/50 border border-amber-200 rounded-xl px-3 py-2 text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <span className="text-[10px] text-stone-400">
                Or set VITE_ADSENSE_CLIENT_ID in Secrets (/ads.txt uses this automatically)
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Google AdSense Web Banner Slot ID
              </label>
              <input
                type={showSecret ? 'text' : 'password'}
                value={adsenseBannerSlot}
                onChange={(e) => setAdsenseBannerSlot(e.target.value)}
                placeholder="1234567890"
                className="w-full text-xs sm:text-sm font-mono bg-amber-50/50 border border-amber-200 rounded-xl px-3 py-2 text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <span className="text-[10px] text-stone-400">
                Or set VITE_ADSENSE_SLOT_ID in Secrets for shared web visitors
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                AdMob App ID (Android APK)
              </label>
              <input
                type={showSecret ? 'text' : 'password'}
                value={appId}
                onChange={(e) => setAppId(e.target.value)}
                placeholder="ca-app-pub-XXXXXXXXXXXXXXXX~XXXXXXXXXX"
                className="w-full text-xs sm:text-sm font-mono bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <span className="text-[10px] text-stone-400">Also set in android strings.xml (admob_app_id)</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Secret NGO / Community Sponsor Key
              </label>
              <input
                type={showSecret ? 'text' : 'password'}
                value={secretSponsorKey}
                onChange={(e) => setSecretSponsorKey(e.target.value)}
                placeholder="YOUR_SECRET_SPONSOR_KEY"
                className="w-full text-xs sm:text-sm font-mono bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <span className="text-[10px] text-stone-400">Enables verified community sponsor matching</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Bottom Adaptive Banner Unit ID
              </label>
              <input
                type={showSecret ? 'text' : 'password'}
                value={bannerUnitId}
                onChange={(e) => setBannerUnitId(e.target.value)}
                placeholder="ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX"
                className="w-full text-xs sm:text-sm font-mono bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <span className="text-[10px] text-stone-400">Shown cleanly at bottom of screen</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Rewarded Video Ad Unit ID (Watch to Feed)
              </label>
              <input
                type={showSecret ? 'text' : 'password'}
                value={rewardedUnitId}
                onChange={(e) => setRewardedUnitId(e.target.value)}
                placeholder="ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX"
                className="w-full text-xs sm:text-sm font-mono bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <span className="text-[10px] text-stone-400">Optional video that credits student support &amp; Gemini</span>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-stone-500">
              Web browsers use Google AdSense (or Community Sponsor fallback); Android APK uses Google AdMob.
            </span>
            <button
              type="submit"
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs sm:text-sm px-4 py-2 rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <Save size={15} />
              <span>Save AdSense &amp; AdMob Configuration</span>
            </button>
          </div>
        </form>
      </div>

      {/* How Ad Units Support Students & Gemini AI (percentages kept private off-screen) */}
      <div className="bg-stone-50 rounded-3xl border border-stone-200 p-6 sm:p-7">
        <h3 className="text-lg font-black text-stone-900 font-['Fredoka',sans-serif] mb-2">
          How AdMob &amp; Sponsor Ads Sustain Chat Sir Lax
        </h3>
        <p className="text-xs text-stone-600 mb-4 leading-relaxed">
          Every ad impression and rewarded view helps keep free homework tutoring online while funding student aid:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-rose-200">
            <div className="flex items-center justify-between">
              <span className="text-base font-black text-rose-600 font-['Fredoka',sans-serif]">Students</span>
              <UtensilsCrossed size={20} className="text-rose-500" />
            </div>
            <div className="font-bold text-stone-900 text-sm mt-1">
              Student Food, School Supplies &amp; Aid
            </div>
            <p className="text-xs text-stone-500 mt-1">
              Hot meals, notebooks, pencils, and outreach support for indigent learners.
            </p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-amber-200">
            <div className="flex items-center justify-between">
              <span className="text-base font-black text-amber-600 font-['Fredoka',sans-serif]">Continuity</span>
              <HeartHandshake size={20} className="text-amber-500" />
            </div>
            <div className="font-bold text-stone-900 text-sm mt-1">
              Creator Effort &amp; App Maintenance
            </div>
            <p className="text-xs text-stone-500 mt-1">
              Supports ongoing building, updates, and daily stewardship of Chat Sir Lax.
            </p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-emerald-200">
            <div className="flex items-center justify-between">
              <span className="text-base font-black text-emerald-600 font-['Fredoka',sans-serif]">AI Power</span>
              <Cpu size={20} className="text-emerald-600" />
            </div>
            <div className="font-bold text-stone-900 text-sm mt-1">
              Gemini AI Always-Awake Fund
            </div>
            <p className="text-xs text-stone-500 mt-1">
              Keeps Gemini AI servers active, fast, and responsive for free student conversations.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
