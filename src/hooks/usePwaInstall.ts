import { useEffect, useMemo, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type WindowWithPrompt = Window & { __alignInstallPrompt?: BeforeInstallPromptEvent | null };

export type InstallPlatform =
  | 'ios' // iPhone / iPad – any browser (Safari, Chrome, Edge, Firefox)
  | 'android' // Android – Chrome, Samsung Internet, Edge, Opera, Firefox
  | 'mac-safari' // macOS Safari 17+ (Add to Dock)
  | 'desktop' // Windows / macOS / Linux / ChromeOS – Chrome, Edge, Brave, Opera
  | 'desktop-firefox'; // Desktop Firefox (no native web app install)

export type InstallBrowser =
  | 'safari'
  | 'chrome'
  | 'edge'
  | 'firefox'
  | 'samsung'
  | 'opera'
  | 'other';

export interface InstallEnvironment {
  platform: InstallPlatform;
  browser: InstallBrowser;
  /** Short, human description such as "iPhone • Safari" */
  label: string;
  /** One-line instruction for the final confirmation tap when no native prompt exists */
  hint: string;
}

export function detectInstallEnvironment(): InstallEnvironment {
  if (typeof window === 'undefined') {
    return { platform: 'desktop', browser: 'other', label: 'This device', hint: '' };
  }
  const ua = window.navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isMac = /Macintosh|Mac OS X/.test(ua) && !isIos;

  let browser: InstallBrowser = 'other';
  if (/SamsungBrowser/i.test(ua)) browser = 'samsung';
  else if (/EdgA?|EdgiOS|Edg\//i.test(ua)) browser = 'edge';
  else if (/OPR\/|Opera|OPT\//i.test(ua)) browser = 'opera';
  else if (/Firefox|FxiOS/i.test(ua)) browser = 'firefox';
  else if (/CriOS|Chrome/i.test(ua)) browser = 'chrome';
  else if (/Safari/i.test(ua)) browser = 'safari';

  const browserName: Record<InstallBrowser, string> = {
    safari: 'Safari',
    chrome: 'Chrome',
    edge: 'Edge',
    firefox: 'Firefox',
    samsung: 'Samsung Internet',
    opera: 'Opera',
    other: 'Browser',
  };

  if (isIos) {
    return {
      platform: 'ios',
      browser,
      label: `${/iPad/.test(ua) ? 'iPad' : 'iPhone'} • ${browserName[browser]}`,
      hint:
        browser === 'safari'
          ? 'In the share menu that opens, tap “Add to Home Screen”.'
          : 'In the share menu that opens, tap “Add to Home Screen” (needs iOS 16.4+). If you don’t see it, open this page in Safari.',
    };
  }

  if (isAndroid) {
    const menuHint: Record<InstallBrowser, string> = {
      chrome: 'Tap the ⋮ menu, then “Install app” or “Add to Home screen”.',
      edge: 'Tap the ⋯ menu, then “Add to phone”.',
      samsung: 'Tap the ☰ menu, then “Add page to” → “Home screen”.',
      firefox: 'Tap the ⋮ menu, then “Install” or “Add to Home screen”.',
      opera: 'Tap the ⋮ menu, then “Add to” → “Home screen”.',
      safari: 'Open your browser menu and choose “Add to Home screen”.',
      other: 'Open your browser menu and choose “Add to Home screen” or “Install app”.',
    };
    return {
      platform: 'android',
      browser,
      label: `Android • ${browserName[browser]}`,
      hint: menuHint[browser],
    };
  }

  if (isMac && browser === 'safari') {
    return {
      platform: 'mac-safari',
      browser,
      label: 'Mac • Safari',
      hint: 'In the menu bar choose File → “Add to Dock”.',
    };
  }

  if (browser === 'firefox') {
    return {
      platform: 'desktop-firefox',
      browser,
      label: 'Computer • Firefox',
      hint: 'Firefox on computers can’t install web apps yet. Open this page in Chrome or Edge to install, or bookmark it.',
    };
  }

  return {
    platform: 'desktop',
    browser,
    label: `Computer • ${browserName[browser]}`,
    hint: 'Click the install icon (⊕) at the right of the address bar, or open the browser menu → “Install ALIGN”.',
  };
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    typeof window === 'undefined'
      ? null
      : (window as WindowWithPrompt).__alignInstallPrompt ?? null
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: window-controls-overlay)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    );
  });

  const environment = useMemo(() => detectInstallEnvironment(), []);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      (window as WindowWithPrompt).__alignInstallPrompt = e as BeforeInstallPromptEvent;
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onReady = () => {
      const stored = (window as WindowWithPrompt).__alignInstallPrompt;
      if (stored) setDeferredPrompt(stored);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      (window as WindowWithPrompt).__alignInstallPrompt = null;
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('align-install-ready', onReady);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('align-install-ready', onReady);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  /** Native one-tap install (Chrome, Edge, Samsung Internet, Opera, Brave on Android & desktop). */
  const installApp = async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    (window as WindowWithPrompt).__alignInstallPrompt = null;
    return outcome === 'accepted';
  };

  return {
    canInstall: Boolean(deferredPrompt) && !isInstalled,
    isInstalled,
    isIos: environment.platform === 'ios',
    environment,
    installApp,
  };
}
