import type { User } from 'firebase/auth';
import OneSignal from 'react-onesignal';

const appId = import.meta.env.VITE_ONESIGNAL_APP_ID;
let initialization: Promise<void> | null = null;

export function isOneSignalConfigured(): boolean {
  return Boolean(appId);
}

export function initializeOneSignal(): Promise<void> {
  if (!appId) {
    return Promise.reject(
      new Error('OneSignal is not configured. Add VITE_ONESIGNAL_APP_ID to the deployment.')
    );
  }

  initialization ??= OneSignal.init({
    appId,
    autoResubscribe: true,
    serviceWorkerPath: 'push/onesignal/OneSignalSDKWorker.js',
    serviceWorkerParam: { scope: '/push/onesignal/' },
    allowLocalhostAsSecureOrigin: true,
  });
  return initialization;
}

async function saveSubscription(
  user: Pick<User, 'getIdToken'>,
  subscriptionId: string
): Promise<void> {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${await user.getIdToken()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          subscriptionId,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        }),
      });
      if (response.ok) return;

      const result = (await response.json().catch(() => null)) as { error?: string } | null;
      lastError = new Error(
        result?.error || 'This device could not be registered for reminders.'
      );
      if (response.status < 500 && response.status !== 429) throw lastError;
    } catch (error) {
      if (error === lastError) throw error;
      lastError =
        error instanceof Error
          ? error
          : new Error('This device could not be registered for reminders.');
    }

    if (attempt < 2) {
      await new Promise((resolve) => window.setTimeout(resolve, 500 * 2 ** attempt));
    }
  }
  throw lastError || new Error('This device could not be registered for reminders.');
}

function waitForSubscriptionId(timeoutMs = 10_000): Promise<string> {
  const pushSubscription = OneSignal.User.PushSubscription;
  if (pushSubscription.id && pushSubscription.optedIn) {
    return Promise.resolve(pushSubscription.id);
  }

  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      finish();
      reject(new Error('OneSignal did not create an active device subscription. Try enabling it again.'));
    }, timeoutMs);

    const onChange = (change: {
      current: { id: string | null | undefined; optedIn: boolean };
    }) => {
      if (change.current.id && change.current.optedIn) {
        finish();
        resolve(change.current.id);
      }
    };

    const finish = () => {
      window.clearTimeout(timeout);
      pushSubscription.removeEventListener('change', onChange);
    };

    pushSubscription.addEventListener('change', onChange);
    if (pushSubscription.id && pushSubscription.optedIn) {
      finish();
      resolve(pushSubscription.id);
    }
  });
}

export async function watchOneSignalSubscription(
  user: Pick<User, 'getIdToken'>
): Promise<() => void> {
  await initializeOneSignal();
  let active = true;
  let lastSavedId: string | null = null;
  const pushSubscription = OneSignal.User.PushSubscription;
  const syncCurrentSubscription = () => {
    const subscriptionId = pushSubscription.id;
    if (!active || !subscriptionId || !pushSubscription.optedIn || lastSavedId === subscriptionId) {
      return;
    }
    lastSavedId = subscriptionId;
    void saveSubscription(user, subscriptionId).catch((error: unknown) => {
      if (lastSavedId === subscriptionId) lastSavedId = null;
      console.error('Unable to register this OneSignal device for reminders:', error);
    });
  };
  const onChange = () => syncCurrentSubscription();

  pushSubscription.addEventListener('change', onChange);
  syncCurrentSubscription();

  return () => {
    active = false;
    pushSubscription.removeEventListener('change', onChange);
  };
}

export async function registerOneSignalPush(
  user: Pick<User, 'uid' | 'getIdToken'>
): Promise<string> {
  await initializeOneSignal();
  if (!OneSignal.Notifications.isPushSupported()) {
    throw new Error('Push is not supported here. On iPhone, open ALIGN from its Home Screen icon.');
  }

  const permissionGranted = await OneSignal.Notifications.requestPermission();
  if (!permissionGranted) {
    throw new Error('Allow notifications for ALIGN in your device settings to continue.');
  }

  await OneSignal.User.PushSubscription.optIn();
  const subscriptionId = await waitForSubscriptionId();
  await saveSubscription(user, subscriptionId);
  return subscriptionId;
}

export async function sendOneSignalTest(
  user: Pick<User, 'getIdToken'>,
  subscriptionId: string
): Promise<void> {
  const response = await fetch('/api/push/test', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ subscriptionId }),
  });
  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(result?.error || 'OneSignal could not send a test notification.');
  }
}

export async function unregisterOneSignalPush(
  user: Pick<User, 'getIdToken'>
): Promise<void> {
  await initializeOneSignal();
  const subscriptionId = OneSignal.User.PushSubscription.id;
  if (subscriptionId) {
    const response = await fetch('/api/push/unsubscribe', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${await user.getIdToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ subscriptionId }),
    });
    if (!response.ok) {
      const result = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(result?.error || 'This device could not be removed from reminders.');
    }
  }
}
