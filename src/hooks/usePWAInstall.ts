import { useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __deferredPwaPrompt?: BeforeInstallPromptEvent | null;
  }
}

export type DevicePlatform = 'android' | 'ios' | 'desktop';

// Module-level shared store so beforeinstallprompt is NEVER lost across route/login transitions
let sharedDeferredPrompt: BeforeInstallPromptEvent | null =
  typeof window !== 'undefined' ? window.__deferredPwaPrompt ?? null : null;
let sharedIsInstalled =
  typeof window !== 'undefined'
    ? window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    : false;
let listenersBound = false;

const subscribers = new Set<() => void>();

function notifySubscribers() {
  subscribers.forEach((cb) => cb());
}

function bindGlobalPwaListeners() {
  if (typeof window === 'undefined' || listenersBound) return;
  listenersBound = true;

  if (window.__deferredPwaPrompt && !sharedDeferredPrompt) {
    sharedDeferredPrompt = window.__deferredPwaPrompt;
  }

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    const promptEvent = e as BeforeInstallPromptEvent;
    sharedDeferredPrompt = promptEvent;
    window.__deferredPwaPrompt = promptEvent;
    notifySubscribers();
  });

  window.addEventListener('appinstalled', () => {
    sharedIsInstalled = true;
    sharedDeferredPrompt = null;
    window.__deferredPwaPrompt = null;
    notifySubscribers();
  });

  const mql = window.matchMedia('(display-mode: standalone)');
  const onDisplayModeChange = (ev: MediaQueryListEvent) => {
    if (ev.matches) {
      sharedIsInstalled = true;
      sharedDeferredPrompt = null;
      window.__deferredPwaPrompt = null;
      notifySubscribers();
    }
  };
  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', onDisplayModeChange);
  }
}

function detectPlatformInfo(): {
  platform: DevicePlatform;
  isIOS: boolean;
  isAndroid: boolean;
  isInAppBrowser: boolean;
} {
  if (typeof window === 'undefined') {
    return { platform: 'desktop', isIOS: false, isAndroid: false, isInAppBrowser: false };
  }
  const ua = window.navigator.userAgent.toLowerCase();
  const isIOS =
    /iphone|ipad|ipod/.test(ua) ||
    (ua.includes('macintosh') && 'ontouchend' in document);
  const isAndroid = /android/.test(ua);
  const isInAppBrowser =
    /whatsapp|fban|fbav|instagram|line\/|telegram|tiktok|wv\)/.test(ua);

  const platform: DevicePlatform = isIOS ? 'ios' : isAndroid ? 'android' : 'desktop';
  return { platform, isIOS, isAndroid, isInAppBrowser };
}

export function usePWAInstall() {
  const [, setTick] = useState(0);
  const [platformInfo] = useState(detectPlatformInfo);

  useEffect(() => {
    bindGlobalPwaListeners();

    if (window.__deferredPwaPrompt && !sharedDeferredPrompt) {
      sharedDeferredPrompt = window.__deferredPwaPrompt;
      setTick((t) => t + 1);
    }

    const onUpdate = () => setTick((t) => t + 1);
    subscribers.add(onUpdate);
    return () => {
      subscribers.delete(onUpdate);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    const promptEvent = sharedDeferredPrompt ?? window.__deferredPwaPrompt ?? null;
    if (!promptEvent) return false;
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        sharedIsInstalled = true;
        sharedDeferredPrompt = null;
        window.__deferredPwaPrompt = null;
        notifySubscribers();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  return {
    isInstallable: Boolean(sharedDeferredPrompt),
    isInstalled: sharedIsInstalled,
    isIOS: platformInfo.isIOS,
    isAndroid: platformInfo.isAndroid,
    isInAppBrowser: platformInfo.isInAppBrowser,
    platform: platformInfo.platform,
    install,
  };
}
