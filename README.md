# Align-application

ALIGN is a Vite + React planner that can be installed as a Progressive Web App.

## Local development

```sh
npm ci
npm run dev
```

Copy `.env.example` to `.env.local` and fill in the Firebase web app settings to enable
authentication and cloud sync. Without these values, Firebase-backed features will report a
configuration error.

## Deploying with Vercel

Import this repository into Vercel with the Vite preset. Use `npm run build` as the build command
and `dist` as the output directory. Add the six `VITE_FIREBASE_*` values from `.env.example` to
the Vercel project's environment variables, then deploy. Future pushes to the production branch
will trigger new deployments; an installed PWA updates from the same site URL when opened online.

If Firebase Authentication is enabled, add the deployed domain to Firebase Authentication's
authorized domains.

## Offline use

The production build precaches the app shell and all bundled JavaScript, CSS, and static assets.
After deploying an update, open ALIGN once while online so the new service worker can finish
installing and caching that release. The interface and locally stored planner data remain available
offline; cloud sync and push delivery require an internet connection.

## Device notifications

Background notifications use OneSignal. On iPhone, ALIGN must be added to the Home Screen and
opened as a web app on iOS 16.4 or later; the user must then enable notifications from inside ALIGN.
Guests can still receive alerts while ALIGN is open.

### Configure background reminders

Background reminders use OneSignal, Vercel API routes, Firebase Admin, and the existing cron-job.org
schedule. The scheduler calls the protected dispatcher once per minute; delivery is best-effort,
not guaranteed to happen at the exact reminder minute. Only signed-in users' Firestore reminders
and registered devices are considered.

1. Create a OneSignal app and enable its **Web Push** platform. Select **Custom Code**, set the
   production site URL, and copy the app ID and REST API key from **Settings → Keys & IDs**.
2. Set `VITE_ONESIGNAL_APP_ID` in Vercel to the app ID and `ONESIGNAL_REST_API_KEY` as a
   server-only **Secret**. Keep the REST API key private. VAPID keys are managed by OneSignal.
3. Keep the Firebase Admin service account in the server-only `FIREBASE_SERVICE_ACCOUNT_JSON`
   variable. Generate a unique `CRON_SECRET` locally (for example, `openssl rand -base64 32`) and
   add it to Vercel.
4. Deploy the Vercel project. In OneSignal, confirm the worker is publicly available at
   `https://YOUR-DOMAIN/push/onesignal/OneSignalSDKWorker.js`. In cron-job.org, keep the POST job to
   `https://YOUR-DOMAIN/api/push/dispatch`, schedule it every minute, and add an
   `Authorization: Bearer YOUR_CRON_SECRET` header using the same secret as Vercel.
5. In ALIGN, each signed-in user enables Notifications on every device. iPhone users must first
   add ALIGN to the Home Screen, open its icon, and allow notifications. The Test Alert sends a
   real notification through OneSignal. Signing out removes that device's reminder registration.

The dispatcher response reports `usersScanned`, `subscriptionsScanned`, `remindersScanned`,
`dueDeliveries`, `attempts`, `sent`, `skipped`, and `failures`. For a test reminder, check the
cron execution at its scheduled time: `dueDeliveries: 0` means the reminder/device/time-zone data
did not match; `attempts: 1` and `sent: 1` means OneSignal accepted the message.

The old VAPID environment variables are no longer used and can be removed from Vercel after the
OneSignal deployment is working.

Task reminders and one-off tasks have a local calendar date. Trips include a start/end date and a
from/to city route.

Set the server-only variables under Vercel's Environment Variables, not in the browser or Git.
Changing environment variables requires a new deployment. Remove the cron job and rotate
`CRON_SECRET` if it is ever exposed.
