import type { VercelRequest, VercelResponse } from '@vercel/node';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getAdminServices: vi.fn(),
  sendOneSignalPush: vi.fn(),
}));

vi.mock('../_lib/admin.js', () => ({
  FieldValue: { serverTimestamp: vi.fn(() => 'server-time') },
  getAdminServices: mocks.getAdminServices,
}));

vi.mock('../_lib/oneSignal.js', () => ({
  isOneSignalSubscriptionId: (value: unknown) =>
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value
    ),
  sendOneSignalPush: mocks.sendOneSignalPush,
}));

vi.mock('../_lib/reminders.js', () => ({
  isReminderDue: vi.fn(() => true),
  matchesCronSecret: vi.fn(() => true),
  stableId: vi.fn(() => 'delivery-id'),
}));

import handler from '../push/dispatch';

function makeResponse() {
  const response = {
    setHeader: vi.fn(),
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
  return response as unknown as VercelResponse & typeof response;
}

describe('reminder dispatcher', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('reports the due device delivery and successful OneSignal acceptance', async () => {
    const subscriptionId = '123e4567-e89b-12d3-a456-426614174000';
    const reminder = {
      id: 'reminder-1',
      title: 'Call the clinic',
      date: '2030-01-01',
      time: '12:00',
      completed: false,
    };
    const plannerRef = {
      get: vi.fn().mockResolvedValue({
        exists: true,
        data: () => ({ reminders: [reminder] }),
      }),
    };
    const deliveryRef = { set: vi.fn() };
    const userRef = {
      path: 'users/user-1',
      id: 'user-1',
      collection: vi.fn((name: string) =>
        name === 'planner'
          ? { doc: () => plannerRef }
          : { doc: () => deliveryRef }
      ),
    };
    const subscriptionRef = {
      parent: { parent: userRef },
      delete: vi.fn(),
    };
    const transaction = {
      get: vi.fn(async (ref: unknown) =>
        ref === deliveryRef
          ? { exists: false, data: () => undefined }
          : { exists: true, data: () => ({ reminders: [reminder] }) }
      ),
      set: vi.fn(),
    };

    mocks.getAdminServices.mockReturnValue({
      db: {
        collectionGroup: vi.fn(() => ({
          get: vi.fn().mockResolvedValue({
            docs: [
              {
                ref: subscriptionRef,
                data: () => ({
                  subscriptionId,
                  timeZone: 'Europe/London',
                }),
              },
            ],
          }),
        })),
        runTransaction: vi.fn((callback) => callback(transaction)),
      },
    });
    mocks.sendOneSignalPush.mockResolvedValue({
      messageId: 'message-1',
      recipients: 1,
    });

    const req = {
      method: 'POST',
      headers: { authorization: 'Bearer cron-secret' },
    } as VercelRequest;
    const res = makeResponse();

    await handler(req, res);

    expect(mocks.sendOneSignalPush).toHaveBeenCalledWith(
      subscriptionId,
      expect.objectContaining({ body: reminder.title })
    );
    expect(deliveryRef.set).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'sent',
        providerMessageId: 'message-1',
        providerRecipients: 1,
      })
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      usersScanned: 1,
      subscriptionsScanned: 1,
      remindersScanned: 1,
      dueDeliveries: 1,
      attempts: 1,
      sent: 1,
      skipped: 0,
      failures: 0,
    });
  });
});
