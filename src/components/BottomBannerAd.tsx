import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, X, ChevronDown } from 'lucide-react';
import {
  getAdSenseConfig,
  loadAdSenseScript,
  pushAdSenseUnit,
} from '../services/adsenseService';
import {
  hideNativeBanner,
  isNativeAdMobPlatform,
  removeNativeBanner,
  resumeNativeBanner,
  showNativeBanner,
} from '../services/admobService';

interface BottomBannerAdProps {
  onWatchAd: () => void;
}

export const BottomBannerAd: React.FC<BottomBannerAdProps> = ({ onWatchAd }) => {
  const isNativeAndroid = isNativeAdMobPlatform();
  const [minimized, setMinimized] = useState(false);
  const [closed, setClosed] = useState(false);
  const [nativeBannerVisible, setNativeBannerVisible] = useState(false);
  const [adsenseConfig, setAdsenseConfig] = useState(() => getAdSenseConfig());
  const [adsenseReady, setAdsenseReady] = useState(false);
  const [adsenseUnfilled, setAdsenseUnfilled] = useState(false);
  const insRef = useRef<HTMLModElement | null>(null);

  useEffect(() => {
    const refresh = () => {
      setAdsenseConfig(getAdSenseConfig());
      setAdsenseUnfilled(false);
      setClosed(false);
      setMinimized(false);
    };
    window.addEventListener('csl-ads-updated', refresh);
    return () => window.removeEventListener('csl-ads-updated', refresh);
  }, []);

  // Native Android APK: show AdMob Adaptive Banner
  useEffect(() => {
    if (!isNativeAndroid) return;
    let active = true;

    showNativeBanner().then((shown) => {
      if (active) setNativeBannerVisible(shown);
    });

    return () => {
      active = false;
      removeNativeBanner().catch(() => {});
    };
  }, [isNativeAndroid]);

  // Web Browser / PWA: load Google AdSense banner
  useEffect(() => {
    if (isNativeAndroid || !adsenseConfig.enabled) {
      setAdsenseReady(false);
      setAdsenseUnfilled(false);
      return;
    }

    let cancelled = false;
    setAdsenseUnfilled(false);
    loadAdSenseScript(adsenseConfig.clientId).then((loaded) => {
      if (cancelled) return;
      if (!loaded) {
        setAdsenseReady(false);
        setAdsenseUnfilled(true);
        return;
      }
      setAdsenseReady(true);
      window.setTimeout(() => pushAdSenseUnit(), 50);
    });

    return () => {
      cancelled = true;
    };
  }, [isNativeAndroid, adsenseConfig.enabled, adsenseConfig.clientId, adsenseConfig.bannerSlotId]);

  useEffect(() => {
    const el = insRef.current;
    if (isNativeAndroid || !adsenseReady || !el) return;

    const checkStatus = () => {
      const status = el.getAttribute('data-ad-status');
      if (status === 'unfilled') {
        setAdsenseUnfilled(true);
      } else if (status === 'filled') {
        setAdsenseUnfilled(false);
      }
    };

    const observer = new MutationObserver(checkStatus);
    observer.observe(el, { attributes: true, attributeFilter: ['data-ad-status'] });
    const fallbackTimer = window.setTimeout(() => {
      const status = el.getAttribute('data-ad-status');
      if (!status || status === 'unfilled') {
        setAdsenseUnfilled(true);
      }
    }, 3000);

    return () => {
      observer.disconnect();
      window.clearTimeout(fallbackTimer);
    };
  }, [isNativeAndroid, adsenseReady, adsenseConfig.clientId, adsenseConfig.bannerSlotId]);

  const handleMinimize = () => {
    setMinimized(true);
    if (isNativeAndroid) {
      hideNativeBanner().catch(() => {});
    }
  };

  const handleExpand = () => {
    setMinimized(false);
    if (isNativeAndroid) {
      resumeNativeBanner().catch(() => {});
    }
  };

  const handleClose = () => {
    setClosed(true);
    if (isNativeAndroid) {
      removeNativeBanner().catch(() => {});
      setNativeBannerVisible(false);
    }
  };

  if (closed) return null;

  // On native Android when AdMob renders its own bottom overlay banner, keep clean bottom padding space
  if (isNativeAndroid && nativeBannerVisible && !minimized) {
    return <div className="h-[60px] shrink-0" aria-hidden="true" />;
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 z-20 pointer-events-none flex justify-center px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <div className="pointer-events-auto bg-stone-900/95 backdrop-blur-md text-white border-t sm:border border-amber-400/50 rounded-2xl shadow-xl max-w-2xl w-full p-2 sm:px-4 flex items-center justify-between gap-2 sm:gap-3">
        {!minimized ? (
          <>
            {!isNativeAndroid && adsenseConfig.enabled && adsenseReady && !adsenseUnfilled ? (
              <div className="flex-1 min-w-0 overflow-hidden rounded-xl bg-stone-800/80 min-h-[50px] flex items-center justify-center">
                <ins
                  ref={insRef}
                  className="adsbygoogle block w-full"
                  style={{ display: 'block', minHeight: '50px' }}
                  data-ad-client={adsenseConfig.clientId}
                  data-ad-slot={adsenseConfig.bannerSlotId}
                  data-ad-format="horizontal"
                  data-full-width-responsive="true"
                />
              </div>
            ) : (
              <div className="flex items-center gap-2.5 overflow-hidden">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
                <div className="truncate">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-300">
                    <span>FREE EDUCATION SUPPORT</span>
                    <span className="text-[9px] bg-emerald-900/90 text-emerald-200 px-1.5 py-0.2 rounded font-mono">
                      {isNativeAndroid ? 'ADMOB' : 'NON-PROFIT'}
                    </span>
                  </div>
                  <p className="text-xs text-stone-200 truncate">
                    Optional ads help keep Chat Sir Lax 100% free for Filipino pupils &amp; college students.
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                onClick={onWatchAd}
                className="bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs px-2.5 py-1 rounded-xl transition cursor-pointer flex items-center gap-1 shadow-xs"
              >
                <Sparkles size={12} />
                <span className="hidden sm:inline">Support App</span>
              </button>

              <button
                onClick={handleMinimize}
                className="text-stone-400 hover:text-white p-1 cursor-pointer"
                title="Minimize banner"
              >
                <ChevronDown size={15} />
              </button>

              <button
                onClick={handleClose}
                className="text-stone-400 hover:text-white p-1 cursor-pointer"
                title="Close banner"
              >
                <X size={15} />
              </button>
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between w-full text-xs">
            <span className="text-amber-300 font-bold flex items-center gap-1">
              <Sparkles size={13} /> Free Education Support Active
            </span>
            <button
              onClick={handleExpand}
              className="text-xs bg-stone-800 hover:bg-stone-700 text-stone-200 px-2 py-0.5 rounded cursor-pointer font-bold"
            >
              Expand
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
