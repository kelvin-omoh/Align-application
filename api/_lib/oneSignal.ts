import { createHash } from 'node:crypto';

export function isOneSignalSubscriptionId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}

export function oneSignalSubscriptionKey(subscriptionId: string): string {
  return createHash('sha256').update(subscriptionId).digest('hex');
}

export class OneSignalApiError extends Error {
  constructor(
    message: string,
    readonly statusCode: number
  ) {
    super(message);
    this.name = 'OneSignalApiError';
  }
}

export async function sendOneSignalPush(
  subscriptionId: string,
  payload: { title: string; body: string }
): Promise<{ messageId: string; recipients: number | null }> {
  const appId = process.env.VITE_ONESIGNAL_APP_ID;
  const apiKey = process.env.ONESIGNAL_REST_API_KEY;
  if (!appId || !apiKey) {
    throw new Error('VITE_ONESIGNAL_APP_ID and ONESIGNAL_REST_API_KEY are required.');
  }

  const response = await fetch('https://api.onesignal.com/notifications', {
    method: 'POST',
    headers: {
      Authorization: `Key ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      app_id: appId,
      target_channel: 'push',
      include_subscription_ids: [subscriptionId],
      headings: { en: payload.title },
      contents: { en: payload.body },
    }),
  });
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new OneSignalApiError('OneSignal returned an invalid response.', 502);
  }

  if (!response.ok) {
    const errors =
      typeof result === 'object' && result !== null && 'errors' in result
        ? result.errors
        : null;
    const errorMessage = Array.isArray(errors)
      ? errors.filter((item): item is string => typeof item === 'string').join(' ')
      : typeof errors === 'string'
        ? errors
        : '';
    const message = errorMessage || 'OneSignal rejected the notification request.';
    throw new OneSignalApiError(message, response.status);
  }

  if (
    typeof result !== 'object' ||
    result === null ||
    !('id' in result) ||
    typeof result.id !== 'string'
  ) {
    throw new OneSignalApiError('OneSignal returned an invalid notification response.', 502);
  }

  const recipients =
    'recipients' in result && typeof result.recipients === 'number'
      ? result.recipients
      : null;
  if (recipients === 0) {
    throw new OneSignalApiError(
      'OneSignal has no active device subscription for this registration.',
      410
    );
  }

  return { messageId: result.id, recipients };
}
