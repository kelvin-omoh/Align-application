import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { DocumentReference } from 'firebase-admin/firestore';
import { getAdminServices, FieldValue } from '../_lib/admin.js';
import {
  isReminderDue,
  matchesCronSecret,
  stableId,
  type PushSubscriptionData,
  type ReminderData,
} from '../_lib/reminders.js';
import { sendWebPush } from '../_lib/webPush.js';

interface StoredSubscription {
  subscription?: PushSubscriptionData;
  timeZone?: string;
}

interface RegisteredSubscription {
  ref: DocumentReference;
  value: StoredSubscription;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readReminders(value: unknown): ReminderData[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (reminder): reminder is ReminderData =>
      isRecord(reminder) &&
      typeof reminder.id === 'string' &&
      typeof reminder.title === 'string' &&
      typeof reminder.date === 'string' &&
      typeof reminder.time === 'string' &&
      typeof reminder.completed === 'boolean'
  );
}

async function claimDelivery(
  deliveryRef: DocumentReference,
  now: number
): Promise<'claimed' | 'sent' | 'busy'> {
  const { db } = getAdminServices();
  return db.runTransaction(async (transaction) => {
    const existing = await transaction.get(deliveryRef);
    const data = existing.data();
    if (data?.status === 'sent') return 'sent';
    if (
      data?.status === 'sending' &&
      typeof data.startedAt === 'number' &&
      now - data.startedAt < 120_000
    ) {
      return 'busy';
    }
    transaction.set(deliveryRef, { status: 'sending', startedAt: now });
    return 'claimed';
  });
}

async function markReminderFired(
  plannerRef: DocumentReference,
  reminderId: string
) {
  const { db } = getAdminServices();
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(plannerRef);
    if (!snapshot.exists) return;
    const latestReminders = readReminders(snapshot.data()?.reminders);
    transaction.set(
      plannerRef,
      {
        reminders: latestReminders.map((reminder) =>
          reminder.id === reminderId ? { ...reminder, fired: true } : reminder
        ),
        updatedAt: Date.now(),
      },
      { merge: true }
    );
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  if (
    !matchesCronSecret(
      req.headers.authorization?.replace(/^Bearer /i, ''),
      process.env.CRON_SECRET
    )
  ) {
    return res.status(401).json({ error: 'Unauthorized.' });
  }

  const now = new Date();
  const { db } = getAdminServices();
  const subscriptionDocs = await db.collectionGroup('pushSubscriptions').get();
  const subscriptionsByUser = new Map<
    string,
    { userRef: DocumentReference; subscriptions: RegisteredSubscription[] }
  >();
  for (const subscriptionDoc of subscriptionDocs.docs) {
    const userRef = subscriptionDoc.ref.parent.parent;
    if (!userRef) continue;

    const group = subscriptionsByUser.get(userRef.path) || {
      userRef,
      subscriptions: [],
    };
    group.subscriptions.push({
      ref: subscriptionDoc.ref,
      value: subscriptionDoc.data() as StoredSubscription,
    });
    subscriptionsByUser.set(userRef.path, group);
  }

  let sent = 0;
  let skipped = 0;
  let failures = 0;

  for (const { userRef, subscriptions: registeredSubscriptions } of subscriptionsByUser.values()) {
    try {
      const plannerRef = userRef.collection('planner').doc('volt');
      const plannerSnapshot = await plannerRef.get();
      if (!plannerSnapshot.exists) {
        skipped += 1;
        continue;
      }

      const reminders = readReminders(plannerSnapshot.data()?.reminders);
      const subscriptions = registeredSubscriptions
        .filter(
          (item): item is typeof item & { value: { subscription: PushSubscriptionData; timeZone: string } } =>
            isRecord(item.value.subscription) &&
            typeof item.value.subscription.endpoint === 'string' &&
            isRecord(item.value.subscription.keys) &&
            typeof item.value.subscription.keys.p256dh === 'string' &&
            typeof item.value.subscription.keys.auth === 'string' &&
            typeof item.value.timeZone === 'string'
        );

      for (const reminder of reminders) {
        let hasDueDevice = false;
        let allDueDevicesSettled = true;
        for (const { ref, value } of subscriptions) {
          if (!isReminderDue(reminder, value.timeZone, now)) continue;
          hasDueDevice = true;

          const deliveryRef = userRef
            .collection('notificationDeliveries')
            .doc(
              stableId(
                `${reminder.id}:${reminder.date}:${reminder.time}:${value.subscription.endpoint}`
              )
            );
          const claim = await claimDelivery(deliveryRef, now.getTime());
          if (claim === 'sent') {
            skipped += 1;
            continue;
          }
          if (claim === 'busy') {
            allDueDevicesSettled = false;
            skipped += 1;
            continue;
          }

          try {
            await sendWebPush(value.subscription, {
              title: 'ALIGN Reminder',
              body: reminder.title,
              url: '/',
            });
            await deliveryRef.set({
              status: 'sent',
              sentAt: FieldValue.serverTimestamp(),
            });
            sent += 1;
          } catch (error) {
            const statusCode =
              typeof error === 'object' && error !== null && 'statusCode' in error
                ? Number(error.statusCode)
                : 0;
            if (statusCode === 404 || statusCode === 410) {
              await ref.delete();
              await deliveryRef.delete();
              skipped += 1;
              continue;
            }
            await deliveryRef.delete();
            console.error(`Unable to send reminder "${reminder.id}" to ${userRef.id}:`, error);
            failures += 1;
            allDueDevicesSettled = false;
          }
        }
        if (hasDueDevice && allDueDevicesSettled) {
          await markReminderFired(plannerRef, reminder.id);
        }
      }
    } catch (error) {
      console.error(`Unable to process reminders for user ${userRef.id}:`, error);
      failures += 1;
    }
  }

  if (failures > 0) {
    return res.status(500).json({ sent, skipped, failures });
  }
  return res.status(200).json({ sent, skipped, failures });
}
