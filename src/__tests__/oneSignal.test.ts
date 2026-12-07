import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  init: vi.fn(),
  requestPermission: vi.fn(),
  isPushSupported: vi.fn(),
  optIn: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  pushSubscription: {
    id: '123e4567-e89b-12d3-a456-426614174000' as string | null,
    optedIn: true,
  },
}));

vi.mock('react-onesignal', () => ({
  default: {
    init: mocks.init,
    Notifications: {
      requestPermission: mocks.requestPermission,
      isPushSupported: mocks.isPushSupported,
    },
    User: {
      PushSubscription: {
        get id() {
          return mocks.pushSubscription.id;
        },
        get optedIn() {
          return mocks.pushSubscription.optedIn;
        },
        optIn: mocks.optIn,
        addEventListener: mocks.addEventListener,
        removeEventListener: mocks.removeEventListener,
      },
    },
  },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('OneSignal device registration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.stubEnv('VITE_ONESIGNAL_APP_ID', 'onesignal-app-id');
    mocks.init.mockResolvedValue(undefined);
    mocks.requestPermission.mockResolvedValue(true);
    mocks.isPushSupported.mockReturnValue(true);
    mocks.optIn.mockResolvedValue(undefined);
    mocks.pushSubscription.id = '123e4567-e89b-12d3-a456-426614174000';
    mocks.pushSubscription.optedIn = true;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) })
    );
  });

  it('initializes OneSignal and registers the opted-in device with ALIGN', async () => {
    const { registerOneSignalPush } = await import('../lib/oneSignal');
    const user = {
      uid: 'user-123',
      getIdToken: vi.fn().mockResolvedValue('firebase-token'),
    };

    const subscriptionId = await registerOneSignalPush(user);

    expect(mocks.init).toHaveBeenCalledWith(
      expect.objectContaining({
        appId: 'onesignal-app-id',
        serviceWorkerPath: 'push/onesignal/OneSignalSDKWorker.js',
        serviceWorkerParam: { scope: '/push/onesignal/' },
      })
    );
    expect(mocks.requestPermission).toHaveBeenCalledOnce();
    expect(mocks.optIn).toHaveBeenCalledOnce();
    expect(subscriptionId).toBe('123e4567-e89b-12d3-a456-426614174000');
    expect(fetch).toHaveBeenCalledWith(
      '/api/push/subscribe',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer firebase-token' }),
        body: JSON.stringify({
          subscriptionId,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        }),
      })
    );
  });

  it('does not request permission on unsupported devices', async () => {
    mocks.isPushSupported.mockReturnValue(false);
    const { registerOneSignalPush } = await import('../lib/oneSignal');

    await expect(
      registerOneSignalPush({
        uid: 'user-123',
        getIdToken: vi.fn().mockResolvedValue('firebase-token'),
      })
    ).rejects.toThrow('Push is not supported here');
    expect(mocks.requestPermission).not.toHaveBeenCalled();
  });

  it('registers a subscription that becomes available after sign-in', async () => {
    mocks.pushSubscription.id = null;
    mocks.pushSubscription.optedIn = false;
    const { watchOneSignalSubscription } = await import('../lib/oneSignal');
    const user = { getIdToken: vi.fn().mockResolvedValue('firebase-token') };
    const stopWatching = await watchOneSignalSubscription(user);

    expect(fetch).not.toHaveBeenCalled();
    const [[, listener]] = mocks.addEventListener.mock.calls;
    mocks.pushSubscription.id = '123e4567-e89b-12d3-a456-426614174000';
    mocks.pushSubscription.optedIn = true;
    listener({
      current: {
        id: mocks.pushSubscription.id,
        optedIn: true,
      },
    });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    stopWatching();
    expect(mocks.removeEventListener).toHaveBeenCalledOnce();
  });
});
