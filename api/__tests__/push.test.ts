import type { VercelRequest, VercelResponse } from '@vercel/node';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getAdminServices: vi.fn(),
  requireUserId: vi.fn(),
  sendOneSignalPush: vi.fn(),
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

vi.mock('../_lib/oneSignal.js', () => ({
  isOneSignalSubscriptionId: (value: unknown) =>
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value
    ),
  oneSignalSubscriptionKey: (value: string) => `hash-${value}`,
  sendOneSignalPush: mocks.sendOneSignalPush,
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
  const subscriptionId = '123e4567-e89b-12d3-a456-426614174000';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends an authenticated test push to the caller’s registered device', async () => {
    const snapshot = { exists: true, data: () => ({ subscriptionId }) };
    const get = vi.fn().mockResolvedValue(snapshot);
    const doc = vi.fn(() => ({ get }));
    const collection = vi.fn(() => ({ doc }));
    mocks.getAdminServices.mockReturnValue({
      db: { collection: vi.fn(() => ({ doc: vi.fn(() => ({ collection })) })) },
    });
    mocks.requireUserId.mockResolvedValue('user-123');
    mocks.sendOneSignalPush.mockResolvedValue(undefined);

    const req = {
      method: 'POST',
      headers: { authorization: 'Bearer token' },
      body: { subscriptionId },
    } as VercelRequest;
    const res = makeResponse();

    await handler(req, res);

    expect(mocks.requireUserId).toHaveBeenCalledWith(req);
    expect(mocks.sendOneSignalPush).toHaveBeenCalledWith(
      subscriptionId,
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
      body: { subscriptionId },
    } as VercelRequest;
    const res = makeResponse();

    await handler(req, res);

    expect(mocks.sendOneSignalPush).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(409);
  });
});
