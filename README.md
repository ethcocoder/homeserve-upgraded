# HomeServe

HomeServe is a React 18 + Vite home-services booking app with English and Amharic support. The web client now uses Firebase Authentication for accounts and Cloud Firestore for service data, profiles, bookings, and contact messages. The original Express/SQLite API remains in `server/` as a legacy reference, but the current client does not require it.

## Run locally

Use Node.js 20 or newer:

```bash
cd client
npm ci
npm run dev
```

Open `http://localhost:5173`.

The Firebase web configuration for project `home-services-4f1cf` is included in `client/src/firebase.js`. Firebase web API keys identify a client application; access control must be enforced through Firebase Authentication and Firestore Security Rules, not by hiding the key.

## Firebase setup

In the Firebase console for `home-services-4f1cf`:

1. Enable **Authentication → Sign-in method → Email/Password** and **Google**.
2. Create a **Cloud Firestore** database.
3. Enable **Storage**, then deploy both [`firestore.rules`](./firestore.rules) and [`storage.rules`](./storage.rules). Do not use open test-mode rules in production.
4. Add the service catalog to a `services` collection. Each document should contain `id`, `name`, `description`, `price_from`, `icon`, `name_am`, and `description_am`. The public Services page reads only this collection; it no longer renders unmanaged static services.
5. Add the preview and production domains under **Authentication → Settings → Authorized domains**.
6. The bootstrap admins are `ethconati@gmail.com` and `natnaelparadox@gmail.com`. Each account should sign in once with Google so Firebase creates the account and profile. The rules recognize these exact authenticated emails as admins and the app persists their admin role in `users/{uid}`.
7. Additional admins can be created from the dashboard’s **Invite another admin** form. The invited person can then sign in with Google or email/password using the invited email. Admin access is enforced by Firestore and Storage rules; hiding the dashboard link alone is not a security control.

The app writes the following collections:

- `users/{uid}`: display name and email profile data.
- `bookings/{bookingId}`: booking requests. Customers can read only their own records; admins can review all requests and update only the workflow status. Only the card last four digits are stored; no full card number or CVC is persisted.
- `paymentAccounts/{cbe|telebirr}`: administrator-configured receiving account name, account number or phone, customer instructions, and enabled state. These account details are publicly readable so customers can submit a transfer, but only admins can change them.
- `reviews/{userId_serviceId}`: one review per authenticated customer and service. Reviews include the rating, title, comment, optional image URLs, author profile data, moderation status, and timestamps. Public pages read only approved reviews; review authors can edit or delete their own review.
- `reviews/{reviewId}/helpfulVotes/{userId}` and `reviews/{reviewId}/reports/{userId}`: authenticated helpful votes and abuse reports with per-user document IDs to prevent duplicate votes or reports.
- `messages/{messageId}`: contact form submissions.
- `services/{serviceId}`: public service catalog documents.

The `/admin` workspace supports product creation/editing, price changes, English and Amharic content, emoji icons, product image uploads to Storage, catalog deletion, a one-time **Migrate default catalog** batch migration, booking-request management, review moderation, and a read-only contact-message inbox. Booking requests can be moved through **pending**, **confirmed**, **in progress**, **completed**, and **cancelled**. Customers see the current request status in **My bookings**. The service detail page supports real Firestore-backed ratings and reviews with average scores, rating distribution, search, sorting, star filtering, helpful votes, reports, optional images, and customer-owned edit/delete controls. New reviews are pending until an administrator approves them; administrators can approve, reject, hide, or delete reviews. Firestore rules restrict admin booking updates to the workflow and payment-verification fields and restrict review changes by ownership and moderation role. Admin users see the dashboard link after their Firestore role is set. The migration only writes the starter catalog when the Firestore `services` collection is empty; it never overwrites an existing live catalog.

For manual payments, an administrator configures CBE and/or telebirr under **Admin → Payments**. Customers then see the receiving account while booking and submit their payer name, phone number, and transaction number. These bookings start with `pending_verification`; admins can approve them as `paid` or reject them with a customer-visible message. Payment verification fields are protected by Firestore rules and cannot be changed by customers.

To override the included Firebase configuration at build time, copy `client/.env.example` to `client/.env` and provide the `VITE_FIREBASE_*` values.

## Environment configuration

The client-side Firebase values are public application configuration. Never place Firebase Admin SDK credentials, service-account JSON, private keys, or other server secrets in `client/.env` or the browser bundle.

The legacy Express server can still be run independently for reference:

```bash
cd server
npm ci
cp .env.example .env
npm run dev
```

It listens on `http://localhost:4000`, but it is not used by the Firebase-backed client.

## Deployment

Build the client with:

```bash
cd client
npm ci
npm run build
```

Host `client/dist` on a static host or CDN. Configure Firebase Authentication authorized domains and deploy `firestore.rules` before accepting real users. Enforce HTTPS at the hosting edge.

## Payment notice

The card flow is a simulation inherited from the original project. It validates a test number and stores only the last four digits; it does not charge a card and is not connected to a payment processor. The interface warns users not to enter real card details. Do not enable this simulated card route for real-money use; integrate a PCI-compliant payment provider first.

## Visual asset

The bundled living-room hero image is documented in [`ASSET-CREDITS.md`](./ASSET-CREDITS.md). The Google Fonts stylesheet is optional; system fallbacks are provided.
