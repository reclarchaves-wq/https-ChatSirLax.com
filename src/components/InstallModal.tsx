import React, { useState, useEffect } from 'react';
import { SIR_LAX_AVATAR } from '../data/mockData';
import confetti from 'canvas-confetti';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  Check,
  Smartphone,
  WifiOff,
  Volume2,
  X,
  Share2,
  Laptop,
  CheckCircle2,
  Download,
} from 'lucide-react';

interface InstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InstallModal: React.FC<InstallModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const directApkUrl = (import.meta.env.VITE_ANDROID_APK_URL || '').trim();
  const [isCopied, setIsCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'android' | 'ios' | 'pc'>(() =>
    isIOS ? 'ios' : 'android'
  );
  const [installSuccess, setInstallSuccess] = useState(false);

  useEffect(() => {
    if (isIOS) {
      setActiveTab('ios');
    }
  }, [isIOS]);

  if (!isOpen) return null;

  const handleNativeInstall = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        setInstallSuccess(true);
        try {
          confetti({
            particleCount: 80,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#f59e0b', '#10b981', '#3b82f6'],
          });
        } catch (_) {}
      }
    } else {
      setActiveTab(isIOS ? 'ios' : 'android');
    }
  };

  const copyShareLink = async () => {
    const url = window.location.origin;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Chat Sir Lax - Free AI Tutor',
          text: 'Free AI tutor and offline study packs for Filipino students!',
          url,
        });
        return;
      } catch {
        // user dismissed share sheet; fall back to copying link
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-stone-200 animate-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-500 via-amber-600 to-yellow-600 p-4 sm:p-5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl overflow-hidden border-2 border-white shadow bg-white shrink-0">
              <img src={SIR_LAX_AVATAR} alt="Chat Sir Lax Icon" className="w-full h-full object-cover" />
            </div>
            <div>
              <h3 className="font-black text-lg font-['Fredoka',sans-serif]">Add Chat Sir Lax to Home Screen</h3>
              <p className="text-xs text-amber-100">Quick Browser Shortcut &bull; Works Offline &bull; Free</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer transition shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          <div className="bg-amber-50 rounded-2xl p-4 border border-amber-200 text-center space-y-2">
            <h4 className="font-black text-base text-stone-900 font-['Fredoka',sans-serif]">
              Save Quick Study Access on Your Device
            </h4>
            <p className="text-xs text-stone-600">
              Pin Chat Sir Lax to your browser home screen for instant offline study pack access.
            </p>

            <div className="flex flex-col sm:flex-row gap-2 pt-1 justify-center">
              {!isInstalled && (
                <button
                  onClick={handleNativeInstall}
                  className="w-full sm:w-auto flex-1 py-3 px-4 bg-amber-500 hover:bg-amber-600 text-stone-950 font-black rounded-xl text-xs sm:text-sm transition transform hover:scale-102 flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <Smartphone size={17} />
                  <span>
                    {isInstallable
                      ? 'Add to Home Screen'
                      : isIOS
                      ? 'How to Add on iPhone'
                      : 'How to Add on Android'}
                  </span>
                </button>
              )}

              <button
                onClick={copyShareLink}
                className="py-3 px-3 bg-white hover:bg-stone-50 border border-stone-200 text-stone-800 font-bold rounded-xl text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                title="Share Chat Sir Lax app"
              >
                {isCopied ? <Check size={15} className="text-emerald-600" /> : <Share2 size={15} />}
                <span>{isCopied ? 'Shared / Copied!' : 'Share App'}</span>
              </button>
            </div>

            {(installSuccess || isInstalled) && (
              <div className="text-xs font-bold text-emerald-800 bg-emerald-100 p-2 rounded-xl flex items-center justify-center gap-1.5">
                <CheckCircle2 size={15} className="text-emerald-600" />
                <span>
                  {installSuccess
                    ? 'Shortcut added to your home screen!'
                    : 'Running in standalone app mode!'}
                </span>
              </div>
            )}

            {directApkUrl && (
              <div className="pt-2 border-t border-amber-200/80 space-y-1.5 text-left">
                <a
                  href={directApkUrl}
                  download="ChatSirLax.apk"
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-xs sm:text-sm transition flex items-center justify-center gap-2 shadow-xs"
                >
                  <Download size={16} />
                  <span>Download Android APK Directly (No Play Store)</span>
                </a>
                <p className="text-[11px] text-stone-600 leading-snug text-center">
                  Tap the downloaded <strong>ChatSirLax.apk</strong> file and allow &ldquo;Install unknown apps&rdquo; in Android Settings if prompted.
                </p>
              </div>
            )}
          </div>

          {/* Browser Device Tabs */}
          <div>
            <div className="grid grid-cols-3 gap-1 border-b border-stone-200 pb-2">
              <button
                onClick={() => setActiveTab('android')}
                className={`py-1.5 px-1 rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                  activeTab === 'android'
                    ? 'bg-stone-900 text-white'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <Smartphone size={13} />
                <span>Android Chrome</span>
              </button>

              <button
                onClick={() => setActiveTab('ios')}
                className={`py-1.5 px-1 rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                  activeTab === 'ios'
                    ? 'bg-stone-900 text-white'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <Share2 size={13} />
                <span>iPhone</span>
              </button>

              <button
                onClick={() => setActiveTab('pc')}
                className={`py-1.5 px-1 rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                  activeTab === 'pc'
                    ? 'bg-stone-900 text-white'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <Laptop size={13} />
                <span>Laptop</span>
              </button>
            </div>

            <div className="mt-3 bg-stone-50 rounded-2xl p-3.5 border border-stone-200 text-xs text-stone-700 space-y-2.5">
              {activeTab === 'android' && (
                <>
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-amber-500 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">1</span>
                    <span>Open this page in <strong>Google Chrome</strong> on your Android phone.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-amber-500 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">2</span>
                    <span>Tap the <strong>three dots (⋮)</strong> at the top right corner of Chrome.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-amber-500 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">3</span>
                    <span>Select <strong>&ldquo;Add to Home screen&rdquo;</strong>.</span>
                  </div>
                </>
              )}

              {activeTab === 'ios' && (
                <>
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-sky-500 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">1</span>
                    <span>Open this website in <strong>Safari</strong> on your iPhone or iPad.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-sky-500 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">2</span>
                    <span>Tap the <strong>Share button (square with arrow pointing up ⬆)</strong> at the bottom bar.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-sky-500 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">3</span>
                    <span>Scroll down and tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>.</span>
                  </div>
                </>
              )}

              {activeTab === 'pc' && (
                <>
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-500 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">1</span>
                    <span>Open in <strong>Google Chrome</strong> or <strong>Microsoft Edge</strong>.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-500 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">2</span>
                    <span>Click the <strong>Install icon</strong> on the right side of the address bar.</span>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="space-y-2 text-xs text-stone-700">
            <div className="flex items-center gap-2 bg-stone-50 p-2.5 rounded-xl border border-stone-100">
              <Smartphone size={16} className="text-amber-600 shrink-0" />
              <span><strong>Lightweight:</strong> Runs smoothly on budget Android phones.</span>
            </div>

            <div className="flex items-center gap-2 bg-stone-50 p-2.5 rounded-xl border border-stone-100">
              <WifiOff size={16} className="text-sky-600 shrink-0" />
              <span><strong>Offline Study Engine:</strong> Download study modules once, then review offline.</span>
            </div>

            <div className="flex items-center gap-2 bg-stone-50 p-2.5 rounded-xl border border-stone-100">
              <Volume2 size={16} className="text-rose-600 shrink-0" />
              <span><strong>Hands-Free Voice:</strong> Pupils can speak homework questions directly into the mic.</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 bg-stone-50 border-t border-stone-200 flex items-center justify-between text-xs shrink-0">
          <span className="font-bold text-stone-600">
            &ldquo;EDUCATION IS THE KEY FOR CHANGE!&rdquo; 🇵🇭
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-stone-900 text-white font-bold hover:bg-stone-800 transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
