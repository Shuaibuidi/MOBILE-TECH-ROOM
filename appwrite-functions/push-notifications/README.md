# Mobile Tech Room push notification function

This is a separate Appwrite Function. It does not replace or modify `secure-lesson-upload`.

## Appwrite setup

- Runtime: Node.js 20
- Entrypoint: `main.js`
- Build command: `npm install`
- Add environment variable: `FIREBASE_SERVICE_ACCOUNT_JSON`

Use the same Firebase service-account JSON secret already configured for the existing `secure-lesson-upload` function. Copy it securely inside Appwrite; never paste it into GitHub or chat.

## API

Send a POST request with a Firebase Authentication ID token in the `Authorization: Bearer <token>` header.

Register the current Android device:

```json
{ "action": "register-token", "token": "<FCM_DEVICE_TOKEN>", "platform": "android" }
```

Send a push notification to one approved user (approved administrators only):

```json
{
  "action": "send-to-user",
  "recipientUid": "<FIREBASE_UID>",
  "title": "New lesson available",
  "message": "A new lesson has been added to your course.",
  "type": "lesson",
  "courseId": "<COURSE_ID>"
}
```

Device tokens are stored in Firestore under `deviceTokens/{uid}/tokens/{sha256-token}`. The service verifies Firebase ID tokens and checks account roles/status on every request. It never returns stored device tokens.

## Important

Deploy this as a new Appwrite Function. Do not change, delete, or redeploy the existing `secure-lesson-upload` function as part of this setup. This function is only the secure backend; the Android app still needs its FCM registration and notification UI integration before push notifications can be tested end-to-end.
