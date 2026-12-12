import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import {
  AdMob,
  AdmobConsentStatus,
  BannerAdPosition,
  BannerAdSize,
  MaxAdContentRating,
  RewardAdPluginEvents,
} from '@capacitor-community/admob';

// Official Google AdMob Android sample ad unit IDs (used safely when production unit IDs are not set yet)
const ANDROID_TEST_BANNER_ID = 'ca-app-pub-3940256099942544/6300978111';
const ANDROID_TEST_REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917';

const AD_UNIT_RE = /^ca-app-pub-\d{10,20}\/\d{6,20}$/;

function normalizeAdUnitId(raw?: string): string {
  const trimmed = (raw || '').trim();
  return AD_UNIT_RE.test(trimmed) ? trimmed : '';
}

export interface NativeAdMobConfig {
  isNativeAndroid: boolean;
  bannerAdId: string;
  rewardedAdId: string;
  usingTestBanner: boolean;
  usingTestRewarded: boolean;
}

export function isNativeAdMobPlatform(): boolean {
  if (typeof window === 'undefined') return false;
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function getNativeAdMobConfig(): NativeAdMobConfig {
  const customBanner = normalizeAdUnitId(import.meta.env.VITE_ADMOB_BANNER_ID);
  const customRewarded = normalizeAdUnitId(import.meta.env.VITE_ADMOB_REWARDED_ID);

  return {
    isNativeAndroid: isNativeAdMobPlatform(),
    bannerAdId: customBanner || ANDROID_TEST_BANNER_ID,
    rewardedAdId: customRewarded || ANDROID_TEST_REWARDED_ID,
    usingTestBanner: !customBanner,
    usingTestRewarded: !customRewarded,
  };
}

let initPromise: Promise<boolean> | null = null;
let admobInitialized = false;

export async function initializeNativeAdMob(): Promise<boolean> {
  if (!isNativeAdMobPlatform()) return false;
  if (admobInitialized) return true;
  if (initPromise) return initPromise;

  const cfg = getNativeAdMobConfig();
  const usingAnyTestUnit = cfg.usingTestBanner || cfg.usingTestRewarded;

  initPromise = (async () => {
    try {
      try {
        let consentInfo = await AdMob.requestConsentInfo();
        if (
          consentInfo.isConsentFormAvailable &&
          consentInfo.status === AdmobConsentStatus.REQUIRED
        ) {
          consentInfo = await AdMob.showConsentForm();
        }
        if (consentInfo.canRequestAds === false) {
          return false;
        }
      } catch {
        // Proceed with standard non-EEA initialization if UMP consent form is unavailable
      }

      await AdMob.initialize({
        initializeForTesting: usingAnyTestUnit,
        maxAdContentRating: MaxAdContentRating.General,
      });

      admobInitialized = true;
      return true;
    } catch (err) {
      console.warn('AdMob initialization error:', err);
      initPromise = null;
      return false;
    }
  })();

  return initPromise;
}

export async function showNativeBanner(): Promise<boolean> {
  if (!isNativeAdMobPlatform()) return false;
  const ready = await initializeNativeAdMob();
  if (!ready) return false;

  const cfg = getNativeAdMobConfig();
  try {
    await AdMob.showBanner({
      adId: cfg.bannerAdId,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: 0,
      isTesting: cfg.usingTestBanner,
    });
    return true;
  } catch (err) {
    console.warn('AdMob showBanner error:', err);
    return false;
  }
}

export async function hideNativeBanner(): Promise<void> {
  if (!isNativeAdMobPlatform()) return;
  try {
    await AdMob.hideBanner();
  } catch {
    // ignore if banner was not shown yet
  }
}

export async function resumeNativeBanner(): Promise<void> {
  if (!isNativeAdMobPlatform()) return;
  try {
    await AdMob.resumeBanner();
  } catch {
    await showNativeBanner();
  }
}

export async function removeNativeBanner(): Promise<void> {
  if (!isNativeAdMobPlatform()) return;
  try {
    await AdMob.removeBanner();
  } catch {
    // ignore if banner was not created
  }
}

export async function prepareAndShowNativeRewardedAd(): Promise<{
  rewarded: boolean;
  usedNativeAdMob: boolean;
  error?: string;
}> {
  if (!isNativeAdMobPlatform()) {
    return { rewarded: false, usedNativeAdMob: false };
  }

  const ready = await initializeNativeAdMob();
  if (!ready) {
    return {
      rewarded: false,
      usedNativeAdMob: true,
      error: 'AdMob SDK is unavailable or consent not granted.',
    };
  }

  const cfg = getNativeAdMobConfig();
  const handles: PluginListenerHandle[] = [];
  let earnedReward = false;

  try {
    handles.push(
      await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
        earnedReward = true;
      })
    );

    await AdMob.prepareRewardVideoAd({
      adId: cfg.rewardedAdId,
      isTesting: cfg.usingTestRewarded,
    });

    const rewardItem = await AdMob.showRewardVideoAd();
    if (rewardItem && (rewardItem.amount > 0 || rewardItem.type)) {
      earnedReward = true;
    }

    return {
      rewarded: earnedReward,
      usedNativeAdMob: true,
    };
  } catch (err: any) {
    return {
      rewarded: earnedReward,
      usedNativeAdMob: true,
      error: err?.message || 'Unable to load Google AdMob rewarded video right now.',
    };
  } finally {
    for (const handle of handles) {
      await handle.remove().catch(() => {});
    }
  }
}
