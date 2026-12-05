# Clean Waves

Clean Waves is a React storefront built with Vite, Firebase, and Paystack. It can run locally and deploy to the repository's GitHub Pages URL: `https://ogunrinolaemmanuel2010-art.github.io/Clean-Waves/`.

## Run locally

1. Install Node.js 22 or newer.
2. Install dependencies with `npm ci`.
3. Copy `.env.example` to `.env` and fill in the Firebase, admin, Paystack, and WhatsApp values.
4. Start the development server with `npm run dev` and open the URL Vite prints.

Use `npm run build` to create the production site in `dist`, or `npm run preview` to serve that build locally.

## GitHub Pages deployment

The `Build and deploy GitHub Pages` workflow builds and publishes each push to `main`. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**. Add these repository Actions secrets so the deployed storefront can connect to its services:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_ADMIN_EMAIL`
- `VITE_PAYSTACK_PUBLIC_KEY`
- `VITE_WHATSAPP_NUMBER`
- `VITE_PAYSTACK_VERIFY_URL` (optional; server endpoint for transaction verification)

Add both `localhost` and `ogunrinolaemmanuel2010-art.github.io` to Firebase Authentication's authorized domains. Firebase client configuration and the Paystack public key are browser-visible by design; never put a Firebase Admin SDK credential or Paystack secret key in a `VITE_` variable.

## Notes

- Client-side routes use hash URLs so product and checkout pages work on static hosting and survive refreshes.
- Product images and orders are stored through Firebase. Firebase Authentication, Firestore rules, and any server-side payment verification endpoint must be configured in their respective services.
