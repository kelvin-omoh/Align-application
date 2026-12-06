import { sendNotification, setVapidDetails } from 'web-push';
import type { PushSubscriptionData } from './reminders.js';

let configured = false;

export function sendWebPush(
  subscription: PushSubscriptionData,
  payload: { title: string; body: string; url: string }
) {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) {
    throw new Error('VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT are required.');
  }

  if (!configured) {
    setVapidDetails(subject, publicKey, privateKey);
    configured = true;
  }

  return sendNotification(subscription, JSON.stringify(payload));
}
