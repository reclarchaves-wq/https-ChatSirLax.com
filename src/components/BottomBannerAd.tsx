import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, X, ChevronDown, UtensilsCrossed } from 'lucide-react';
import { isNativeAdMobAvailable } from '../services/admobService';
import {
  getAdSenseConfig,
  loadAdSenseScript,
  pushAdSenseUnit,
} from '../services/adsenseService';

interface BottomBannerAdProps {
  onWatchAd: () => void;
}

export const BottomBannerAd: React.FC<BottomBannerAdProps> = ({ onWatchAd }) => {
  const [minimized, setMinimized] = useState(false);
  const [closed, setClosed] = useState(false);
  const [adsenseConfig, setAdsenseConfig] = useState(() => getAdSenseConfig());
  const [adsenseReady, setAdsenseReady] = useState(false);
  const [adsenseUnfilled, setAdsenseUnfilled] = useState(false);
  const insRef = useRef<HTMLModElement | null>(null);

  const isNative = isNativeAdMobAvailable();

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

  useEffect(() => {
    if (isNative || !adsenseConfig.enabled) {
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
  }, [isNative, adsenseConfig.enabled, adsenseConfig.clientId, adsenseConfig.bannerSlotId]);

  useEffect(() => {
    const el = insRef.current;
    if (!adsenseReady || !el) return;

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
  }, [adsenseReady, adsenseConfig.clientId, adsenseConfig.bannerSlotId]);

  if (closed) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-20 pointer-events-none flex justify-center px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <div className="pointer-events-auto bg-stone-900/95 backdrop-blur-md text-white border-t sm:border border-amber-400/50 rounded-2xl shadow-xl max-w-2xl w-full p-2 sm:px-4 flex items-center justify-between gap-2 sm:gap-3">
        {!minimized ? (
          <>
            {!isNative && adsenseConfig.enabled && adsenseReady && !adsenseUnfilled ? (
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
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0"></span>
                <div className="truncate">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-300">
                    <span>ADMOB + COMMUNITY SPONSOR UNIT</span>
                    <span className="text-[9px] bg-emerald-900/90 text-emerald-200 px-1.5 py-0.2 rounded font-mono">
                      ACTIVE
                    </span>
                  </div>
                  <p className="text-xs text-stone-200 truncate">
                    Helps keep Chat Sir Lax online &amp; supports Filipino student food and school supplies.
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                onClick={onWatchAd}
                className="bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs px-2.5 py-1 rounded-xl transition cursor-pointer flex items-center gap-1 shadow-xs"
              >
                <UtensilsCrossed size={12} />
                <span className="hidden sm:inline">Feed Student</span>
              </button>

              <button
                onClick={() => setMinimized(true)}
                className="text-stone-400 hover:text-white p-1 cursor-pointer"
                title="Minimize banner"
              >
                <ChevronDown size={15} />
              </button>

              <button
                onClick={() => setClosed(true)}
                className="text-stone-400 hover:text-white p-1 cursor-pointer"
                title="Close ad"
              >
                <X size={15} />
              </button>
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between w-full text-xs">
            <span className="text-amber-300 font-bold flex items-center gap-1">
              <Sparkles size={13} /> Sponsor Ad Active (Supports Feeding Program)
            </span>
            <button
              onClick={() => setMinimized(false)}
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
