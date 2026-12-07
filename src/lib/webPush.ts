import type { User } from 'firebase/auth';

function decodeVapidKey(value: string): ArrayBuffer {
  const padding = '='.repeat((4 - (value.length % 4)) % 4);
  const base64 = `${value}${padding}`.replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) {
    bytes[index] = raw.charCodeAt(index);
  }
  return bytes.buffer;
}

function subscriptionUsesKey(subscription: PushSubscription, expectedKey: ArrayBuffer): boolean {
  const currentKey = subscription.options.applicationServerKey;
  if (!currentKey) return false;
  const currentBytes = new Uint8Array(currentKey);
  const expectedBytes = new Uint8Array(expectedKey);
  return (
    currentBytes.length === expectedBytes.length &&
    currentBytes.every((byte, index) => byte === expectedBytes[index])
  );
}

export async function registerWebPush(user: Pick<User, 'getIdToken'>): Promise<string> {
  const publicKey = import.meta.env.VITE_WEB_PUSH_PUBLIC_KEY;
  if (!publicKey) {
    throw new Error('Web Push is not configured yet. Add the public VAPID key to the deployment.');
  }
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    throw new Error('This browser does not support background notifications.');
  }
  if (Notification.permission !== 'granted') {
    throw new Error('Allow notifications before enabling background reminders.');
  }

  const applicationServerKey = decodeVapidKey(publicKey);
  await navigator.serviceWorker.register('/sw.js');
  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (subscription && !subscriptionUsesKey(subscription, applicationServerKey)) {
    await unregisterWebPush(user);
    subscription = null;
  }
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    });
  }

  const response = await fetch('/api/push/subscribe', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      subscription: subscription.toJSON(),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    }),
  });
  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(result?.error || 'The device could not be registered for background notifications.');
  }
  return subscription.endpoint;
}

export async function sendWebPushTest(
  user: Pick<User, 'getIdToken'>,
  endpoint: string
): Promise<void> {
  const response = await fetch('/api/push/test', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ endpoint }),
  });
  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(
      result?.error || 'The server could not send a push notification to this device.'
    );
  }
}

export async function unregisterWebPush(user: Pick<User, 'getIdToken'>): Promise<void> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;

  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;

  const response = await fetch('/api/push/unsubscribe', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ endpoint: subscription.endpoint }),
  });
  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(result?.error || 'This device could not be removed from notifications.');
  }
  if (!(await subscription.unsubscribe())) {
    throw new Error('The device subscription could not be disabled.');
  }
}
