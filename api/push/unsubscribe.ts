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
    if (!isRecord(body) || !isOneSignalSubscriptionId(body.subscriptionId)) {
      throw new ApiError('A valid OneSignal subscription ID is required.', 400);
    }

    const id = oneSignalSubscriptionKey(body.subscriptionId);
    const { db } = getAdminServices();
    await db.collection('users').doc(uid).collection('pushSubscriptions').doc(id).delete();
    return res.status(200).json({ removed: true });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Unable to remove OneSignal subscription:', error);
    return res.status(500).json({ error: 'Unable to remove this device from notifications.' });
  }
}
