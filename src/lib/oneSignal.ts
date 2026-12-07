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

async function saveSubscription(user: Pick<User, 'getIdToken'>, subscriptionId: string) {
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
  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(result?.error || 'This device could not be registered for reminders.');
  }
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

export async function syncOneSignalSubscription(
  user: Pick<User, 'getIdToken'>
): Promise<void> {
  await initializeOneSignal();
  const subscriptionId = OneSignal.User.PushSubscription.id;
  if (subscriptionId && OneSignal.User.PushSubscription.optedIn) {
    await saveSubscription(user, subscriptionId);
  }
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
