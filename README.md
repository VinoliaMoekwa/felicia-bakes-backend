# Felicia Bakes Bakery Desk

One Express app serves the vanilla storefront from `storefront/`, the Bakery Desk at `/admin/`, and the order API at `/orders` and `/track/:orderNumber`. Owner and developer have distinct server-configured credentials; only the owner may access mailbox tools. The storefront carousel uses the included Swiper 10.3.1 MIT distribution.

### Prisma Compute staging

The staging-only Composer project lives in `compute/`. Run `npm ci` at the repository root and in `compute/`, then run `npm run build` in `compute/`. For local verification, run `STAGING_STAFF_PASSWORD=<local-test-password> npm exec -- prisma dev` from `compute/`. Use `owner@example.invalid` and the test password at `/admin/`.

For the hosted preview, sign in with the Prisma CLI and use `npm run deploy:staging` from `compute/`. In the dedicated `felicia-bakes-staging` project, supply `STAGING_STAFF_PASSWORD` as a Prisma secret scoped to the `staging` branch. Use a unique password of at least 16 characters. The staging app provisions and initializes its own database, disables email notifications, and uses the Prisma-generated hostname. It runs without production credentials or a custom domain.

### Prisma Compute production

The production project is `felicia-bakes-web`, separate from the staging project and from the existing production database project. From `compute/`, run `npm run build:production` and `npm run deploy:production`. Configure `FELICIA_DATABASE_URL` with the existing production connection. Copy the existing staff, recovery and mailbox variables under their original names, using the Production column of the Prisma project. `compute/production.settings.ts` lists the names the app reads. Keep base64 credential names where already in use. Omit the old host's `DASHBOARD_ORIGIN` until the domain is attached so staff can sign in at the generated Prisma origin. The production process checks that the orders table is accessible and does not initialize or migrate the database.

### Storefront cutover

The existing Prisma PostgreSQL database stores orders and staff data. The Express app connects to it through `DATABASE_URL` using node-postgres. Switching web hosts does not require changing ORM or moving the database.

1. Choose the production app host and deploy the combined app there. Set `NODE_ENV=production` and configure the existing database, staff authentication and mail settings privately. Use `/healthz` for the HTTP health check. The host must support the Node app and any enabled mail connectivity.
2. Verify the storefront assets, quote creation and tracking against a disposable staging database. Verify the Bakery Desk and any enabled mailbox features before scheduling the domain move.
3. Record the current web DNS records. Use the chosen host's custom-domain instructions to attach `feliciabakes.co.za` and handle `www`. Update the web records and verify public HTTPS. Keep the mail DNS records in place.
4. Set `DASHBOARD_ORIGIN=https://feliciabakes.co.za` for the production app. Staff sign in at `/admin/`. Verify a controlled quote submission, tracking and staff sign-in on the public domain before removing the maintenance notice. Keep GitHub Pages and the current backend service available until the cutover is verified.

If cutover fails, restore the recorded web DNS records. If the existing backend settings changed during cutover, restore its prior dashboard origin. Keep the same production database throughout.

Business schema additions are in `business-schema.sql`. Apply once before activating business writes; back up existing data first. Newsletter drafts and explicit consent are supported, but provider contact/suppression/unsubscribe synchronization is incomplete. Send and sync endpoints deliberately refuse delivery.

Use Node >=20.19, `npm ci`, `npm test`, then `npm start`. Set secrets privately on the host using `.env.example` as a variable-name reference. Never publish `.env` files. `secure-mail-setup.py` and `secure-dashboard-setup.py` are optional local hidden-input helpers; they do not deploy, authenticate or send. Local private files are ignored.

Mailbox uses Domains.co.za IMAP TLS; one-to-one sending uses Brevo HTTPS, so no SMTP access or paid Render tier is required. Verify the existing Brevo free allowance before enabling sending. No automatic customer notifications or social publishing are enabled. Staff sessions persist in PostgreSQL across deployments and restarts, with a fixed 30-day expiry. Logout revokes the current device session; password resets invalidate all sessions for that account. Apply `staff-sessions-schema.sql` before deploying this version. Existing memory-only sessions require one new sign-in. Only token hashes are stored; browser cookies remain HttpOnly, Secure in production, and SameSite Strict. Expired rows are removed on staff sign-in. Demo sessions remain in memory.

`npm run demo` is localhost-only synthetic data and must never be used as the production entry point. Tests use synthetic providers; the explicit disposable PostgreSQL integration script never accepts remote URLs.

## Staff password recovery

The sign-in screen links to `/admin/recover.html`. After activation, owner and developer accounts can request a one-use reset email through the existing Brevo sender. Tokens expire after 30 minutes. New passwords use salted scrypt hashes in PostgreSQL; the old environment password stops working for that account after its first reset. Password changes invalidate existing sessions, including on other app instances. Recovery does not change a mailbox password or a staff login email.

See [staff-recovery.md](staff-recovery.md) for the unapplied additive schema, activation order, delivery test and rollback precautions. This feature is prepared only: no database setup, live send or deployment was performed as part of this change.

## Phone home-screen app

The dashboard manifest names the app **Felicia Bakes**, with the existing logo on white PNG icons, white launch/theme colors, `/admin/` start URL/scope and standalone display. Apple touch icon and light/default status bar metadata are included. Use “Install on your phone” for device instructions; supported Chromium browsers offer an install button when eligible. iPhone users open the dashboard in Safari, Share → Add to Home Screen → Add; Android users use Chrome's Install app/Add to Home screen menu. Installation stays device-specific; owner/developer still use distinct sign-in credentials.

An internet connection is required. The service worker never uses Cache Storage, intercepts APIs or queues changes/messages. Only shell navigation uses a network request with no-store and an offline reconnect explanation on failure. No orders, contacts or email are available offline. No push/background notifications are configured.

## Repeat quote submissions

Public quote requests with identical submitted fields reuse the earliest matching tracking number from the preceding ten minutes. The existing PostgreSQL orders table is checked inside a transaction with a shared advisory lock, so simultaneous requests and retries across app instances do not create another order. No migration is needed. Different details, or an identical request after ten minutes, create a new quote. Manual dashboard orders remain separate. Existing records are never merged or removed.

Only a newly created quote invokes the existing notification sender. Repeat responses include `duplicate: true` and `emailNotification: "not-resent"`. Notification failure still returns the saved tracking number; it is not reported as a failed order creation. WhatsApp opening and message sending remain customer-controlled in the existing frontend. This is short-window duplicate protection, not a durable notification-delivery queue: a process crash after saving can still interrupt notification delivery, and no automatic resend is introduced.
