const CLEAN_MODE_STORAGE_KEY = 'csl_play_store_clean_mode';
export const STORE_MODE_EVENT = 'csl-store-mode-updated';

export function isBuildForcedCleanMode(): boolean {
  return import.meta.env.VITE_PLAY_STORE_CLEAN_MODE === 'true';
}

export function getPlayStoreCleanMode(): boolean {
  if (isBuildForcedCleanMode()) {
    return true;
  }
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const param = params.get('storeMode') ?? params.get('cleanMode');
    if (param === '1' || param === 'true') {
      return true;
    }
    if (param === '0' || param === 'false') {
      return false;
    }
    return localStorage.getItem(CLEAN_MODE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setPlayStoreCleanMode(enabled: boolean): boolean {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(CLEAN_MODE_STORAGE_KEY, String(enabled));
      window.dispatchEvent(new Event(STORE_MODE_EVENT));
    } catch {
      // Ignore storage errors in restricted WebViews
    }
  }
  return isBuildForcedCleanMode() ? true : enabled;
}
