import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OneSignalApiError, sendOneSignalPush } from '../_lib/oneSignal';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('OneSignal push delivery', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_ONESIGNAL_APP_ID', 'public-app-id');
    vi.stubEnv('ONESIGNAL_REST_API_KEY', 'private-api-key');
  });

  it('sends a push using server credentials and a specific subscription id', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'message-id', recipients: 1 }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const subscriptionId = '123e4567-e89b-12d3-a456-426614174000';

    await sendOneSignalPush(subscriptionId, {
      title: 'ALIGN Reminder',
      body: 'Test reminder',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.onesignal.com/notifications',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Key private-api-key',
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify({
          app_id: 'public-app-id',
          target_channel: 'push',
          include_subscription_ids: [subscriptionId],
          headings: { en: 'ALIGN Reminder' },
          contents: { en: 'Test reminder' },
        }),
      })
    );
  });

  it('treats a subscription with no recipients as expired', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ id: 'message-id', recipients: 0 }),
      })
    );

    await expect(
      sendOneSignalPush('123e4567-e89b-12d3-a456-426614174000', {
        title: 'ALIGN Reminder',
        body: 'Test reminder',
      })
    ).rejects.toMatchObject<Partial<OneSignalApiError>>({ statusCode: 410 });
  });
});
