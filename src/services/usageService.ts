import { Capacitor } from '@capacitor/core';
import { getApiBaseUrl } from './chatService';

export interface LiveUsageSummary {
  activeNow: number;
  todayVisitors: number;
  totalSessions: number;
  liveChatsCount: number;
  breakdown: {
    androidApk: number;
    mobileWeb: number;
    desktopWeb: number;
  };
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

function getVisitorId(): string {
  if (typeof window === 'undefined') return 'v-ssr';
  try {
    const existing = localStorage.getItem('csl_visitor_id');
    if (existing && existing.length <= 64) return existing;
    const created = generateId('v');
    localStorage.setItem('csl_visitor_id', created);
    return created;
  } catch {
    return generateId('v');
  }
}

function getSessionId(): string {
  if (typeof window === 'undefined') return 's-ssr';
  try {
    const existing = sessionStorage.getItem('csl_session_id');
    if (existing && existing.length <= 64) return existing;
    const created = generateId('s');
    sessionStorage.setItem('csl_session_id', created);
    return created;
  } catch {
    return generateId('s');
  }
}

function detectPlatform(): 'android-apk' | 'mobile-web' | 'desktop-web' {
  try {
    if (Capacitor.isNativePlatform()) return 'android-apk';
  } catch {}
  if (typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad|Tablet/i.test(navigator.userAgent)) {
    return 'mobile-web';
  }
  return 'desktop-web';
}

export async function pingLiveUsage(): Promise<LiveUsageSummary | null> {
  if (typeof window === 'undefined') return null;
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/usage/ping`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: getSessionId(),
        visitorId: getVisitorId(),
        platform: detectPlatform(),
      }),
    });
    if (!res.ok) return null;
    return (await res.json()) as LiveUsageSummary;
  } catch {
    return null;
  }
}

export async function fetchLiveUsage(): Promise<LiveUsageSummary | null> {
  if (typeof window === 'undefined') return null;
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/usage`);
    if (!res.ok) return null;
    return (await res.json()) as LiveUsageSummary;
  } catch {
    return null;
  }
}
