import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ApiError, getAdminServices, requireUserId } from '../_lib/admin.js';
import {
  isOneSignalSubscriptionId,
  oneSignalSubscriptionKey,
  sendOneSignalPush,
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
    const subscriptionRef = db
      .collection('users')
      .doc(uid)
      .collection('pushSubscriptions')
      .doc(id);
    const snapshot = await subscriptionRef.get();
    const registeredSubscriptionId = snapshot.data()?.subscriptionId;
    if (!snapshot.exists || registeredSubscriptionId !== body.subscriptionId) {
      throw new ApiError(
        'This device is not registered with OneSignal. Enable notifications again.',
        409
      );
    }

    try {
      await sendOneSignalPush(body.subscriptionId, {
        title: 'ALIGN Test Notification',
        body: 'Background notifications are reaching this device.',
      });
    } catch (error) {
      const statusCode =
        typeof error === 'object' && error !== null && 'statusCode' in error
          ? Number(error.statusCode)
          : 0;
      if (statusCode === 404 || statusCode === 410) {
        await subscriptionRef.delete();
        return res.status(410).json({
          error: 'OneSignal no longer has this device subscription. Enable notifications again.',
        });
      }
      console.error(`Unable to send a test notification to user ${uid}:`, error);
      return res.status(502).json({
        error: 'OneSignal could not send the test notification. Check the OneSignal setup.',
      });
    }

    return res.status(200).json({ sent: true });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Unable to send a OneSignal test notification:', error);
    return res.status(500).json({ error: 'Unable to send a test notification right now.' });
  }
}
