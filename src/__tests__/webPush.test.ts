import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerWebPush, sendWebPushTest } from '../lib/webPush';

const originalServiceWorker = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker');
const originalPushManager = Object.getOwnPropertyDescriptor(window, 'PushManager');

function encodeKey(value: number): string {
  const raw = String.fromCharCode(...new Uint8Array(65).fill(value));
  return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function makeSubscription(endpoint: string, key: ArrayBuffer, onUnsubscribe = vi.fn()) {
  return {
    endpoint,
    options: { applicationServerKey: key },
    unsubscribe: onUnsubscribe,
    toJSON: () => ({
      endpoint,
      expirationTime: null,
      keys: { p256dh: 'public-key', auth: 'auth-key' },
    }),
  } as unknown as PushSubscription;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  if (originalServiceWorker) {
    Object.defineProperty(navigator, 'serviceWorker', originalServiceWorker);
  } else {
    Reflect.deleteProperty(navigator, 'serviceWorker');
  }
  if (originalPushManager) {
    Object.defineProperty(window, 'PushManager', originalPushManager);
  } else {
    Reflect.deleteProperty(window, 'PushManager');
  }
});

describe('background Web Push registration', () => {
  it('replaces a subscription created with an older VAPID key', async () => {
    const publicKey = encodeKey(7);
    const freshSubscription = makeSubscription(
      'https://push.example/new',
      new Uint8Array(65).fill(7).buffer
    );
    const unsubscribe = vi.fn().mockImplementation(async () => {
      activeSubscription = null;
      return true;
    });
    const oldSub = makeSubscription(
      'https://push.example/old',
      new Uint8Array(65).fill(3).buffer,
      unsubscribe
    );
    let activeSubscription: PushSubscription | null = oldSub;
    const pushManager = {
      getSubscription: vi.fn(async () => activeSubscription),
      subscribe: vi.fn(async () => {
        activeSubscription = freshSubscription;
        return freshSubscription;
      }),
    };
    const registration = { pushManager } as unknown as ServiceWorkerRegistration;
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        register: vi.fn().mockResolvedValue(registration),
        ready: Promise.resolve(registration),
      },
    });
    Object.defineProperty(window, 'PushManager', { configurable: true, value: class {} });
    vi.stubGlobal('Notification', { permission: 'granted' });
    vi.stubEnv('VITE_WEB_PUSH_PUBLIC_KEY', publicKey);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) })
    );
    const user = { getIdToken: vi.fn().mockResolvedValue('firebase-token') };

    const endpoint = await registerWebPush(user);

    expect(endpoint).toBe('https://push.example/new');
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(pushManager.subscribe).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      '/api/push/unsubscribe',
      expect.objectContaining({ method: 'POST' })
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      '/api/push/subscribe',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('requests a server-side push test for the registered device', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ sent: true }) })
    );
    const user = { getIdToken: vi.fn().mockResolvedValue('firebase-token') };

    await sendWebPushTest(user, 'https://push.example/device');

    expect(fetch).toHaveBeenCalledWith(
      '/api/push/test',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer firebase-token' }),
        body: JSON.stringify({ endpoint: 'https://push.example/device' }),
      })
    );
  });
});
