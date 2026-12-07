import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ApiError, getAdminServices, requireUserId } from '../_lib/admin.js';
import {
  isOneSignalSubscriptionId,
  oneSignalSubscriptionKey,
} from '../_lib/oneSignal.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const uid = await requireUserId(req);
    const body: unknown = req.body;
    if (!isRecord(body)) throw new ApiError('Request body must be an object.', 400);

    if (!isOneSignalSubscriptionId(body.subscriptionId)) {
      throw new ApiError('A valid OneSignal subscription ID is required.', 400);
    }
    const timeZone =
      typeof body.timeZone === 'string' && body.timeZone.length <= 64
        ? body.timeZone
        : 'UTC';
    try {
      new Intl.DateTimeFormat('en-US', { timeZone });
    } catch {
      throw new ApiError('The device time zone is invalid.', 400);
    }

    const id = oneSignalSubscriptionKey(body.subscriptionId);
    const { db } = getAdminServices();
    await db
      .collection('users')
      .doc(uid)
      .collection('pushSubscriptions')
      .doc(id)
      .set(
        {
          subscriptionId: body.subscriptionId,
          timeZone,
          updatedAt: Date.now(),
        },
        { merge: true }
      );

    return res.status(200).json({ registered: true });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Unable to register OneSignal subscription:', error);
    return res.status(500).json({ error: 'Unable to register this device for notifications.' });
  }
}
