# Mobile Tech Room

**Learn. Repair. Innovate.**

Mobile Tech Room is a standalone learning and repair-training application. Its authentication, student profiles, courses, lessons, progress, quizzes, payments and media services are managed independently of S I A Business / Smart Business Manager.

## Independent services

- **Firebase Authentication and Firestore:** Firebase project `mobile-tech-room` is configured in the web app. Student and staff accounts, course records, lesson records and enrolments belong to this project. The `firestore.rules` file contains the client access policy for student course and lesson reads. Course progress is read and written through the authenticated Appwrite function.
- **Appwrite lesson media:** the `secure-lesson-upload` Appwrite Function authenticates Firebase ID tokens, checks approved staff/course permissions, stores lesson files privately and streams files only after course-access checks.
- **PayChangu:** the `paychangu-payments` Appwrite Function creates course payments and verifies signed webhooks against PayChangu before granting course enrolment.
- **Android:** Capacitor packages the same web application as the Android app.

There is no runtime integration with Smart Business Manager. The Appwrite lesson function does not require a Smart Business Manager service account.

## Appwrite lesson function configuration

The `secure-lesson-upload` function requires these environment variables:

- `FIREBASE_SERVICE_ACCOUNT_JSON` — service account for the **Mobile Tech Room** Firebase project.
- `APPWRITE_ENDPOINT`
- `APPWRITE_PROJECT_ID`
- `APPWRITE_API_KEY`
- `APPWRITE_BUCKET_ID`

Supported lesson uploads: PDF, JPG/JPEG, PNG, WEBP, GIF, MP4, WEBM, MP3, WAV, M4A, OGG and AAC. Maximum upload size is 50 MB.

Remove the obsolete `SIA_BUSINESS_SERVICE_ACCOUNT_JSON` variable from the deployed Appwrite function after deploying this independent version. It is no longer read by the source code.

## PayChangu function configuration

The payment function uses:

- `FIREBASE_SERVICE_ACCOUNT_JSON` — Mobile Tech Room Firebase service account.
- `PAYCHANGU_SECRET_KEY`
- `PAYCHANGU_WEBHOOK_SECRET`

Never put service-account JSON, PayChangu secrets or Appwrite API keys in the browser application or commit them to this repository.

## Build and validation

- Web app source: `index.html`
- Appwrite lesson function source: `appwrite-functions/secure-lesson-upload/src/main.js`
- Appwrite payment function source: `appwrite-functions/paychangu-payments/src/main.js`
- Android APK build workflow: `.github/workflows/build-apk.yml`

The Firestore rules in this repository must be deployed to the `mobile-tech-room` Firebase project (`firebase deploy --only firestore:rules --project mobile-tech-room`) before student reads will work. The deployed Appwrite function variables and Appwrite bucket permissions must also be checked in their respective consoles; a source review alone cannot certify those live settings.
