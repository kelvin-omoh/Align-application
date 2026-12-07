import type { VercelRequest, VercelResponse } from '@vercel/node';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getAdminServices: vi.fn(),
  requireUserId: vi.fn(),
  sendWebPush: vi.fn(),
}));

vi.mock('../_lib/admin.js', () => ({
  ApiError: class ApiError extends Error {
    constructor(
      message: string,
      readonly statusCode: number
    ) {
      super(message);
    }
  },
  getAdminServices: mocks.getAdminServices,
  requireUserId: mocks.requireUserId,
}));

vi.mock('../_lib/webPush.js', () => ({
  sendWebPush: mocks.sendWebPush,
}));

import handler from '../push/test';

function makeResponse() {
  const response = {
    setHeader: vi.fn(),
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
  return response as unknown as VercelResponse & typeof response;
}

describe('push test endpoint', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends an authenticated test push to the caller’s registered device', async () => {
    const subscription = {
      endpoint: 'https://push.example/device',
      keys: { p256dh: 'public-key', auth: 'auth-key' },
    };
    const snapshot = { exists: true, data: () => ({ subscription }) };
    const get = vi.fn().mockResolvedValue(snapshot);
    const doc = vi.fn(() => ({ get }));
    const collection = vi.fn(() => ({ doc }));
    mocks.getAdminServices.mockReturnValue({
      db: { collection: vi.fn(() => ({ doc: vi.fn(() => ({ collection })) })) },
    });
    mocks.requireUserId.mockResolvedValue('user-123');
    mocks.sendWebPush.mockResolvedValue(undefined);

    const req = {
      method: 'POST',
      headers: { authorization: 'Bearer token' },
      body: { endpoint: subscription.endpoint },
    } as VercelRequest;
    const res = makeResponse();

    await handler(req, res);

    expect(mocks.requireUserId).toHaveBeenCalledWith(req);
    expect(mocks.sendWebPush).toHaveBeenCalledWith(
      subscription,
      expect.objectContaining({ title: 'ALIGN Test Notification' })
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ sent: true });
  });

  it('rejects a device that has no stored push registration', async () => {
    const get = vi.fn().mockResolvedValue({ exists: false, data: () => undefined });
    const doc = vi.fn(() => ({ get }));
    const collection = vi.fn(() => ({ doc }));
    mocks.getAdminServices.mockReturnValue({
      db: { collection: vi.fn(() => ({ doc: vi.fn(() => ({ collection })) })) },
    });
    mocks.requireUserId.mockResolvedValue('user-123');

    const req = {
      method: 'POST',
      headers: { authorization: 'Bearer token' },
      body: { endpoint: 'https://push.example/device' },
    } as VercelRequest;
    const res = makeResponse();

    await handler(req, res);

    expect(mocks.sendWebPush).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(409);
  });
});
