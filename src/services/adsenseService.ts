export interface AdSenseConfig {
  enabled: boolean;
  publisherReady: boolean;
  clientId: string;
  bannerSlotId: string;
}

const VALID_CA_PUB_RE = /^ca-pub-\d{10,20}$/;
const VALID_PUB_RE = /^pub-\d{10,20}$/;

export function normalizeAdSenseClientId(value: string): string {
  const trimmed = value.trim();
  if (VALID_CA_PUB_RE.test(trimmed)) return trimmed;
  if (VALID_PUB_RE.test(trimmed)) return `ca-${trimmed}`;
  return '';
}

export function isValidAdSenseClientId(value: string): boolean {
  return Boolean(normalizeAdSenseClientId(value));
}

export function getAdSenseConfig(): AdSenseConfig {
  const envClient = normalizeAdSenseClientId(import.meta.env.VITE_ADSENSE_CLIENT_ID || '');
  const envSlot = (import.meta.env.VITE_ADSENSE_SLOT_ID || '').trim();

  if (typeof window === 'undefined') {
    return {
      enabled: Boolean(envClient && envSlot.length >= 6),
      publisherReady: Boolean(envClient),
      clientId: envClient,
      bannerSlotId: envSlot,
    };
  }

  const savedClient = normalizeAdSenseClientId(localStorage.getItem('csl_adsense_client_id') || '');
  const metaClient =
    typeof document !== 'undefined'
      ? normalizeAdSenseClientId(
          document.querySelector('meta[name="google-adsense-account"]')?.getAttribute('content') || ''
        )
      : '';
  const savedSlot = (localStorage.getItem('csl_adsense_slot_id') || '').trim();
  const enabledFlag = localStorage.getItem('csl_admob_enabled') !== 'false';

  const clientId = savedClient || envClient || metaClient;
  const bannerSlotId = savedSlot || envSlot;
  const publisherReady = enabledFlag && Boolean(clientId);

  return {
    enabled: publisherReady && bannerSlotId.length >= 6,
    publisherReady,
    clientId,
    bannerSlotId,
  };
}

let loadedClient = '';

export function ensureAdSenseVerificationMeta(clientId: string): void {
  if (typeof document === 'undefined') return;
  const cleanClient = normalizeAdSenseClientId(clientId);
  if (!cleanClient) return;

  let meta = document.querySelector<HTMLMetaElement>('meta[name="google-adsense-account"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'google-adsense-account';
    meta.content = cleanClient;
    document.head.appendChild(meta);
  } else if (meta.content !== cleanClient) {
    meta.content = cleanClient;
  }
}

export function loadAdSenseScript(clientId: string): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(false);
  }
  const cleanClient = normalizeAdSenseClientId(clientId);
  if (!cleanClient) {
    return Promise.resolve(false);
  }

  ensureAdSenseVerificationMeta(cleanClient);

  if (loadedClient === cleanClient && (window as any).adsbygoogle) {
    return Promise.resolve(true);
  }

  const existing = document.querySelector<HTMLScriptElement>(
    `script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"][src*="${cleanClient}"]`
  );
  if (existing) {
    loadedClient = cleanClient;
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
      cleanClient
    )}`;
    script.setAttribute('data-adsense-client', cleanClient);
    script.onload = () => {
      loadedClient = cleanClient;
      resolve(true);
    };
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

export async function syncAdSenseAccount(): Promise<boolean> {
  const config = getAdSenseConfig();
  if (!config.publisherReady) return false;
  return loadAdSenseScript(config.clientId);
}

export function pushAdSenseUnit(): void {
  if (typeof window === 'undefined') return;
  try {
    const queue = ((window as any).adsbygoogle = (window as any).adsbygoogle || []);
    queue.push({});
  } catch {
    // ignore duplicate push or adblocker rejection
  }
}
