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

On iPhone, system notifications require ALIGN to be installed on the Home Screen, iOS 16.4 or later,
and notification permission. On supported browsers, signed-in users can enable Web Push from the
Notifications panel. Guests can still receive alerts while ALIGN is open.

### Configure background reminders

Background reminders use Vercel API routes, Firebase Admin, Web Push, and a free cron-job.org
schedule. The scheduler calls the protected dispatcher once per minute; delivery is best-effort,
not guaranteed to happen at the exact reminder minute. Only signed-in users' Firestore reminders
and registered devices are considered. Vercel and Firebase free plans have usage limits, so higher
traffic may require reducing the schedule frequency or upgrading a provider plan.

1. Generate a VAPID key pair locally with `npx web-push generate-vapid-keys`. Keep the private key
   private. Set `VITE_WEB_PUSH_PUBLIC_KEY` in Vercel to the public key and rebuild/redeploy.
2. In Firebase Console, create a service account with access to the project's Firestore and
   Authentication. Set its full JSON contents as the server-only `FIREBASE_SERVICE_ACCOUNT_JSON`
   environment variable in Vercel. Never prefix it with `VITE_` or commit it.
3. Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` in Vercel. The subject should be
   a `mailto:` address you control. Generate a unique `CRON_SECRET` locally (for example,
   `openssl rand -base64 32`) and add it to Vercel.
4. Deploy the Vercel project. In cron-job.org, create a POST job to
   `https://YOUR-DOMAIN/api/push/dispatch`, schedule it every minute, and add an
   `Authorization: Bearer YOUR_CRON_SECRET` header using the same secret as Vercel.
5. In ALIGN, each signed-in user enables Notifications on every device. iPhone users must first
   add ALIGN to the Home Screen and allow notifications. The Test Alert sends a real server push
   to verify delivery while the PWA is closed. Signing out removes that device's registration.

If the VAPID key pair changes, open Notifications on each device and use Test Alert again; ALIGN
replaces subscriptions created with the old public key. Task reminders and one-off tasks have a
local calendar date. Trips include a start/end date and a from/to city route.

Set the server-only variables under Vercel's Environment Variables, not in the browser or Git.
Changing any environment variable requires a new deployment. Remove the cron job and rotate
`CRON_SECRET` if it is ever exposed.
