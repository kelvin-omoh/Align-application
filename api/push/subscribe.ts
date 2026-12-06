import { createHash } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ApiError, getAdminServices, requireUserId } from '../_lib/admin.js';
import type { PushSubscriptionData } from '../_lib/reminders.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readSubscription(value: unknown): PushSubscriptionData {
  if (
    !isRecord(value) ||
    typeof value.endpoint !== 'string' ||
    value.endpoint.length > 4096 ||
    !isRecord(value.keys)
  ) {
    throw new ApiError('A valid Web Push subscription is required.', 400);
  }

  let endpoint: URL;
  try {
    endpoint = new URL(value.endpoint);
  } catch {
    throw new ApiError('The push service endpoint is invalid.', 400);
  }

  const hostname = endpoint.hostname.toLowerCase();
  const allowedPushHosts = [
    'fcm.googleapis.com',
    'push.services.mozilla.com',
    'push.apple.com',
    'notify.windows.com',
  ];
  if (
    endpoint.protocol !== 'https:' ||
    !allowedPushHosts.some((host) => hostname === host || hostname.endsWith(`.${host}`))
  ) {
    throw new ApiError('The push service endpoint is not supported.', 400);
  }

  if (
    typeof value.keys.p256dh !== 'string' ||
    value.keys.p256dh.length > 512 ||
    typeof value.keys.auth !== 'string' ||
    value.keys.auth.length > 512
  ) {
    throw new ApiError('The push subscription keys are invalid.', 400);
  }

  return {
    endpoint: endpoint.toString(),
    expirationTime:
      typeof value.expirationTime === 'number' ? value.expirationTime : null,
    keys: {
      p256dh: value.keys.p256dh,
      auth: value.keys.auth,
    },
  };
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

    const subscription = readSubscription(body.subscription);
    const timeZone =
      typeof body.timeZone === 'string' && body.timeZone.length <= 64
        ? body.timeZone
        : 'UTC';
    try {
      new Intl.DateTimeFormat('en-US', { timeZone });
    } catch {
      throw new ApiError('The device time zone is invalid.', 400);
    }

    const id = createHash('sha256').update(subscription.endpoint).digest('hex');
    const { db } = getAdminServices();
    await db
      .collection('users')
      .doc(uid)
      .collection('pushSubscriptions')
      .doc(id)
      .set(
        {
          subscription,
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
    console.error('Unable to register Web Push subscription:', error);
    return res.status(500).json({ error: 'Unable to register this device for notifications.' });
  }
}
