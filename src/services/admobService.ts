import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  BannerAdPosition,
  BannerAdSize,
  RewardAdPluginEvents,
} from '@capacitor-community/admob';

// Official Google AdMob test unit IDs for safe development & store compliance
const GOOGLE_TEST_BANNER_ID = 'ca-app-pub-3940256099942544/6300978111';
const GOOGLE_TEST_REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917';

export interface AdMobConfig {
  enabled: boolean;
  testMode: boolean;
  appId: string;
  bannerUnitId: string;
  rewardedUnitId: string;
  secretSponsorKey: string;
}

export function getAdMobConfig(): AdMobConfig {
  const envAppId = (import.meta.env.VITE_ADMOB_APP_ID || '').trim();
  const envBannerId = (import.meta.env.VITE_ADMOB_BANNER_ID || '').trim();
  const envRewardedId = (import.meta.env.VITE_ADMOB_REWARDED_ID || '').trim();

  if (typeof window === 'undefined') {
    return {
      enabled: true,
      testMode: !envBannerId || envBannerId.startsWith('ca-app-pub-3940256099942544'),
      appId: envAppId,
      bannerUnitId: envBannerId || GOOGLE_TEST_BANNER_ID,
      rewardedUnitId: envRewardedId || GOOGLE_TEST_REWARDED_ID,
      secretSponsorKey: '',
    };
  }

  const appId = localStorage.getItem('csl_admob_app_id') || envAppId || 'ca-app-pub-3940256099942544~3347511713';
  const bannerUnitId = localStorage.getItem('csl_admob_banner_id') || envBannerId || GOOGLE_TEST_BANNER_ID;
  const rewardedUnitId = localStorage.getItem('csl_admob_rewarded_id') || envRewardedId || GOOGLE_TEST_REWARDED_ID;
  const savedTestMode = localStorage.getItem('csl_admob_test_mode');

  return {
    enabled: localStorage.getItem('csl_admob_enabled') !== 'false',
    testMode:
      savedTestMode !== null
        ? savedTestMode !== 'false'
        : bannerUnitId.startsWith('ca-app-pub-3940256099942544'),
    appId,
    bannerUnitId,
    rewardedUnitId,
    secretSponsorKey: localStorage.getItem('csl_secret_sponsor_key') || 'LAX_NGO_SECRET_SPONSOR_2026',
  };
}

export function isUsingGoogleTestAdMobIds(config: AdMobConfig): boolean {
  return (
    !config.bannerUnitId ||
    config.bannerUnitId.startsWith('ca-app-pub-3940256099942544') ||
    config.testMode
  );
}

let initialized = false;
let bannerShown = false;

export function isNativeAdMobAvailable(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export async function initializeAdMob(): Promise<boolean> {
  const config = getAdMobConfig();
  if (!config.enabled || !isNativeAdMobAvailable()) {
    return false;
  }
  if (initialized) return true;

  try {
    await AdMob.initialize({
      initializeForTesting: config.testMode,
    });
    initialized = true;
    return true;
  } catch (err) {
    console.warn('AdMob initialize note:', err);
    return false;
  }
}

export async function showNativeBannerAd(): Promise<boolean> {
  const config = getAdMobConfig();
  if (!config.enabled || !isNativeAdMobAvailable()) return false;
  const ready = await initializeAdMob();
  if (!ready) return false;

  try {
    const adId = config.testMode
      ? GOOGLE_TEST_BANNER_ID
      : config.bannerUnitId || GOOGLE_TEST_BANNER_ID;

    await AdMob.showBanner({
      adId,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: 0,
      isTesting: config.testMode,
    });
    bannerShown = true;
    return true;
  } catch (err) {
    console.warn('AdMob banner note:', err);
    return false;
  }
}

export async function hideNativeBannerAd(): Promise<void> {
  if (!bannerShown || !isNativeAdMobAvailable()) return;
  try {
    await AdMob.hideBanner();
    bannerShown = false;
  } catch {
    // ignore
  }
}

export async function showNativeRewardedAd(): Promise<{ supported: boolean; rewarded: boolean }> {
  const config = getAdMobConfig();
  if (!config.enabled || !isNativeAdMobAvailable()) {
    return { supported: false, rewarded: false };
  }
  const ready = await initializeAdMob();
  if (!ready) {
    return { supported: false, rewarded: false };
  }

  try {
    const adId = config.testMode
      ? GOOGLE_TEST_REWARDED_ID
      : config.rewardedUnitId || GOOGLE_TEST_REWARDED_ID;

    let rewarded = false;
    const listener = await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
      rewarded = true;
    });

    try {
      await AdMob.prepareRewardVideoAd({
        adId,
        isTesting: config.testMode,
      });
      await AdMob.showRewardVideoAd();
      return { supported: true, rewarded };
    } finally {
      await listener.remove().catch(() => {});
    }
  } catch (err) {
    console.warn('AdMob rewarded video note:', err);
    return { supported: false, rewarded: false };
  }
}
