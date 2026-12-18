# @gs/cliq-miniapp-kit

Reusable SvelteKit kit for Cliq mini-apps. Bundles authentication hooks, layout session loading, payment & savings API handlers, webhook/redirect handlers, cart helpers, and the payment status UI component.

---

## Features Included

- **Auth & Session Hook (`hooks.server.js`)** — Captures `uid`, `phoneNumber`, and `code`/`session` cookie, stores `customToken` in an `httpOnly` cookie, and populates `event.locals.user`.
- **Layout Loader (`+layout.server.js`)** — Exposes `user` and `customToken` to all pages.
- **API Route Handlers**:
  - `POST /api/auth`
  - `POST /api/payment`
  - `GET, POST /api/payment/callback`
  - `POST /api/savings`
- **Redirect Routes & UI**:
  - `/payment/redirect` (`+page.server.js` + `PaymentRedirectPage.svelte` with live Firestore order listener)
  - `/redirect` (`+page.server.js`)
- **Shared Modules** — `firebase`, `format`, `cart`, `config`, `savingsApi`, and `server/payment`.
- **CLI Generator (`cliq-init`)** — Scaffolds all routes, hooks, and `.env.example` into any SvelteKit mini-app.

---

## Installation (Private)

> Replace `@gs` with your GitHub username/organization scope if you published under a different scope.

### From GitHub Packages
Add your GitHub registry & token to `~/.npmrc`:

```ini
@gs:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=YOUR_GITHUB_TOKEN
```

Then install:

```bash
npm install @gs/cliq-miniapp-kit
```

### From a Private GitHub Repo (SSH)
```bash
npm install git+ssh://git@github.com/YOUR_USERNAME/cliq-miniapp-kit.git
```

### From a Local Folder
```bash
npm install ../cliq-miniapp-kit
```

---

## Quick Start (Recommended)

Inside your SvelteKit mini-app root, run:

```bash
npx cliq-init
```

This generates:
- `src/hooks.server.js`
- `src/routes/+layout.server.js`
- `src/routes/api/auth/+server.js`
- `src/routes/api/payment/+server.js`
- `src/routes/api/payment/callback/+server.js`
- `src/routes/api/savings/+server.js`
- `src/routes/payment/redirect/+page.server.js`
- `src/routes/redirect/+page.server.js`
- `src/routes/payment/redirect/+page.svelte`
- `.env.example` and `.env` (if `.env` does not already exist)

*(Existing files are skipped automatically. Pass `npx cliq-init --force` to overwrite.)*

---

## Environment Variables

Fill in `.env` in your mini-app root:

```env
VITE_APIKEY=
VITE_AUTH_DOMAIN=
VITE_PROJECT_ID=
VITE_STORAGE_BUCKET=
VITE_MESSEGING_SENDER_ID=
VITE_APP_ID=
VITE_MEASUREMENT_ID=

CLIQ_BUSINESS_UID=
proxykey=
```

---

## Tailwind CSS Setup

`PaymentRedirectPage.svelte` uses custom theme tokens. In your mini-app's Tailwind v4 CSS file (e.g. `src/routes/layout.css` or `src/app.css`), add `@source` so Tailwind scans the package, along with the `@theme` colors:

```css
@import 'tailwindcss';
@source "../../node_modules/@gs/cliq-miniapp-kit";

@theme {
  --color-ink: #16142e;
  --color-ink-soft: #2b2850;
  --color-brand: #ea580c;
  --color-surface: #f6f6f8;
  --color-line: #e6e6ea;
}
```

---

## Usage in Your Mini-App

### 1. Initiate a Payment (`POST /api/payment`)

```js
const res = await fetch('/api/payment', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    uid: data.user?.uid,
    senderId: data.user?.uid,
    amount: 50000,
    currency: 'UGX',
    phoneNumber: data.user?.phoneNumber,
    email: 'customer@example.com',
    paymentMethod: 'mobile_money', // 'mobile_money' | 'cliq' | 'card'
    cartItems: [
      {
        id: 'item-1',
        productName: 'Sample Item',
        quantity: 1,
        price: 50000
      }
    ],
    shippingInfo: {
      name: 'Jane Doe',
      phone: '0772000000',
      address: 'Kampala'
    }
  })
});

const result = await res.json();
if (result.paymentUrl) {
  window.location.href = result.paymentUrl;
}
```

### 2. Start a Savings Goal

```js
import { initiateSaveForProduct } from '@gs/cliq-miniapp-kit/savingsApi';

await initiateSaveForProduct(
  product,
  data.user?.uid ?? null,
  data.user?.phoneNumber ?? null,
  null
);
```

### 3. Cart, Formatting & Firebase Helpers

```js
import { cart, addToCart, removeFromCart, clearCart, isCartOpen } from '@gs/cliq-miniapp-kit/cart';
import { formatUGX, normalizePaymentStatus, variantText } from '@gs/cliq-miniapp-kit/format';
import { db, auth, storage } from '@gs/cliq-miniapp-kit/firebase';
```

---

## Package Exports Reference

| Import Path | Purpose |
| :--- | :--- |
| `@gs/cliq-miniapp-kit/hooks.server` | `handle` hook for `src/hooks.server.js` |
| `@gs/cliq-miniapp-kit/layout.server` | `load` for `src/routes/+layout.server.js` |
| `@gs/cliq-miniapp-kit/api/auth` | `POST` handler for `/api/auth` |
| `@gs/cliq-miniapp-kit/api/payment` | `POST` handler for `/api/payment` |
| `@gs/cliq-miniapp-kit/api/payment/callback` | `GET`, `POST` handlers for `/api/payment/callback` |
| `@gs/cliq-miniapp-kit/api/savings` | `POST` handler for `/api/savings` |
| `@gs/cliq-miniapp-kit/payment/redirect.server` | `load` for `/payment/redirect` |
| `@gs/cliq-miniapp-kit/redirect.server` | `load` for `/redirect` |
| `@gs/cliq-miniapp-kit/PaymentRedirectPage.svelte` | Payment redirect status UI component |
| `@gs/cliq-miniapp-kit/savingsApi` | `initiateSaveForProduct` helper |
| `@gs/cliq-miniapp-kit/server/payment` | `handlePaymentCallback`, `handlePaymentRedirect` |
| `@gs/cliq-miniapp-kit/firebase` | `db`, `auth`, `storage` |
| `@gs/cliq-miniapp-kit/format` | `formatUGX`, `normalizePaymentStatus`, etc. |
| `@gs/cliq-miniapp-kit/cart` | Svelte cart store & actions |
| `@gs/cliq-miniapp-kit/config` | `STORE_NAME`, `STORE_CITY`, `ADMIN_EMAILS` |

---

## Developing & Publishing Updates (Maintainers)

After editing files in `src/lib/`:

```bash
npm run package
npm pack --dry-run
npm publish
```