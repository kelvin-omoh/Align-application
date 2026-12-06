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
