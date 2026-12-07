import { createHash } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ApiError, getAdminServices, requireUserId } from '../_lib/admin.js';
import { isPushSubscriptionData } from '../_lib/reminders.js';
import { sendWebPush } from '../_lib/webPush.js';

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
    if (!isRecord(body) || typeof body.endpoint !== 'string' || body.endpoint.length > 4096) {
      throw new ApiError('A valid device endpoint is required.', 400);
    }

    const id = createHash('sha256').update(body.endpoint).digest('hex');
    const { db } = getAdminServices();
    const subscriptionRef = db
      .collection('users')
      .doc(uid)
      .collection('pushSubscriptions')
      .doc(id);
    const snapshot = await subscriptionRef.get();
    const subscription = snapshot.data()?.subscription;
    if (!snapshot.exists || !isPushSubscriptionData(subscription)) {
      throw new ApiError(
        'This device is not registered for background notifications. Enable notifications again.',
        409
      );
    }
    if (subscription.endpoint !== body.endpoint) {
      throw new ApiError('The registered device does not match this request.', 400);
    }

    try {
      await sendWebPush(subscription, {
        title: 'ALIGN Test Notification',
        body: 'Background notifications are reaching this device.',
        url: '/',
      });
    } catch (error) {
      const statusCode =
        typeof error === 'object' && error !== null && 'statusCode' in error
          ? Number(error.statusCode)
          : 0;
      if (statusCode === 404 || statusCode === 410) {
        await subscriptionRef.delete();
        return res.status(410).json({
          error: 'This device push registration expired. Enable notifications again.',
        });
      }
      console.error(`Unable to send a test notification to user ${uid}:`, error);
      return res.status(502).json({
        error: 'The push service rejected the test notification. Check the VAPID settings.',
      });
    }

    return res.status(200).json({ sent: true });
  } catch (error) {
    if (error instanceof ApiError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Unable to send a test Web Push notification:', error);
    return res.status(500).json({ error: 'Unable to send a test notification right now.' });
  }
}
