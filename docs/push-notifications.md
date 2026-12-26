# Push notifications

Linked Up can send Web Push notifications to supported browsers and installed PWAs, and Firebase Cloud Messaging (FCM) notifications to the Android APK. Players opt in from **Community → Push notifications** after signing in.

Notifications are sent for incoming and accepted friend requests and live game invitations.

## Backend configuration

Set these variables in the backend deployment environment:

- `WEB_PUSH_PUBLIC_KEY`
- `WEB_PUSH_PRIVATE_KEY`
- `WEB_PUSH_SUBJECT` — a `mailto:` contact address or an HTTPS URL
- `FIREBASE_SERVICE_ACCOUNT_JSON` — the Firebase service-account JSON used by Firebase Admin SDK

Generate a VAPID key pair once with `npx web-push generate-vapid-keys --json`. Save the public and private keys as separate environment variables. Keep the private key and Firebase service-account JSON out of source control and chat.

The Web Push provider is enabled only when all three VAPID variables are set. Android push is enabled only when the Firebase service-account JSON is valid.

## Android APK configuration

1. In Firebase Console, create or select a project, enable Cloud Messaging, and register an Android app with package name `com.linkedup.coilition`.
2. Download that app's `google-services.json`.
3. Base64-encode the file and save it as the GitHub Actions repository secret `GOOGLE_SERVICES_JSON_BASE64`.
4. Run the **Build Android APK** workflow with the backend's public HTTPS origin as `backend_url`.

The workflow writes the Firebase config into the generated Android project and does not commit it. The generated APK supports FCM once the server-side Firebase service account is also configured.

## Local development

Set provider environment variables in the local `.env` file. Build the Capacitor bridge with `npm run build:client`; `npm start`, `npm run dev`, and the Netlify build run it automatically.
