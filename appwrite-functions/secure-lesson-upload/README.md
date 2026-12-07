# Mobile Tech Room — Appwrite lesson upload

This is the source folder for the existing Appwrite Function `secure-lesson-upload`. It must not replace or modify `appwrite-functions/paychangu-payments`.

## Function configuration

Configure the existing Appwrite function as follows:

- Runtime: Node.js 24
- Root directory: `appwrite-functions/secure-lesson-upload`
- Build command: `npm install && npm run build`
- Entrypoint: `index.js`
- Function timeout: `60` seconds for synchronous HTTP upload tests (Appwrite documents a 60-second limit for synchronous function-domain requests).

The `index.js` file in this folder is the entrypoint wrapper and loads `src/main.js`. The root directory must point to this folder; otherwise Appwrite will search the repository root and fail to find `index.js`.

## Required function variables

Set these in the Appwrite Function's Variables tab. Never put the API key or Firebase service account JSON in the website or commit them to GitHub.

- `APPWRITE_ENDPOINT`: `https://sgp.cloud.appwrite.io/v1`
- `APPWRITE_PROJECT_ID`: the Mobile Tech Room Appwrite project ID
- `APPWRITE_API_KEY`: a server-side Appwrite API key with Storage files read and write permissions for the target project
- `APPWRITE_BUCKET_ID`: the existing Lesson Media bucket ID
- `FIREBASE_SERVICE_ACCOUNT_JSON`: the Firebase service-account JSON used by the trusted server function

The server-side Appwrite API key must have permission to read files in the Lesson Media bucket. Keep this key only in Appwrite Function variables; never add it to the website.

## Request / response

Accepts POST multipart/form-data with a Firebase ID token in the Authorization Bearer header and fields `file` and `courseId`. Verifies the Firebase token, then checks the Firestore user is an approved admin or instructor. Instructors can upload only to courses whose `createdBy` equals their UID. Maximum file size is 50 MB. It also accepts GET requests with `courseId` and `fileId`, verifies approved user/course access (including active enrollment for paid courses), and streams the private file bytes through the authenticated function without issuing a file token or reusable file URL.

The response preserves the existing browser contract: `success`, `mediaUrl`, `fileId`, `bucketId`, `fileName`, and `contentType`.

Uploads are created with private file permissions (`permissions: []`). The website sends the signed-in Firebase ID token to this function. The function checks account approval, lesson/course association, instructor ownership and active paid-course enrollment before streaming the file bytes. The browser receives an in-memory Blob URL, not an Appwrite token URL. Do not enable public read permissions on the bucket or its files.

## Mobile Tech Room independence

This function belongs only to the `mobile-tech-room` Firebase project. It does not connect to Smart Business Manager or the SIA Digital Vision website. Do not configure a `SIA_BUSINESS_SERVICE_ACCOUNT_JSON` variable.

## Important

Deploy this using the existing `secure-lesson-upload` function; do not create a second function. Ensure the server-side Appwrite API key has the `files.read` and `files.write` permissions required for private file retrieval and uploads. The new media path no longer needs `tokens.write`. Do not change the PayChangu function or website upload URL.


## Secure permanent student deletion

The Student Management **Delete Student** action is handled by this same function using the query action `?action=delete-student`. It does not use Supabase and does not require a second Appwrite function.

The function uses the existing `FIREBASE_SERVICE_ACCOUNT_JSON` variable (the private service-account JSON for the `mobile-tech-room` Firebase project) to verify the signed-in Firebase administrator, delete the target student's Firebase Authentication account, and recursively remove that student's Firestore profile and subcollections.

Only an approved administrator can request deletion, and the target Firestore profile must have role `student`. Test with a disposable student account before using this on a real account. Permanent deletion cannot be undone.
